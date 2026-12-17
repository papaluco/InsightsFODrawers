// SQL-mode compiler: T-SQL in, checked and region-scoped Postgres out (brief: Query safety; plan 4.2–4.4, 5).
//
//   1. Text pre-check for statements and keywords that are never allowed (clear messages).
//   2. Parse with node-sql-parser (T-SQL). Anything that fails to parse is rejected.
//   3. Allowlist: exactly one SELECT (CTEs allowed). No SELECT INTO, writes, EXEC, system objects, other databases.
//   4. Data Dictionary: every table and column is checked; Blocked never, Hidden only for CyberSoft roles in the
//      output, PII only for PII viewers (anywhere). Columns are traced to their source through aliases, derived tables
//      and CTEs, so an alias can't hide them.
//   5. Scope: every table reference is wrapped in a district filter, following chains (engine/scope.ts).
//   6. Postgres is emitted by this compiler (node-sql-parser's own output keeps T-SQL syntax), which is also where
//      unsupported T-SQL is reported as a prototype limitation.
//
// The browser runs these checks for instant feedback and to build the query. Production repeats every check on the
// server with ScriptDom (feature-notes: production gap).

import { Parser } from 'node-sql-parser';
import {
  effectiveVisibility,
  findColumn,
  findTable,
  isApproved,
  type Dictionary,
  type DictColumn,
  type DictTable,
} from './dictionary';
import { AGGREGATES, findFunction, pgTypeFor, translateFunction, WINDOW_FUNCTIONS, type Arg, type SqlType } from './functions';
import { quoteIdent, scopedTableSql } from './scope';
import { PROTOTYPE_LIMITATION, type CompileResult, type Diagnostic, type ParameterValue, type QueryContext } from './types';

/* eslint-disable @typescript-eslint/no-explicit-any -- node-sql-parser's AST is untyped JSON */
type Node = any;

interface Lineage {
  table: DictTable;
  column: DictColumn;
}
interface OutCol {
  name: string;
  lineage: Lineage[];
  type: SqlType;
}
interface Source {
  alias: string;
  kind: 'table' | 'derived' | 'cte';
  table?: DictTable;
  outputs?: OutCol[];
}
interface Scope {
  sources: Source[];
  outputs?: OutCol[];
}
interface Env {
  ctes: Map<string, OutCol[]>;
  outer: Scope[];
}
interface Expr {
  sql: string;
  type: SqlType;
  lineage: Lineage[];
}
interface Compiled {
  sql: string;
  outputs: OutCol[];
}

class Fail extends Error {}

const parser = new Parser();

// ---------------------------------------------------------------------------------------------
// 1. Text pre-check
// ---------------------------------------------------------------------------------------------

/** Removes comments, string literals and quoted identifiers so keyword checks can't be fooled by them. */
export function stripForScan(sql: string): string {
  let out = '';
  let i = 0;
  while (i < sql.length) {
    const c = sql[i];
    const next = sql[i + 1];
    if (c === '-' && next === '-') {
      while (i < sql.length && sql[i] !== '\n') i += 1;
    } else if (c === '/' && next === '*') {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') { depth += 1; i += 2; }
        else if (sql[i] === '*' && sql[i + 1] === '/') { depth -= 1; i += 2; }
        else i += 1;
      }
      out += ' ';
    } else if (c === "'") {
      i += 1;
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") i += 2;
        else if (sql[i] === "'") { i += 1; break; }
        else i += 1;
      }
      out += "''";
    } else if (c === '[') {
      while (i < sql.length && sql[i] !== ']') i += 1;
      i += 1;
      out += '[x]';
    } else if (c === '"') {
      i += 1;
      while (i < sql.length && sql[i] !== '"') i += 1;
      i += 1;
      out += '"x"';
    } else {
      out += c;
      i += 1;
    }
  }
  return out;
}

const NEVER_ALLOWED: Array<[RegExp, string]> = [
  [/\b(EXEC|EXECUTE)\b/i, 'EXEC isn\'t allowed. Only one SELECT statement can run.'],
  [/\bSP_EXECUTESQL\b/i, 'Dynamic SQL (sp_executesql) isn\'t allowed.'],
  [/\bWAITFOR\b/i, 'WAITFOR isn\'t allowed.'],
  [/\b(OPENROWSET|OPENQUERY|OPENDATASOURCE|OPENXML)\b/i, 'OPENROWSET, OPENQUERY and OPENDATASOURCE aren\'t allowed.'],
  [/\b(INSERT|UPDATE|DELETE|MERGE|TRUNCATE|DROP|ALTER|CREATE|GRANT|REVOKE|DENY|BACKUP|RESTORE|DBCC|SHUTDOWN|KILL|RECONFIGURE|BULK)\b/i,
    'Only SELECT queries can run. Statements that change data or the database aren\'t allowed.'],
  [/\bINTO\b/i, 'SELECT INTO isn\'t allowed. Queries can only read data.'],
  [/\bUSE\s+\w/i, 'USE isn\'t allowed; every query runs against its module database.'],
  [/@@\w+/, 'System variables (@@…) aren\'t allowed.'],
];

