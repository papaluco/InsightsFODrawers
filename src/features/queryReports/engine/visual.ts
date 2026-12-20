// Visual mode: the saved Visual definition (brief: "Saved object definitions > Query Report > visual") → T-SQL.
// The T-SQL is what View SQL shows and what the Visual | SQL toggle copies. It then runs through the same compiler
// as SQL mode (engine/compiler.ts), so every query passes the same checks however it was built (brief: User flows).
// Settings are stored; SQL is generated on every run, never saved.

import {
  columnDisplayName,
  effectiveVisibility,
  findColumn,
  findTable,
  isUsableTable,
  linkBetween,
  regionColumn,
  type Dictionary,
  type DictColumn,
  type DictTable,
} from './dictionary';
import { compileSql, sqlTypeOf } from './compiler';
import { translateFormula } from './formula';
import type { SqlType } from './functions';
import { siteTypeCategoryFor } from './smartParameters';
import type { CompileResult, Diagnostic, ParameterValue, QueryContext } from './types';

// ---------------------------------------------------------------------------------------------
// Definition (matches the brief's Query Report "visual" object)
// ---------------------------------------------------------------------------------------------

export interface FieldSource {
  table: string; // dbo.DE_ImportHeader
  column: string;
  /** CyberSoft roles only: show the raw ID instead of the name (decision 31). */
  raw?: boolean;
}

export type VisualCalc =
  | { kind: 'mapValues'; field: string; map: Record<string, string>; otherwise?: string }
  | { kind: 'buckets'; field: string; buckets: Array<{ min?: number; max?: number; label: string }>; otherwise?: string }
  | { kind: 'ifBlank'; field: string; value: string | number }
  | { kind: 'trim' | 'upper' | 'lower'; field: string }
  | { kind: 'datePart'; field: string; part: 'year' | 'quarter' | 'month' | 'monthName' | 'day' | 'weekday' | 'weekdayName' | 'hour' }
  | { kind: 'dateDiff'; part: 'day' | 'hour' | 'minute' | 'second'; start: string; end: string }
  | { kind: 'round'; field: string; decimals: number }
  /** T-SQL expression over other fields written as [Field label]; functions must be in the catalog. */
  | { kind: 'formula'; expression: string };

/**
 * Point-and-click transforms of a column (screen 4). One chain per column, applied in order.
 * Map values and If blank keep the original value when nothing matches.
 */
export type ColumnTransform =
  | { kind: 'trim' }
  | { kind: 'mapValues'; rows: Array<{ when: string; then: string }>; otherwise?: string }
  | { kind: 'dateFormat'; pattern: string }
  | { kind: 'ifBlank'; value: string }
  /** Excel-style formula; [Value] is the result of the previous step. */
  | { kind: 'formula'; expression: string };

/** Display formatting is a column setting, not a transform: it changes how a value looks, never the query (brief). */
export interface ColumnFormat {
  kind: 'number' | 'currency' | 'percent' | 'date' | 'text';
  decimals?: number;
  /** Date styles: short (12/9/2026), medium (Dec 9, 2026), long (December 9, 2026), dateTime (Dec 9, 2026, 8:15 AM). */
  dateStyle?: 'short' | 'medium' | 'long' | 'dateTime';
}

export interface VisualField {
  id: string;
  /** The display name (screen 4). Defaults to the dictionary's friendly name. */
  label?: string;
  source?: FieldSource;
  calc?: VisualCalc;
  transforms?: ColumnTransform[];
  format?: ColumnFormat;
  /** Kept for filters or sorting, not shown (column settings: Hide from output). */
  hidden?: boolean;
}

export type FilterOperator =
  | 'equals' | 'notEquals' | 'greaterThan' | 'greaterOrEqual' | 'lessThan' | 'lessOrEqual'
  | 'between' | 'in' | 'notIn' | 'contains' | 'notContains' | 'startsWith' | 'endsWith'
  | 'isBlank' | 'isNotBlank' | 'isTrue' | 'isFalse';

export type FilterValue =
  | string
  | number
  | boolean
  | Array<string | number>
  | { from: string | number; to: string | number }
  | { param: string };