function preCheck(sql: string): Diagnostic[] {
  const text = stripForScan(sql);
  const diags: Diagnostic[] = [];
  const where = (re: RegExp) => {
    const m = new RegExp(re.source, re.flags.replace('g', '')).exec(sql);
    return m ? { offset: m.index } : {};
  };
  const statements = text.replace(/;\s*$/, '').split(';').filter((s) => s.trim().length > 0);
  if (statements.length > 1) {
    diags.push({ severity: 'error', code: 'BLOCKED', message: 'Only one statement can run. Remove everything after the ";".' });
  }
  for (const [re, message] of NEVER_ALLOWED) {
    if (re.test(text)) diags.push({ severity: 'error', code: 'BLOCKED', message, ...where(re) });
  }
  if (/\bDECLARE\b/i.test(text)) {
    diags.push({ severity: 'error', code: 'LIMITATION', message: `${PROTOTYPE_LIMITATION}: variables (DECLARE). Use @Parameters instead.` });
  }
  return diags;
}

// ---------------------------------------------------------------------------------------------
// Compiler
// ---------------------------------------------------------------------------------------------

class SqlCompiler {
  readonly diagnostics: Diagnostic[] = [];
  readonly tables = new Set<string>();
  readonly columns = new Set<string>();
  private readonly seen = new Set<string>();
  private readonly nowIso: string;

  constructor(
    private readonly dict: Dictionary,
    private readonly ctx: QueryContext,
  ) {
    this.nowIso = ctx.now.toISOString().replace('T', ' ').replace(/\.\d+Z$/, '').replace('Z', '');
  }