export interface VisualCondition {
  field: string;
  operator: FilterOperator;
  value?: FilterValue;
}

export interface VisualFilterGroup {
  op: 'AND' | 'OR';
  conditions: VisualCondition[];
  groups: VisualFilterGroup[];
}

/** Brief Flow 9 / Prompt 3b item 9: the district name as a pseudo field. It can be a group-by option or the field of a Count distinct;
 *  it is never added to a summary on its own. */
export const DISTRICT_FIELD = '__district';

export type MeasureFn = 'COUNT' | 'COUNT_DISTINCT' | 'SUM' | 'AVG' | 'MIN' | 'MAX';

export interface VisualMeasure {
  id: string;
  label: string;
  fn: MeasureFn;
  /** Omitted for COUNT(*). */
  field?: string;
}

export interface VisualHaving {
  measure: string;
  operator: 'equals' | 'notEquals' | 'greaterThan' | 'greaterOrEqual' | 'lessThan' | 'lessOrEqual';
  value: number;
}

export interface VisualDefinition {
  baseTable: string;
  fields: VisualField[];
  filters: VisualFilterGroup;
  summarize?: { groupBy: string[]; measures: VisualMeasure[]; having: VisualHaving[] } | null;
  sort?: Array<{ field: string; dir: 'asc' | 'desc' }>;
  top?: number | { value: number; percent: boolean } | null;
  distinct?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Emitter
// ---------------------------------------------------------------------------------------------

const br = (name: string) => `[${name.replace(/]/g, ']]')}]`;
const tbl = (t: DictTable) => `[dbo].${br(t.name)}`;
const str = (v: string) => `'${v.replace(/'/g, "''")}'`;

class VisualError extends Error {}

/**
 * Many-to-one join path from `base` to `target` over Data Dictionary links (foreign keys and links added by hand;
 * unaccepted suggestions are ignored), up to 3 hops. null when there is none. Also used by the Data panel.
 */
export function linkPath(dict: Dictionary, base: DictTable, target: DictTable): DictTable[] | null {
  if (target === base) return [base];
  const queue: DictTable[][] = [[base]];
  const seen = new Set([base.key]);
  while (queue.length) {
    const path = queue.shift()!;
    if (path.length > 4) break;
    const last = path[path.length - 1];
    const parents = dict.relationships
      .filter((r) => r.child === last.key && r.source !== 'suggested')
      .map((r) => findTable(dict, r.parent))
      .filter((t): t is DictTable => !!t && t.mirrored);
    for (const p of parents) {
      if (seen.has(p.key)) continue;
      const next = [...path, p];
      if (p === target) return next;
      seen.add(p.key);
      queue.push(next);
    }
  }
  return null;
}

interface Join {
  alias: string;
  sql: string;
}

class VisualEmitter {
  readonly diagnostics: Diagnostic[] = [];
  private readonly joins: Join[] = [];
  private readonly joinKeys = new Map<string, string>(); // path key → alias
  private readonly fieldSql = new Map<string, string>();
  private readonly fieldLabel = new Map<string, string>();
  private readonly base: DictTable;
  /** Parameter name → type (set by the caller for placeholder mode). */
  paramTypes: Record<string, string> = {};

  constructor(
    private readonly dict: Dictionary,
    private readonly ctx: QueryContext,
    private readonly def: VisualDefinition,
    /** View SQL and the Visual → SQL toggle show @Parameters; running uses the resolved values. */
    private readonly placeholders = false,
  ) {
    const base = findTable(dict, def.baseTable);
    if (!base || !isUsableTable(base)) this.fail(`${def.baseTable} isn't available.`);
    this.base = base!;
  }

  fail(message: string, code: Diagnostic['code'] = 'BLOCKED'): never {
    this.diagnostics.push({ severity: 'error', code, message });
    throw new VisualError(message);
  }

  /** Many-to-one join path from the base table to `target` over dictionary links. */
  pathTo(target: DictTable): DictTable[] {
    return linkPath(this.dict, this.base, target) ?? this.fail(`${target.name} isn't linked to ${this.base.name} in the Data Dictionary.`);
  }

  /** Alias of a table reached along a path, adding LEFT JOINs as needed. */
  aliasFor(path: DictTable[]): string {
    let alias = 't0';
    let key = this.base.key;
    for (let i = 1; i < path.length; i += 1) {
      const child = path[i - 1];
      const parent = path[i];
      key = `${key}>${parent.key}`;
      const existing = this.joinKeys.get(key);
      if (existing) {
        alias = existing;
        continue;
      }
      const link = linkBetween(this.dict, child, parent);
      if (!link) this.fail(`No link from ${child.name} to ${parent.name}.`);
      const next = `j${this.joins.length + 1}`;
      this.joins.push({
        alias: next,
        sql: `LEFT JOIN ${tbl(parent)} AS ${next} ON ${next}.${br(link!.parentColumn)} = ${alias}.${br(link!.childColumn)}`,
      });
      this.joinKeys.set(key, next);
      alias = next;
    }
    return alias;
  }

  /** "Show as name": join the lookup table and use its display column. */
  nameColumn(ownerAlias: string, owner: DictTable, col: DictColumn): string {
    const target = findTable(this.dict, col.resolveTo!.table)!;
    const key = `${ownerAlias}.${col.name}>${target.key}`;
    let alias = this.joinKeys.get(key);
    if (!alias) {
      const link = this.dict.relationships.find(
        (r) => r.child === owner.key && r.childColumn.toLowerCase() === col.name.toLowerCase() && r.parent === target.key,
      );
      const parentColumn = link?.parentColumn ?? target.columns.find((c) => c.primaryKey)?.name;
      if (!parentColumn) this.fail(`Can't show ${col.name} as a name: ${target.name} has no key.`);
      alias = `n${this.joins.length + 1}`;
      this.joins.push({ alias, sql: `LEFT JOIN ${tbl(target)} AS ${alias} ON ${alias}.${br(parentColumn!)} = ${ownerAlias}.${br(col.name)}` });
      this.joinKeys.set(key, alias);
    }
    return `${alias}.${br(col.resolveTo!.column)}`;
  }

  sourceSql(src: FieldSource): { sql: string; col: DictColumn } {
    const table = findTable(this.dict, src.table);
    if (!table || !isUsableTable(table)) this.fail(`${src.table} isn't available.`);
    const col = findColumn(table!, src.column);
    if (!col) this.fail(`${src.column} isn't in ${table!.name}.`, 'UNKNOWN');
    const alias = this.aliasFor(this.pathTo(table!));
    const vis = effectiveVisibility(this.dict, col!);
    const wantsRaw = src.raw && this.ctx.audience === 'cybersoft';
    if (vis === 'ResolveToName' && !wantsRaw) return { sql: this.nameColumn(alias, table!, col!), col: col! };
    return { sql: `${alias}.${br(col!.name)}`, col: col! };
  }

  defaultLabel(f: VisualField): string {
    if (f.label) return f.label;
    if (f.source) {
      const table = findTable(this.dict, f.source.table);
      const col = table ? findColumn(table, f.source.column) : undefined;
      return col ? columnDisplayName(col, f.source.raw && this.ctx.audience === 'cybersoft') : f.source.column;
    }
    return f.id;
  }

  field(id: string, stack: string[] = []): string {
    const cached = this.fieldSql.get(id);
    if (cached) return cached;
    if (stack.includes(id)) this.fail(`Field ${id} refers to itself.`);
    const f = this.def.fields.find((x) => x.id === id);
    if (!f) this.fail(`Field ${id} isn't defined.`);
    let sql: string;
    let type: SqlType = 'unknown';
    if (f!.source) {
      const src = this.sourceSql(f!.source);
      sql = src.sql;
      type = src.col.visibility === 'ResolveToName' && !f!.source.raw ? 'text' : sqlTypeOf(src.col.type);
    } else if (f!.calc) sql = this.calc(f!.calc, [...stack, id]);
    else return this.fail(`Field ${id} has no source.`);
    for (const t of f!.transforms ?? []) {
      const r = this.transform(sql, type, t, [...stack, id]);
      sql = r.sql;
      type = r.type;
    }
    this.fieldSql.set(id, sql);
    return sql;
  }