  // --- diagnostics ---------------------------------------------------------------------------
  error(code: Diagnostic['code'], message: string, extra: Partial<Diagnostic> = {}): void {
    const key = `${code}|${message}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.diagnostics.push({ severity: 'error', code, message, ...extra });
  }
  info(message: string): void {
    if (this.seen.has(message)) return;
    this.seen.add(message);
    this.diagnostics.push({ severity: 'info', code: 'INFO', message });
  }
  limitation(what: string): never {
    this.error('LIMITATION', `${PROTOTYPE_LIMITATION}: ${what}.`);
    throw new Fail();
  }

  // --- statements ------------------------------------------------------------------------------
  statement(node: Node, env: Env, isTop: boolean): Compiled {
    let prefix = '';
    let innerEnv = env;
    if (Array.isArray(node.with) && node.with.length > 0) {
      const ctes = new Map(env.ctes);
      const parts: string[] = [];
      for (const w of node.with) {
        if (w.recursive) this.limitation('recursive CTEs');
        const name: string = w.name?.value ?? w.name;
        const body = this.statement(w.stmt?.ast ?? w.stmt, { ctes, outer: env.outer }, false);
        let outputs = body.outputs;
        if (Array.isArray(w.columns) && w.columns.length > 0) {
          outputs = outputs.map((o, i) => ({ ...o, name: String(w.columns[i]?.value ?? w.columns[i] ?? o.name) }));
          this.limitation('CTE column lists (name the columns inside the CTE instead)');
        }
        ctes.set(name.toLowerCase(), outputs);
        parts.push(`${quoteIdent(name)} AS (${body.sql})`);
      }
      prefix = `WITH ${parts.join(', ')} `;
      innerEnv = { ctes, outer: env.outer };
    }

    let compiled = this.select(node, innerEnv, isTop);
    let cur = node;
    while (cur._next) {
      const op = String(cur.set_op ?? 'union').toUpperCase();
      if (!['UNION', 'UNION ALL'].includes(op)) this.limitation(op);
      const next = this.select(cur._next, innerEnv, isTop);
      if (next.outputs.length !== compiled.outputs.length) {
        this.error('BLOCKED', 'Every part of a UNION must return the same number of columns.');
        throw new Fail();
      }
      compiled = {
        sql: `${compiled.sql} ${op} ${next.sql}`,
        outputs: compiled.outputs.map((o, i) => ({ ...o, lineage: [...o.lineage, ...next.outputs[i].lineage] })),
      };
      cur = cur._next;
    }
    return { sql: prefix + compiled.sql, outputs: compiled.outputs };
  }

  select(node: Node, env: Env, isTop: boolean): Compiled {
    if (node.type !== 'select') {
      this.error('BLOCKED', `Only SELECT queries can run (found ${String(node.type).toUpperCase()}).`);
      throw new Fail();
    }
    if (node.into && (node.into.expr || node.into.type)) {
      this.error('BLOCKED', "SELECT INTO isn't allowed. Queries can only read data.");
      throw new Fail();
    }
    if (node.for) this.limitation('FOR XML / FOR JSON');

    // FROM
    const scope: Scope = { sources: [] };
    const fromSql: string[] = [];
    for (const item of node.from ?? []) {
      const source = this.fromItem(item, env);
      scope.sources.push(source.source);
      if (!item.join) {
        fromSql.push(fromSql.length === 0 ? source.sql : `, ${source.sql}`);
      } else {
        const join = this.joinKeyword(String(item.join));
        if (item.using) this.limitation('JOIN … USING');
        const on = item.on ? ` ON ${this.expr(item.on, scope, env).sql}` : '';
        fromSql.push(` ${join} ${source.sql}${on}`);
      }
    }

    // SELECT list
    const outputs: OutCol[] = [];
    const items: string[] = [];
    const taken = new Set<string>();
    const unique = (name: string) => {
      let n = name;
      let i = 2;
      while (taken.has(n.toLowerCase())) n = `${name} (${i++})`;
      taken.add(n.toLowerCase());
      return n;
    };
    (node.columns ?? []).forEach((col: Node, index: number) => {
      const e = col.expr;
      if (e?.type === 'column_ref' && e.column === '*') {
        const targets = e.table ? [this.sourceByAlias(scope, e.table)] : scope.sources;
        if (targets.length === 0) this.limitation('SELECT * without FROM');
        for (const src of targets) {
          for (const out of this.expandStar(src, isTop)) {
            const name = unique(out.name);
            items.push(`${quoteIdent(src.alias)}.${quoteIdent(out.name)} AS ${quoteIdent(name)}`);
            outputs.push({ ...out, name });
          }
        }
        return;
      }
      const compiled = this.expr(e, scope, env);
      const base = col.as ?? (e?.type === 'column_ref' ? this.columnOutputName(e, scope, env) : `Column${index + 1}`);
      const name = unique(String(base));
      items.push(`${compiled.sql} AS ${quoteIdent(name)}`);
      outputs.push({ name, lineage: compiled.lineage, type: compiled.type });
    });

    scope.outputs = outputs;
    let sql = `SELECT ${node.distinct ? 'DISTINCT ' : ''}${items.join(', ')}`;
    if (fromSql.length) sql += ` FROM ${fromSql.join('')}`;
    if (node.where) sql += ` WHERE ${this.expr(node.where, scope, env).sql}`;
    if (node.groupby) {
      const cols = node.groupby.columns ?? node.groupby;
      if (node.groupby.modifiers?.length) this.limitation('GROUP BY modifiers (ROLLUP, CUBE)');
      sql += ` GROUP BY ${cols.map((g: Node) => this.expr(g, scope, env).sql).join(', ')}`;
    }
    if (node.having) sql += ` HAVING ${this.expr(node.having, scope, env).sql}`;
    if (node.orderby?.length) {
      sql += ` ORDER BY ${node.orderby.map((o: Node) => `${this.orderItem(o.expr, scope, env)}${o.type === 'DESC' ? ' DESC' : ''}`).join(', ')}`;
    }
    if (node.limit?.offset || node.limit?.fetch) {
      const off = node.limit.offset ? ` OFFSET ${this.expr(node.limit.offset.value, scope, env).sql} ROWS` : '';
      const fetch = node.limit.fetch ? ` FETCH NEXT ${this.expr(node.limit.fetch.value, scope, env).sql} ROWS ONLY` : '';
      sql += off + fetch;
    } else if (Array.isArray(node.limit?.value) && node.limit.value.length) {
      this.limitation('LIMIT (use TOP)');
    }
    if (node.top) {
      const value = Number(node.top.value);
      if (!Number.isFinite(value) || value < 0) this.limitation('TOP with an expression');
      if (node.top.percent) {
        sql = `SELECT * FROM (${sql}) AS qr_top LIMIT (SELECT ceil(count(*) * ${value} / 100.0)::int FROM (${sql}) AS qr_count)`;
      } else {
        sql += ` LIMIT ${value}`;
      }
    }
    return { sql, outputs };
  }

  joinKeyword(join: string): string {
    const j = join.toUpperCase().replace(/\s+/g, ' ');
    if (j === 'JOIN' || j === 'INNER JOIN') return 'INNER JOIN';
    if (j === 'LEFT JOIN' || j === 'LEFT OUTER JOIN') return 'LEFT JOIN';
    if (j === 'RIGHT JOIN' || j === 'RIGHT OUTER JOIN') return 'RIGHT JOIN';
    if (j === 'FULL JOIN' || j === 'FULL OUTER JOIN') return 'FULL JOIN';
    if (j === 'CROSS JOIN') return 'CROSS JOIN';
    return this.limitation(join);
  }

  // --- FROM ------------------------------------------------------------------------------------
  fromItem(item: Node, env: Env): { sql: string; source: Source } {
    if (item.operator) this.limitation(String(item.operator.type ?? 'PIVOT').toUpperCase());
    if (item.temporal_table) this.limitation('temporal tables');
    if (item.table_hint) this.info('WITH (NOLOCK) and other table hints were removed; they have no effect here.');

    if (item.expr) {
      if (!item.expr.ast) {
        this.error('BLOCKED', "Table functions aren't allowed in FROM.");
        throw new Fail();
      }
      if (!item.as) this.limitation('a derived table without an alias');
      const inner = this.statement(item.expr.ast, env, false);
      return {
        sql: `(${inner.sql}) AS ${quoteIdent(item.as)}`,
        source: { alias: item.as, kind: 'derived', outputs: inner.outputs },
      };
    }

    const name: string = item.table;
    if (item.server || item.schema) {
      this.error('BLOCKED', `${[item.server, item.db, item.schema, name].filter(Boolean).join('.')}: names that reach another database or server aren't allowed.`);
      throw new Fail();
    }
    if (item.db) {
      const db = String(item.db).toLowerCase();
      if (db === 'sys' || db === 'information_schema') {
        this.error('BLOCKED', `System objects (${item.db}.${name}) aren't allowed.`);
        throw new Fail();
      }
      if (db !== 'dbo') {
        this.error('BLOCKED', `${item.db}.${name}: only dbo tables in this module's database can be queried.`);
        throw new Fail();
      }
    }