  /** One step of a column's transform chain (screen 4). */
  transform(x: string, type: SqlType, t: ColumnTransform, stack: string[]): { sql: string; type: SqlType } {
    const lit = (v: string, as: SqlType) => (as === 'number' && /^-?\d+(\.\d+)?$/.test(v.trim()) ? v.trim() : str(v));
    switch (t.kind) {
      case 'trim':
        return { sql: `TRIM(${x})`, type: 'text' };
      case 'dateFormat':
        return { sql: `FORMAT(${x}, ${str(t.pattern)})`, type: 'text' };
      case 'ifBlank':
        return { sql: type === 'text' ? `ISNULL(NULLIF(${x}, ''), ${str(t.value)})` : `ISNULL(${x}, ${lit(t.value, type)})`, type };
      case 'mapValues': {
        if (t.rows.length === 0) return { sql: x, type };
        const whens = t.rows.map((r) => `WHEN ${lit(r.when, type)} THEN ${str(r.then)}`).join(' ');
        const other = t.otherwise !== undefined && t.otherwise !== '' ? str(t.otherwise) : `CAST(${x} AS varchar(4000))`;
        return { sql: `CASE ${x} ${whens} ELSE ${other} END`, type: 'text' };
      }
      case 'formula': {
        const r = translateFormula(t.expression, (label) => (label.toLowerCase() === 'value' ? x : this.refSql(label, stack)));
        if (!r.ok) return this.fail(`Formula: ${r.error}`);
        return { sql: `(${r.tsql})`, type: 'unknown' };
      }
      default:
        return this.fail('Unknown transform.');
    }
  }

  /** SQL for a field referenced by its display name or id inside a formula. */
  refSql(labelOrId: string, stack: string[]): string | null {
    const ref = this.def.fields.find((x) => x.id === labelOrId || this.defaultLabel(x).toLowerCase() === labelOrId.toLowerCase());
    return ref ? this.field(ref.id, stack) : null;
  }

  calc(c: VisualCalc, stack: string[]): string {
    switch (c.kind) {
      case 'mapValues': {
        const f = this.field(c.field, stack);
        const whens = Object.entries(c.map).map(([k, v]) => `WHEN ${/^-?\d+(\.\d+)?$/.test(k) ? k : str(k)} THEN ${str(v)}`);
        return `CASE ${f} ${whens.join(' ')}${c.otherwise !== undefined ? ` ELSE ${str(c.otherwise)}` : ''} END`;
      }
      case 'buckets': {
        const f = this.field(c.field, stack);
        const whens = c.buckets.map((b) => {
          const conds = [b.min !== undefined ? `${f} >= ${Number(b.min)}` : null, b.max !== undefined ? `${f} < ${Number(b.max)}` : null].filter(Boolean);
          return `WHEN ${conds.join(' AND ') || '1 = 1'} THEN ${str(b.label)}`;
        });
        return `CASE ${whens.join(' ')}${c.otherwise !== undefined ? ` ELSE ${str(c.otherwise)}` : ''} END`;
      }
      case 'ifBlank':
        return `ISNULL(${this.field(c.field, stack)}, ${typeof c.value === 'number' ? c.value : str(c.value)})`;
      case 'trim':
        return `TRIM(${this.field(c.field, stack)})`;
      case 'upper':
        return `UPPER(${this.field(c.field, stack)})`;
      case 'lower':
        return `LOWER(${this.field(c.field, stack)})`;
      case 'datePart': {
        const f = this.field(c.field, stack);
        if (c.part === 'monthName') return `DATENAME(month, ${f})`;
        if (c.part === 'weekdayName') return `DATENAME(weekday, ${f})`;
        return `DATEPART(${c.part}, ${f})`;
      }
      case 'dateDiff':
        return `DATEDIFF(${c.part}, ${this.field(c.start, stack)}, ${this.field(c.end, stack)})`;
      case 'round':
        return `ROUND(${this.field(c.field, stack)}, ${Math.trunc(Number(c.decimals))})`;
      case 'formula': {
        const r = translateFormula(c.expression, (label) => this.refSql(label, stack));
        if (!r.ok) return this.fail(`Formula: ${r.error}`);
        return `(${r.tsql})`;
      }
      default:
        return this.fail('Unknown calculated column.');
    }
  }

  // --- filters ---------------------------------------------------------------------------------
  value(v: FilterValue | undefined): string {
    if (v === undefined || v === null) this.fail('A filter needs a value.');
    if (typeof v === 'number') return String(v);
    if (typeof v === 'boolean') return v ? '1' : '0';
    if (typeof v === 'string') return str(v);
    if (Array.isArray(v)) return v.map((x) => (typeof x === 'number' ? String(x) : str(x))).join(', ');
    this.fail('Unsupported filter value.');
  }

  paramValue(name: string): ParameterValue {
    const params = this.ctx.parameters ?? {};
    const key = Object.keys(params).find((k) => k.toLowerCase() === name.toLowerCase());
    if (key === undefined || params[key] === undefined || params[key] === null) this.fail(`Parameter ${name} has no value.`, 'PARAMETER');
    return params[key!];
  }

  condition(c: VisualCondition): string | null {
    const f = this.field(c.field);
    let v = c.value;
    if (this.placeholders && v && typeof v === 'object' && !Array.isArray(v) && 'param' in v) {
      const n = v.param;
      const defType = this.paramTypes[n];
      if (defType === 'dateRange') return `${f} >= @${n}_start AND ${f} < @${n}_end`;
      if (defType === 'text' || defType === 'number' || defType === 'select') {
        const ops: Partial<Record<FilterOperator, string>> = { equals: '=', notEquals: '<>', greaterThan: '>', greaterOrEqual: '>=', lessThan: '<', lessOrEqual: '<=' };
        if (ops[c.operator]) return `${f} ${ops[c.operator]} @${n}`;
        if (c.operator === 'contains') return `${f} LIKE '%' + @${n} + '%'`;
        if (c.operator === 'startsWith') return `${f} LIKE @${n} + '%'`;
      }
    }
    if (v && typeof v === 'object' && !Array.isArray(v) && 'param' in v) {
      const p = this.paramValue(v.param);
      if (p && typeof p === 'object' && !Array.isArray(p)) {
        // Date range parameter: [start, end) in UTC, like the stored data.
        return `${f} >= ${str(p.start.replace('Z', '').replace('.000', ''))} AND ${f} < ${str(p.end.replace('Z', '').replace('.000', ''))}`;
      }
      if (typeof p === 'string' && siteTypeCategoryFor(p)) {
        // "All elementary Sites": Sites whose Site type category matches.
        return `${f} IN (SELECT [Description] FROM [dbo].[PR_SiteType] WHERE [SiteTypeTypeCode] = ${str(siteTypeCategoryFor(p)!)})`;
      }
      if (p === 'AllSites' || p === 'AllDistricts' || p === 'MyDistrict') return null; // no filter (scope still applies)
      v = p as FilterValue;
    }
    // A parameter that holds several values (Sites) turns = into IN.
    if (Array.isArray(v) && c.operator === 'equals') return `${f} IN (${this.value(v)})`;
    if (Array.isArray(v) && c.operator === 'notEquals') return `${f} NOT IN (${this.value(v)})`;
    switch (c.operator) {
      case 'equals': return `${f} = ${this.value(v)}`;
      case 'notEquals': return `${f} <> ${this.value(v)}`;
      case 'greaterThan': return `${f} > ${this.value(v)}`;
      case 'greaterOrEqual': return `${f} >= ${this.value(v)}`;
      case 'lessThan': return `${f} < ${this.value(v)}`;
      case 'lessOrEqual': return `${f} <= ${this.value(v)}`;
      case 'between': {
        const r = v as { from: string | number; to: string | number };
        return `${f} BETWEEN ${this.value(r.from)} AND ${this.value(r.to)}`;
      }
      case 'in': return `${f} IN (${this.value(v)})`;
      case 'notIn': return `${f} NOT IN (${this.value(v)})`;
      case 'contains': return `${f} LIKE ${str(`%${String(v)}%`)}`;
      case 'notContains': return `${f} NOT LIKE ${str(`%${String(v)}%`)}`;
      case 'startsWith': return `${f} LIKE ${str(`${String(v)}%`)}`;
      case 'endsWith': return `${f} LIKE ${str(`%${String(v)}`)}`;
      case 'isBlank': return `${f} IS NULL`;
      case 'isNotBlank': return `${f} IS NOT NULL`;
      case 'isTrue': return `${f} = 1`;
      case 'isFalse': return `${f} = 0`;
      default: return this.fail(`Unknown operator ${String(c.operator)}.`);
    }
  }