    // A CTE reference
    if (!item.db && env.ctes.has(name.toLowerCase())) {
      const alias = item.as ?? name;
      return {
        sql: `${quoteIdent(name)}${item.as ? ` AS ${quoteIdent(item.as)}` : ''}`,
        source: { alias, kind: 'cte', outputs: env.ctes.get(name.toLowerCase()) },
      };
    }

    const table = findTable(this.dict, name);
    if (!table) {
      this.error('UNKNOWN', `Table ${name} isn't in the Data Dictionary.`, { table: name });
      throw new Fail();
    }
    this.checkTable(table);
    const alias = item.as ?? table.name;
    const scoped = scopedTableSql(this.dict, table, this.ctx.regionIds, alias, this.ctx.audience === 'cybersoft');
    if (!scoped.ok) {
      this.error('BLOCKED', scoped.reason, { table: table.name });
      throw new Fail();
    }
    if (!scoped.scoped && table.tenantScope === 'Needs review') {
      this.diagnostics.push({ severity: 'warning', code: 'INFO', message: `${table.name} isn't reviewed yet and isn't limited to the chosen districts.` });
    }
    this.tables.add(table.key);
    return { sql: scoped.sql, source: { alias, kind: 'table', table } };
  }

  checkTable(table: DictTable): void {
    if (table.tenantScope === 'Blocked' || table.audience === 'None') {
      this.error('BLOCKED', `${table.name} is blocked in the Data Dictionary.`, { table: table.name });
      throw new Fail();
    }
    if (!table.mirrored) {
      this.error('UNKNOWN', `${table.name} isn't available in the prototype (only the mirrored System tables are).`, { table: table.name });
      throw new Fail();
    }
    if (!isApproved(table.status)) {
      this.error('BLOCKED', `${table.name} isn't approved in the Data Dictionary yet.`, { table: table.name });
      throw new Fail();
    }
    if (table.audience === 'Support only' && this.ctx.audience === 'district') {
      this.error('BLOCKED', `${table.name} is available to Customer Support only.`, { table: table.name });
      throw new Fail();
    }
  }

  sourceByAlias(scope: Scope, alias: string): Source {
    const a = String(alias).toLowerCase();
    const src = scope.sources.find((s) => s.alias.toLowerCase() === a);
    if (!src) {
      this.error('UNKNOWN', `${alias} isn't a table or alias in this query.`);
      throw new Fail();
    }
    return src;
  }

  /** Columns `*` stands for. At the top level, only columns the user may see (with a note when some are left out). */
  expandStar(src: Source, isTop: boolean): OutCol[] {
    if (src.kind !== 'table' || !src.table) return src.outputs ?? [];
    const table = src.table;
    const out: OutCol[] = [];
    let skipped = 0;
    for (const c of table.columns) {
      const vis = effectiveVisibility(this.dict, c);
      if (vis === 'Blocked') continue;
      if (vis === 'PII' && !this.ctx.piiViewer) { skipped += 1; continue; }
      if (isTop && this.ctx.audience === 'district' && (vis === 'Hidden' || vis === 'ResolveToName')) { skipped += 1; continue; }
      this.columns.add(`${table.key}.${c.name}`);
      out.push({ name: c.name, lineage: [{ table, column: c }], type: sqlTypeOf(c.type) });
    }
    if (skipped > 0 && isTop) this.info(`SELECT * on ${table.name} shows only the columns you're allowed to see.`);
    return out;
  }

  // --- columns ---------------------------------------------------------------------------------
  columnOutputName(e: Node, scope: Scope, env: Env): string {
    const r = this.resolveColumn(e, scope, env, false);
    return r?.name ?? String(e.column);
  }

  /** Resolves a column reference; returns null when it names a SELECT alias (ORDER BY). */
  resolveColumn(e: Node, scope: Scope, env: Env, allowOutputAlias: boolean): (Expr & { name: string }) | null {
    const colName = String(e.column);
    const scopes = [scope, ...env.outer];
    if (e.table) {
      for (const s of scopes) {
        const src = s.sources.find((x) => x.alias.toLowerCase() === String(e.table).toLowerCase());
        if (src) return this.columnFromSource(src, colName, true);
      }
      this.error('UNKNOWN', `${e.table} isn't a table or alias in this query.`);
      throw new Fail();
    }
    for (const s of scopes) {
      const matches = s.sources.filter((src) => this.sourceHas(src, colName));
      if (matches.length > 1) {
        this.error('BLOCKED', `${colName} is in more than one table here. Put the table or alias in front of it.`, { column: colName });
        throw new Fail();
      }
      if (matches.length === 1) return this.columnFromSource(matches[0], colName, true);
    }
    if (allowOutputAlias && scope.outputs?.some((o) => o.name.toLowerCase() === colName.toLowerCase())) return null;
    this.error('UNKNOWN', `Column ${colName} isn't in the tables of this query.`, { column: colName });
    throw new Fail();
  }

  sourceHas(src: Source, colName: string): boolean {
    if (src.kind === 'table' && src.table) return !!findColumn(src.table, colName);
    return !!src.outputs?.some((o) => o.name.toLowerCase() === colName.toLowerCase());
  }

  columnFromSource(src: Source, colName: string, mustExist: boolean): Expr & { name: string } {
    if (src.kind === 'table' && src.table) {
      const col = findColumn(src.table, colName);
      if (!col) {
        if (!mustExist) throw new Fail();
        this.error('UNKNOWN', `Column ${colName} isn't in ${src.table.name}.`, { table: src.table.name, column: colName });
        throw new Fail();
      }
      this.checkColumnUse(src.table, col);
      this.columns.add(`${src.table.key}.${col.name}`);
      return {
        name: col.name,
        sql: `${quoteIdent(src.alias)}.${quoteIdent(col.name)}`,
        type: sqlTypeOf(col.type),
        lineage: [{ table: src.table, column: col }],
      };
    }
    const out = src.outputs?.find((o) => o.name.toLowerCase() === colName.toLowerCase());
    if (!out) {
      this.error('UNKNOWN', `Column ${colName} isn't in ${src.alias}.`, { column: colName });
      throw new Fail();
    }
    return { name: out.name, sql: `${quoteIdent(src.alias)}.${quoteIdent(out.name)}`, type: out.type, lineage: out.lineage };
  }

  /** Blocked columns never; PII only for PII viewers (anywhere in the query, so filters can't probe PII). */
  checkColumnUse(table: DictTable, col: DictColumn): void {
    const vis = effectiveVisibility(this.dict, col);
    if (vis === 'Blocked') {
      this.error('BLOCKED', `${table.name}.${col.name} is blocked and can't be used.`, { table: table.name, column: col.name });
      throw new Fail();
    }
    if (vis === 'PII' && !this.ctx.piiViewer) {
      this.error('BLOCKED', `${col.name} (${table.name}) is PII. You need the PII viewer role to use it.`, { table: table.name, column: col.name });
      throw new Fail();
    }
  }

  orderItem(e: Node, scope: Scope, env: Env): string {
    if (e?.type === 'column_ref' && !e.table) {
      const out = scope.outputs?.find((o) => o.name.toLowerCase() === String(e.column).toLowerCase());
      if (out) return quoteIdent(out.name); // T-SQL resolves ORDER BY names to SELECT aliases first
    }
    if (e?.type === 'number') return String(e.value);
    return this.expr(e, scope, env).sql;
  }

  // --- expressions -------------------------------------------------------------------------------
  expr(e: Node, scope: Scope, env: Env): Expr {
    if (e == null) return { sql: 'NULL', type: 'unknown', lineage: [] };
    if (e.ast) return this.subquery(e.ast, scope, env);

    switch (e.type) {
      case 'column_ref': {
        if (e.collate) this.limitation('COLLATE');
        const name = String(e.column);
        if (name.startsWith('@')) return this.parameter(name.slice(1));
        const r = this.resolveColumn(e, scope, env, true);
        if (!r) return { sql: quoteIdent(name), type: 'unknown', lineage: [] };
        return r;
      }
      case 'number':
        return { sql: String(e.value), type: 'number', lineage: [] };
      case 'bool':
        return { sql: e.value ? 'TRUE' : 'FALSE', type: 'bool', lineage: [] };
      case 'null':
        return { sql: 'NULL', type: 'unknown', lineage: [] };
      case 'star':
        return { sql: '*', type: 'unknown', lineage: [] };
      case 'single_quote_string':
      case 'var_string':
      case 'string':
      case 'natural_string':
        return { sql: `'${String(e.value)}'`, type: 'text', lineage: [] };
      case 'expr_list':
        return this.list(e.value ?? [], scope, env);
      case 'unary_expr':
        return this.unary(e, scope, env);
      case 'binary_expr':
        return this.binary(e, scope, env);
      case 'case':
        return this.caseExpr(e, scope, env);
      case 'cast':
        return this.cast(e, scope, env);
      case 'aggr_func':
        return this.aggregate(e, scope, env);
      case 'function':
        return this.func(e, scope, env);
      default:
        return this.limitation(`${String(e.type ?? 'this expression')}`);
    }
  }

  list(values: Node[], scope: Scope, env: Env): Expr {
    const parts = values.map((v) => this.expr(v, scope, env));
    return { sql: `(${parts.map((p) => p.sql).join(', ')})`, type: parts[0]?.type ?? 'unknown', lineage: [] };
  }

  subquery(ast: Node, scope: Scope, env: Env): Expr {
    const inner = this.statement(ast, { ctes: env.ctes, outer: [scope, ...env.outer] }, false);
    return { sql: `(${inner.sql})`, type: inner.outputs[0]?.type ?? 'unknown', lineage: inner.outputs[0]?.lineage ?? [] };
  }

  parameter(name: string): Expr {
    const params = this.ctx.parameters ?? {};
    const key = Object.keys(params).find((k) => k.toLowerCase() === name.toLowerCase());
    let value: ParameterValue | undefined = key !== undefined ? params[key] : undefined;
    if (value === undefined) {
      const m = /^(.*)_(start|end)$/i.exec(name);
      const rangeKey = m ? Object.keys(params).find((k) => k.toLowerCase() === m[1].toLowerCase()) : undefined;
      const range = rangeKey !== undefined ? params[rangeKey] : undefined;
      if (m && range && typeof range === 'object' && !Array.isArray(range)) value = m[2].toLowerCase() === 'start' ? range.start : range.end;
    }
    if (value === undefined) {
      this.error('PARAMETER', `@${name} has no value. Set it in the Parameters bar.`);
      throw new Fail();
    }
    return { sql: literal(value), type: typeof value === 'number' ? 'number' : 'unknown', lineage: [] };
  }

  unary(e: Node, scope: Scope, env: Env): Expr {
    const op = String(e.operator).toUpperCase();
    if (op === 'NOT EXISTS' || op === 'EXISTS') {
      const sub = this.subquery(e.expr.ast ?? e.expr, scope, env);
      return { sql: `${op} ${sub.sql}`, type: 'bool', lineage: [] };
    }
    const inner = this.expr(e.expr, scope, env);
    if (op === 'NOT') return { sql: `(NOT ${inner.sql})`, type: 'bool', lineage: [] };
    if (op === '-' || op === '+') return { sql: `(${op}${inner.sql})`, type: inner.type, lineage: inner.lineage };
    return this.limitation(`the ${op} operator`);
  }

  binary(e: Node, scope: Scope, env: Env): Expr {
    const op = String(e.operator).toUpperCase();
    const left = this.expr(e.left, scope, env);
    if (op === 'IS' || op === 'IS NOT') {
      if (e.right?.type !== 'null') this.limitation(`${op} with a value other than NULL`);
      return { sql: `(${left.sql} ${op} NULL)`, type: 'bool', lineage: [] };
    }
    if (op === 'BETWEEN' || op === 'NOT BETWEEN') {
      const [a, b] = (e.right?.value ?? []).map((v: Node) => this.expr(v, scope, env).sql);
      return { sql: `(${left.sql} ${op} ${a} AND ${b})`, type: 'bool', lineage: [] };
    }
    if (op === 'IN' || op === 'NOT IN') {
      const r = e.right;
      const first = r?.value?.[0];
      if (r?.type === 'expr_list' && r.value.length === 1 && first?.ast) {
        return { sql: `(${left.sql} ${op} ${this.subquery(first.ast, scope, env).sql})`, type: 'bool', lineage: [] };
      }
      return { sql: `(${left.sql} ${op} ${this.list(r?.value ?? [], scope, env).sql})`, type: 'bool', lineage: [] };
    }
    const right = this.expr(e.right, scope, env);
    switch (op) {
      case 'AND':
      case 'OR':
        return { sql: `(${left.sql} ${op} ${right.sql})`, type: 'bool', lineage: [] };
      case 'LIKE':
      case 'NOT LIKE':
        // SQL Server's default collation is case-insensitive; ILIKE keeps that behavior.
        return { sql: `(${left.sql} ${op === 'LIKE' ? 'ILIKE' : 'NOT ILIKE'} ${right.sql})`, type: 'bool', lineage: [] };
      case '=':
      case '<>':
      case '!=':
      case '<':
      case '>':
      case '<=':
      case '>=': {
        const [l, r] = bitCompare(left, right, e.left, e.right);
        return { sql: `(${l} ${op === '!=' ? '<>' : op} ${r})`, type: 'bool', lineage: [] };
      }
      case '+':
        if (left.type === 'text' || right.type === 'text') {
          return { sql: `(${left.sql} || ${right.sql})`, type: 'text', lineage: [...left.lineage, ...right.lineage] };
        }
        return { sql: `(${left.sql} + ${right.sql})`, type: left.type === 'date' ? 'date' : 'number', lineage: [...left.lineage, ...right.lineage] };
      case '-':
      case '*':
      case '/':
      case '%':
        return { sql: `(${left.sql} ${op} ${right.sql})`, type: 'number', lineage: [...left.lineage, ...right.lineage] };
      default:
        return this.limitation(`the ${op} operator`);
    }
  }

  caseExpr(e: Node, scope: Scope, env: Env): Expr {
    const subject = e.expr ? `${this.expr(e.expr, scope, env).sql} ` : '';
    const lineage: Lineage[] = [];
    let type: SqlType = 'unknown';
    const parts = (e.args ?? []).map((a: Node) => {
      const result = this.expr(a.result, scope, env);
      lineage.push(...result.lineage);
      if (type === 'unknown') type = result.type;
      if (a.type === 'else') return `ELSE ${result.sql}`;
      return `WHEN ${this.expr(a.cond, scope, env).sql} THEN ${result.sql}`;
    });
    return { sql: `(CASE ${subject}${parts.join(' ')} END)`, type, lineage };
  }

  cast(e: Node, scope: Scope, env: Env): Expr {
    if (String(e.keyword ?? 'cast').toLowerCase() !== 'cast') this.limitation(String(e.keyword).toUpperCase());
    const inner = this.expr(e.expr, scope, env);
    const t = e.target?.[0];
    const target = t ? pgTypeFor(String(t.dataType), t.length ?? null, t.scale ?? null) : null;
    if (!target) this.limitation(`CAST to ${t?.dataType ?? 'this type'}`);
    if (target!.type === 'bool' && e.expr?.type === 'number') {
      return { sql: Number(e.expr.value) ? 'TRUE' : 'FALSE', type: 'bool', lineage: [] };
    }
    return { sql: `CAST(${inner.sql} AS ${target!.sql})`, type: target!.type, lineage: inner.lineage };
  }

  aggregate(e: Node, scope: Scope, env: Env): Expr {
    const name = String(e.name).toUpperCase();
    if (!AGGREGATES.has(name)) this.limitation(`the ${name} aggregate`);
    const distinct = e.args?.distinct ? 'DISTINCT ' : '';
    const arg = e.args?.expr?.type === 'star' ? { sql: '*', type: 'unknown' as SqlType, lineage: [] } : this.expr(e.args?.expr, scope, env);
    const over = e.over ? this.over(e.over, scope, env) : '';
    // COUNT reveals how many, not the values; the others carry their column's lineage (MIN(SiteId) shows an ID).
    const lineage = name === 'COUNT' ? [] : arg.lineage;
    const type: SqlType = name === 'COUNT' ? 'number' : name === 'AVG' || name === 'SUM' ? 'number' : arg.type;
    return { sql: `${name}(${distinct}${arg.sql})${over}`, type, lineage };
  }

  over(o: Node, scope: Scope, env: Env): string {
    const spec = o.as_window_specification?.window_specification;
    if (!spec) this.limitation('named windows');
    if (spec.window_frame_clause) this.limitation('window frames (ROWS/RANGE BETWEEN …)');
    const parts: string[] = [];
    if (spec.partitionby?.length) parts.push(`PARTITION BY ${spec.partitionby.map((p: Node) => this.expr(p.expr, scope, env).sql).join(', ')}`);
    if (spec.orderby?.length) {
      parts.push(`ORDER BY ${spec.orderby.map((p: Node) => `${this.expr(p.expr, scope, env).sql}${p.type === 'DESC' ? ' DESC' : ''}`).join(', ')}`);
    }
    return ` OVER (${parts.join(' ')})`;
  }

  func(e: Node, scope: Scope, env: Env): Expr {
    const nameParts: string[] = (e.name?.name ?? []).map((n: Node) => String(n.value));
    const name = nameParts.join('.').toUpperCase();
    const args: Node[] = e.args?.value ?? [];
    if (nameParts.length > 1 || e.name?.schema) {
      const full = [e.name?.schema?.value, ...nameParts].filter(Boolean).join('.');
      this.error('BLOCKED', `${full}: user-defined functions aren't allowed.`);
      throw new Fail();
    }
    if (name === 'EXISTS') {
      const sub = this.subquery(args[0]?.ast ?? args[0], scope, env);
      return { sql: `EXISTS ${sub.sql}`, type: 'bool', lineage: [] };
    }
    if (['ROLLUP', 'CUBE', 'GROUPING SETS', 'GROUPING'].includes(name)) this.limitation(name);
    if (WINDOW_FUNCTIONS.has(name)) {
      if (!e.over) this.limitation(`${name} without OVER`);
      return { sql: `${name}()${this.over(e.over, scope, env)}`, type: 'number', lineage: [] };
    }
    const fn = findFunction(name);
    if (!fn) {
      this.error('BLOCKED', `${name} isn't in the function catalog, so it can't be used.`);
      throw new Fail();
    }
    if (e.over) this.limitation(`${name} with OVER`);

    const lineage: Lineage[] = [];
    const compiledArgs: Arg[] = args.map((a, i) => {
      const spec = fn.args[Math.min(i, fn.args.length - 1)];
      if (spec?.type === 'datepart' || spec?.type === 'type') {
        if (a?.type === 'column_ref' && !a.table) return { sql: String(a.column), type: 'unknown', word: String(a.column) };
        if (a?.type === 'function') {
          const word = String(a.name?.name?.[0]?.value ?? '');
          const len = a.args?.value?.[0]?.value;
          return { sql: word, type: 'unknown', word, literal: len !== undefined ? Number(len) : undefined };
        }
        if (a?.type === 'single_quote_string') return { sql: `'${a.value}'`, type: 'text', word: String(a.value) };
      }
      const c = this.expr(a, scope, env);
      lineage.push(...c.lineage);
      const lit = a?.type === 'number' ? Number(a.value) : a?.type === 'single_quote_string' || a?.type === 'var_string' ? String(a.value).replace(/''/g, "'") : undefined;
      return { sql: c.sql, type: c.type, literal: lit };
    });
    const r = translateFunction(fn, compiledArgs, this.nowIso);
    if (!r.ok) {
      this.error(r.code, r.message);
      throw new Fail();
    }
    return { sql: r.sql, type: r.type, lineage };
  }

  // --- top-level output check -------------------------------------------------------------------
  checkOutputs(outputs: OutCol[]): void {
    if (this.ctx.audience !== 'district') return;
    for (const out of outputs) {
      for (const { table, column } of out.lineage) {
        const vis = effectiveVisibility(this.dict, column);
        if (vis === 'Hidden') {
          const suggestion = suggestVisible(table, column);
          this.error(
            'BLOCKED',
            `${column.name} is hidden${out.name !== column.name ? ` (it's behind "${out.name}")` : ''}${suggestion ? `; use ${suggestion}` : ''}.`,
            { table: table.name, column: column.name },
          );
        } else if (vis === 'ResolveToName' && column.resolveTo) {
          const target = findTable(this.dict, column.resolveTo.table);
          const label = target ? findColumn(target, column.resolveTo.column)?.friendlyName ?? column.resolveTo.column : column.resolveTo.column;
          this.error(
            'BLOCKED',
            `${column.name} is an ID${out.name !== column.name ? ` (behind "${out.name}")` : ''}; IDs show as names. Join ${target?.name ?? column.resolveTo.table} and use ${label} (${column.resolveTo.column}).`,
            { table: table.name, column: column.name },
          );
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

export function sqlTypeOf(tsqlType: string): SqlType {
  const t = tsqlType.toLowerCase();
  if (['varchar', 'nvarchar', 'char', 'nchar', 'text', 'ntext', 'uniqueidentifier'].includes(t)) return 'text';
  if (['int', 'smallint', 'tinyint', 'bigint', 'decimal', 'numeric', 'float', 'real', 'money'].includes(t)) return 'number';
  if (['date', 'datetime', 'datetime2', 'smalldatetime', 'time', 'datetimeoffset'].includes(t)) return 'date';
  if (t === 'bit') return 'bool';
  return 'unknown';
}

function literal(v: ParameterValue): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'number' ? String(x) : `'${String(x).replace(/'/g, "''")}'`)).join(', ');
  if (typeof v === 'object') return `'${v.start.replace(/'/g, "''")}'`;
  return `'${String(v).replace(/'/g, "''")}'`;
}

/** bit columns are booleans in Postgres: IsActive = 1 → IsActive = TRUE. */
function bitCompare(left: Expr, right: Expr, l: Node, r: Node): [string, string] {
  const asBool = (n: Node) => (n?.type === 'number' && (Number(n.value) === 0 || Number(n.value) === 1) ? (Number(n.value) ? 'TRUE' : 'FALSE') : null);
  if (left.type === 'bool' && asBool(r)) return [left.sql, asBool(r)!];
  if (right.type === 'bool' && asBool(l)) return [asBool(l)!, right.sql];
  return [left.sql, right.sql];
}

/** "SiteId is hidden; use SiteName (Site name)": the table's visible name column, if it has one. */
function suggestVisible(table: DictTable, hidden: DictColumn): string | null {
  const visible = table.columns.filter((c) => c.visibility === 'Visible');
  const candidate =
    visible.find((c) => c.meaning && c.meaning !== 'Date') ??
    visible.find((c) => /name$/i.test(c.name)) ??
    visible.find((c) => /^description$/i.test(c.name));
  if (!candidate || candidate === hidden) return null;
  return candidate.friendlyName !== candidate.name ? `${candidate.name} (${candidate.friendlyName})` : candidate.name;
}

// ---------------------------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------------------------

export function compileSql(tsql: string, dict: Dictionary, ctx: QueryContext): CompileResult {
  const empty = (diagnostics: Diagnostic[]): CompileResult => ({
    ok: false, diagnostics, tsql, postgres: null, outputs: [], dependencies: { tables: [], columns: [] }, containsPii: false,
  });

  if (!tsql.trim()) return empty([{ severity: 'error', code: 'PARSE', message: 'Enter a SELECT query.' }]);
  const pre = preCheck(tsql);
  if (pre.some((d) => d.severity === 'error')) return empty(pre);

  let ast: Node;
  try {
    ast = parser.astify(tsql, { database: 'transactsql' });
  } catch (err) {
    const loc = (err as { location?: { start?: { offset?: number; line?: number; column?: number } } }).location?.start;
    const offset = loc?.offset;
    const where = loc?.line ? ` at line ${loc.line}, column ${loc.column}` : '';
    return empty([{
      severity: 'error',
      code: 'PARSE',
      ...(typeof offset === 'number' ? { offset } : {}),
      message: `This SQL couldn't be read${where}. Check the syntax, or it may use T-SQL the prototype doesn't support (for example EXCEPT, TRY_CAST or TOP … WITH TIES).`,
    }]);
  }
  const statements = Array.isArray(ast) ? ast : [ast];
  if (statements.length !== 1) return empty([{ severity: 'error', code: 'BLOCKED', message: 'Only one statement can run.' }]);
  if (statements[0].type !== 'select') {
    return empty([{ severity: 'error', code: 'BLOCKED', message: `Only SELECT queries can run (found ${String(statements[0].type).toUpperCase()}).` }]);
  }

  const c = new SqlCompiler(dict, ctx);
  let compiled: Compiled | null = null;
  try {
    compiled = c.statement(statements[0], { ctes: new Map(), outer: [] }, true);
    c.checkOutputs(compiled.outputs);
  } catch (err) {
    if (!(err instanceof Fail)) {
      c.error('LIMITATION', `${PROTOTYPE_LIMITATION}: ${(err as Error).message}`);
    }
  }

  const ok = !!compiled && !c.diagnostics.some((d) => d.severity === 'error');
  const outputs = (compiled?.outputs ?? []).map((o) => ({
    name: o.name,
    sources: [...new Set(o.lineage.map((l) => `${l.table.key}.${l.column.name}`))],
    pii: o.lineage.some((l) => effectiveVisibility(dict, l.column) === 'PII'),
  }));
  return {
    ok,
    diagnostics: [...pre, ...c.diagnostics],
    tsql,
    postgres: ok && compiled ? compiled.sql : null,
    outputs,
    dependencies: { tables: [...c.tables].sort(), columns: [...c.columns].sort() },
    containsPii: outputs.some((o) => o.pii),
  };
}