  group(g: VisualFilterGroup): string | null {
    const parts = [
      ...g.conditions.map((c) => this.condition(c)),
      ...g.groups.map((sub) => this.group(sub)),
    ].filter((p): p is string => !!p);
    if (parts.length === 0) return null;
    return parts.length === 1 ? parts[0] : `(${parts.join(` ${g.op} `)})`;
  }

  // --- statement ---------------------------------------------------------------------------------
  emit(): string {
    const def = this.def;
    const labels = new Set<string>();
    const label = (wanted: string) => {
      let l = wanted;
      let i = 2;
      while (labels.has(l.toLowerCase())) l = `${wanted} (${i++})`;
      labels.add(l.toLowerCase());
      return l;
    };

    const select: string[] = [];
    const groupBy: string[] = [];
    const measureSql = new Map<string, string>();
    const summarize = def.summarize && (def.summarize.groupBy.length > 0 || def.summarize.measures.length > 0) ? def.summarize : null;

    if (summarize) {
      for (const id of summarize.groupBy) {
        const isDistrict = id === DISTRICT_FIELD;
        const sql = isDistrict ? this.districtName() ?? this.fail('District is not available for this table.') : this.field(id);
        const l = label(isDistrict ? 'District' : this.defaultLabel(def.fields.find((f) => f.id === id) ?? { id }));
        this.fieldLabel.set(id, l);
        select.push(`${sql} AS ${br(l)}`);
        groupBy.push(sql);
      }
      for (const m of summarize.measures) {
        const arg = m.field === DISTRICT_FIELD ? this.districtName() ?? this.fail('District is not available for this table.') : m.field ? this.field(m.field) : '*';
        const sql =
          m.fn === 'COUNT_DISTINCT' ? `COUNT(DISTINCT ${arg})` : m.fn === 'COUNT' ? `COUNT(${arg})` : `${m.fn}(${arg})`;
        measureSql.set(m.id, sql);
        const l = label(m.label);
        this.fieldLabel.set(m.id, l);
        select.push(`${sql} AS ${br(l)}`);
      }
    } else {
      for (const f of def.fields) {
        const sql = this.field(f.id);
        if (f.hidden) continue;
        const l = label(this.defaultLabel(f));
        this.fieldLabel.set(f.id, l);
        select.push(`${sql} AS ${br(l)}`);
      }
    }

    // Brief Flow 9: a District name column is added whenever more than one district is in scope.
    if (this.ctx.regionIds.length > 1) {
      const district = this.districtName();
      if (district) {
        // A summary groups by District only when the author ticks it (Prompt 3b item 9); a plain list always shows it.
        if (!summarize) select.unshift(`${district} AS ${br(label('District'))}`);
      }
    }

    const where = this.group(def.filters);
    const having = summarize?.having
      .map((h) => {
        const sql = measureSql.get(h.measure);
        if (!sql) this.fail(`Summary filter on an unknown measure (${h.measure}).`);
        const op = { equals: '=', notEquals: '<>', greaterThan: '>', greaterOrEqual: '>=', lessThan: '<', lessOrEqual: '<=' }[h.operator];
        return `${sql} ${op} ${Number(h.value)}`;
      })
      .join(' AND ');

    const order = (def.sort ?? []).map((s) => {
      const l = this.fieldLabel.get(s.field);
      const sql = l ? br(l) : this.field(s.field);
      return `${sql} ${s.dir === 'desc' ? 'DESC' : 'ASC'}`;
    });

    const top = def.top == null ? '' : typeof def.top === 'number' ? `TOP ${Math.trunc(def.top)} ` : `TOP ${Math.trunc(def.top.value)}${def.top.percent ? ' PERCENT' : ''} `;
    const lines = [
      `SELECT ${def.distinct ? 'DISTINCT ' : ''}${top}${select.join(',\n       ')}`,
      `FROM ${tbl(this.base)} AS t0`,
      ...this.joins.map((j) => j.sql),
    ];
    if (where) lines.push(`WHERE ${where}`);
    if (groupBy.length) lines.push(`GROUP BY ${groupBy.join(', ')}`);
    if (having) lines.push(`HAVING ${having}`);
    if (order.length) lines.push(`ORDER BY ${order.join(', ')}`);
    return lines.join('\n');
  }

  /** Output label of each field and measure (unique), so results can be matched back to column settings. */
  labelsById(): Record<string, string> {
    return Object.fromEntries(this.fieldLabel);
  }

  /** PR_Region.Name reached along the base table's region path. */
  districtName(): string | null {
    const regionTable = findTable(this.dict, 'PR_Region')!;
    let owner = this.base;
    let alias = 't0';
    if (this.base.tenantScope === 'Chained' && this.base.regionPath) {
      const path = this.base.regionPath.map((p) => findTable(this.dict, p)!).filter(Boolean);
      alias = this.aliasFor(path);
      owner = path[path.length - 1];
    } else if (this.base.tenantScope !== 'Regional') {
      return null;
    }
    if (owner === regionTable) return `${alias}.[Name]`;
    const rc = regionColumn(owner);
    if (!rc) return null;
    const key = `${alias}.${rc.name}>district`;
    let r = this.joinKeys.get(key);
    if (!r) {
      r = `d${this.joins.length + 1}`;
      this.joins.push({ alias: r, sql: `LEFT JOIN [dbo].[PR_Region] AS ${r} ON ${r}.[RegionId] = ${alias}.${br(rc.name)}` });
      this.joinKeys.set(key, r);
    }
    return `${r}.[Name]`;
  }
}

/** Visual definition → T-SQL (for View SQL and the Visual | SQL toggle). */
export function visualToTsql(
  def: VisualDefinition,
  dict: Dictionary,
  ctx: QueryContext,
  opts: { placeholders?: boolean; parameterTypes?: Record<string, string> } = {},
): { tsql: string | null; diagnostics: Diagnostic[]; fieldLabels: Record<string, string> } {
  const emitter = (() => {
    try {
      const e = new VisualEmitter(dict, ctx, def, !!opts.placeholders);
      e.paramTypes = opts.parameterTypes ?? {};
      return e;
    } catch (err) {
      if (err instanceof VisualError) return null;
      throw err;
    }
  })();
  if (!emitter) return { tsql: null, diagnostics: [{ severity: 'error', code: 'BLOCKED', message: `${def.baseTable} isn't available.` }], fieldLabels: {} };
  try {
    const tsql = emitter.emit();
    return { tsql, diagnostics: emitter.diagnostics, fieldLabels: emitter.labelsById() };
  } catch (err) {
    if (err instanceof VisualError) return { tsql: null, diagnostics: emitter.diagnostics, fieldLabels: {} };
    throw err;
  }
}

/** Visual definition → checked, scoped Postgres (the same compiler as SQL mode). */
export function compileVisual(def: VisualDefinition, dict: Dictionary, ctx: QueryContext): CompileResult & { fieldLabels: Record<string, string> } {
  const { tsql, diagnostics, fieldLabels } = visualToTsql(def, dict, ctx);
  if (!tsql) {
    return { ok: false, diagnostics, tsql: '', postgres: null, outputs: [], dependencies: { tables: [], columns: [] }, containsPii: false, fieldLabels };
  }
  const result = compileSql(tsql, dict, ctx);
  return { ...result, diagnostics: [...diagnostics, ...result.diagnostics], fieldLabels };
}
