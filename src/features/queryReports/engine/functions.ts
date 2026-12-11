// Function catalog lookups and the T-SQL → Postgres forms (brief: Function catalog; plan 4.1).
// The catalog (data/functionCatalog.json) is the allowlist: a function that isn't in it is rejected.

import catalogFile from '../data/functionCatalog.json';
import { PROTOTYPE_LIMITATION } from './types';

export type SqlType = 'text' | 'number' | 'date' | 'bool' | 'unknown';

export interface CatalogFunction {
  name: string;
  category: string;
  args: Array<{ name: string; type: string; repeat?: boolean; optional?: boolean }>;
  returnType: string;
  description: string;
  example: string;
  pg: string;
}

export const FUNCTION_CATALOG: CatalogFunction[] = catalogFile.functions as CatalogFunction[];
export const WINDOW_FUNCTIONS = new Set(catalogFile.windowFunctions);
export const AGGREGATES = new Set(catalogFile.aggregates);
const byName = new Map(FUNCTION_CATALOG.map((f) => [f.name, f]));

export const findFunction = (name: string) => byName.get(name.toUpperCase());

export function returnSqlType(fn: CatalogFunction): SqlType {
  switch (fn.returnType) {
    case 'text': return 'text';
    case 'int':
    case 'number': return 'number';
    case 'date':
    case 'datetime': return 'date';
    case 'bool': return 'bool';
    default: return 'unknown';
  }
}

/** Compiled argument handed in by the compiler. */
export interface Arg {
  sql: string;
  type: SqlType;
  /** Bare word as written, for date parts (day, month…) and CONVERT target types. */
  word?: string;
  /** Number literal value, for CONVERT styles. */
  literal?: number | string;
}

export type FnResult = { ok: true; sql: string; type: SqlType } | { ok: false; code: 'BLOCKED' | 'LIMITATION'; message: string };

const fail = (message: string): FnResult => ({ ok: false, code: 'LIMITATION', message: `${PROTOTYPE_LIMITATION}: ${message}` });

// --- date parts ---------------------------------------------------------------------------------
const PART_ALIASES: Record<string, string> = {
  year: 'year', yy: 'year', yyyy: 'year',
  quarter: 'quarter', qq: 'quarter', q: 'quarter',
  month: 'month', mm: 'month', m: 'month',
  dayofyear: 'dayofyear', dy: 'dayofyear', y: 'dayofyear',
  day: 'day', dd: 'day', d: 'day',
  week: 'week', wk: 'week', ww: 'week',
  weekday: 'weekday', dw: 'weekday', w: 'weekday',
  hour: 'hour', hh: 'hour',
  minute: 'minute', mi: 'minute', n: 'minute',
  second: 'second', ss: 'second', s: 'second',
};

function datePart(arg: Arg): string | null {
  const raw = (arg.word ?? '').toLowerCase().replace(/'/g, '');
  return PART_ALIASES[raw] ?? null;
}

const INTERVALS: Record<string, string> = {
  year: "interval '1 year'", quarter: "interval '3 months'", month: "interval '1 month'", dayofyear: "interval '1 day'",
  day: "interval '1 day'", week: "interval '7 days'", weekday: "interval '1 day'", hour: "interval '1 hour'",
  minute: "interval '1 minute'", second: "interval '1 second'",
};

function dateDiff(part: string, a: string, b: string): string | null {
  const y = (x: string) => `extract(year from ${x})`;
  switch (part) {
    case 'year': return `(${y(b)} - ${y(a)})::int`;
    case 'quarter': return `((${y(b)} * 4 + extract(quarter from ${b})) - (${y(a)} * 4 + extract(quarter from ${a})))::int`;
    case 'month': return `((${y(b)} * 12 + extract(month from ${b})) - (${y(a)} * 12 + extract(month from ${a})))::int`;
    case 'day':
    case 'dayofyear':
    case 'weekday': return `((${b})::date - (${a})::date)`;
    // SQL Server counts Sunday boundaries (DATEFIRST 7).
    case 'week': return `((((${b})::date - extract(dow from ${b})::int) - ((${a})::date - extract(dow from ${a})::int)) / 7)`;
    case 'hour': return `floor(extract(epoch from (date_trunc('hour', ${b}) - date_trunc('hour', ${a}))) / 3600)::int`;
    case 'minute': return `floor(extract(epoch from (date_trunc('minute', ${b}) - date_trunc('minute', ${a}))) / 60)::int`;
    case 'second': return `floor(extract(epoch from (date_trunc('second', ${b}) - date_trunc('second', ${a}))))::int`;
    default: return null;
  }
}

function datePartSql(part: string, d: string): string | null {
  switch (part) {
    case 'year':
    case 'quarter':
    case 'month':
    case 'day':
    case 'hour':
    case 'minute': return `extract(${part} from ${d})::int`;
    case 'second': return `floor(extract(second from ${d}))::int`;
    case 'dayofyear': return `extract(doy from ${d})::int`;
    case 'weekday': return `(extract(dow from ${d})::int + 1)`; // Sunday = 1 (DATEFIRST 7)
    case 'week': return `(floor((extract(doy from ${d}) - 1 + extract(dow from date_trunc('year', ${d}))) / 7) + 1)::int`;
    default: return null;
  }
}

// --- CONVERT / FORMAT ------------------------------------------------------------------------------
const CONVERT_STYLES: Record<number, string> = {
  101: 'MM/DD/YYYY', 103: 'DD/MM/YYYY', 110: 'MM-DD-YYYY', 112: 'YYYYMMDD', 120: 'YYYY-MM-DD HH24:MI:SS', 23: 'YYYY-MM-DD',
};

/** T-SQL type name (as written) → Postgres type; null when not supported. */
export function pgTypeFor(tsqlType: string, length?: number | null, scale?: number | null): { sql: string; type: SqlType } | null {
  const t = tsqlType.toLowerCase();
  if (['varchar', 'nvarchar', 'char', 'nchar'].includes(t)) {
    return { sql: length && length > 0 ? `varchar(${length})` : 'text', type: 'text' };
  }
  if (t === 'text' || t === 'ntext') return { sql: 'text', type: 'text' };
  if (t === 'int' || t === 'integer') return { sql: 'integer', type: 'number' };
  if (t === 'bigint') return { sql: 'bigint', type: 'number' };
  if (t === 'smallint' || t === 'tinyint') return { sql: 'smallint', type: 'number' };
  if (t === 'decimal' || t === 'numeric') return { sql: length ? `numeric(${length}${scale != null ? `, ${scale}` : ''})` : 'numeric', type: 'number' };
  if (t === 'float' || t === 'real') return { sql: 'double precision', type: 'number' };
  if (t === 'money' || t === 'smallmoney') return { sql: 'numeric(19, 4)', type: 'number' };
  if (t === 'bit') return { sql: 'boolean', type: 'bool' };
  if (t === 'date') return { sql: 'date', type: 'date' };
  if (t === 'datetime' || t === 'datetime2' || t === 'smalldatetime') return { sql: 'timestamp', type: 'date' };
  if (t === 'time') return { sql: 'time', type: 'date' };
  return null;
}

function netDatePattern(p: string): string | null {
  // .NET custom date pattern → Postgres to_char pattern (simple subset).
  const map: Array<[RegExp, string]> = [
    [/yyyy/g, 'YYYY'], [/yy/g, 'YY'], [/MMMM/g, 'FMMonth'], [/MMM/g, 'Mon'], [/MM/g, 'MM'], [/dddd/g, 'FMDay'],
    [/ddd/g, 'Dy'], [/dd/g, 'DD'], [/HH/g, 'HH24'], [/hh/g, 'HH12'], [/mm/g, 'MI'], [/ss/g, 'SS'], [/tt/g, 'AM'],
  ];
  if (/[^yMdHhmst\s\-/:.,]/.test(p)) return null;
  let out = p;
  for (const [re, rep] of map) out = out.replace(re, rep);
  if (/(^|[^A-Za-z])[Mdh]($|[^A-Za-z])/.test(out)) return null; // single-letter tokens not supported
  return out;
}

function netNumberPattern(p: string): string | null {
  const m = /^#,##0(\.0+)?$/.exec(p) ?? /^0(\.0+)?$/.exec(p);
  if (!m) return null;
  const decimals = m[1] ?? '';
  return p.startsWith('#,') ? `FM999,999,999,990${decimals}` : `FM999999999990${decimals}`;
}

// --- main ---------------------------------------------------------------------------------------
export function translateFunction(fn: CatalogFunction, args: Arg[], nowIsoUtc: string): FnResult {
  const n = args.length;
  const required = fn.args.filter((a) => !a.optional && !a.repeat).length;
  const variadic = fn.args.some((a) => a.repeat);
  if (n < required || (!variadic && n > fn.args.length)) {
    return { ok: false, code: 'BLOCKED', message: `${fn.name} expects ${fn.args.length} argument${fn.args.length === 1 ? '' : 's'}.` };
  }
  const rt = returnSqlType(fn);

  if (!fn.pg.startsWith('special:')) {
    const sql = fn.pg.replace(/\$(\d+)/g, (_, i: string) => args[Number(i) - 1]?.sql ?? 'NULL');
    return { ok: true, sql, type: rt === 'unknown' ? args[0]?.type ?? 'unknown' : rt };
  }

  switch (fn.pg) {
    case 'special:now':
      return { ok: true, sql: `TIMESTAMP '${nowIsoUtc}'`, type: 'date' };
    case 'special:concat':
      return { ok: true, sql: `concat(${args.map((a) => a.sql).join(', ')})`, type: 'text' };
    case 'special:concat_ws':
      return { ok: true, sql: `concat_ws(${args.map((a) => a.sql).join(', ')})`, type: 'text' };
    case 'special:coalesce':
      return { ok: true, sql: `coalesce(${args.map((a) => a.sql).join(', ')})`, type: args[0]?.type ?? 'unknown' };
    case 'special:iif':
      return { ok: true, sql: `(CASE WHEN ${args[0].sql} THEN ${args[1].sql} ELSE ${args[2].sql} END)`, type: args[1].type };
    case 'special:choose': {
      const whens = args.slice(1).map((a, i) => `WHEN ${i + 1} THEN ${a.sql}`).join(' ');
      return { ok: true, sql: `(CASE ${args[0].sql} ${whens} END)`, type: args[1]?.type ?? 'unknown' };
    }
    case 'special:dateadd': {
      const part = datePart(args[0]);
      if (!part) return fail(`DATEADD date part "${args[0].word ?? args[0].sql}"`);
      return { ok: true, sql: `(${args[2].sql} + (${args[1].sql}) * ${INTERVALS[part]})`, type: 'date' };
    }
    case 'special:datediff': {
      const part = datePart(args[0]);
      const sql = part ? dateDiff(part, args[1].sql, args[2].sql) : null;
      if (!sql) return fail(`DATEDIFF date part "${args[0].word ?? args[0].sql}"`);
      return { ok: true, sql, type: 'number' };
    }
    case 'special:datepart': {
      const part = datePart(args[0]);
      const sql = part ? datePartSql(part, args[1].sql) : null;
      if (!sql) return fail(`DATEPART date part "${args[0].word ?? args[0].sql}"`);
      return { ok: true, sql, type: 'number' };
    }
    case 'special:datename': {
      const part = datePart(args[0]);
      if (part === 'month') return { ok: true, sql: `to_char(${args[1].sql}, 'FMMonth')`, type: 'text' };
      if (part === 'weekday') return { ok: true, sql: `to_char(${args[1].sql}, 'FMDay')`, type: 'text' };
      const sql = part ? datePartSql(part, args[1].sql) : null;
      if (!sql) return fail(`DATENAME date part "${args[0].word ?? args[0].sql}"`);
      return { ok: true, sql: `(${sql})::text`, type: 'text' };
    }
    case 'special:convert': {
      const target = pgTypeFor(args[0].word ?? '', typeof args[0].literal === 'number' ? args[0].literal : null);
      if (!target) return fail(`CONVERT to ${args[0].word ?? 'this type'}`);
      if (n === 3) {
        const style = typeof args[2].literal === 'number' ? CONVERT_STYLES[args[2].literal] : undefined;
        if (target.type !== 'text' || !style) return fail(`CONVERT style ${args[2].literal ?? args[2].sql}`);
        return { ok: true, sql: `to_char(${args[1].sql}, '${style}')`, type: 'text' };
      }
      return { ok: true, sql: `CAST(${args[1].sql} AS ${target.sql})`, type: target.type };
    }
    case 'special:try_convert': {
      const target = pgTypeFor(args[0].word ?? '', typeof args[0].literal === 'number' ? args[0].literal : null);
      if (!target || (target.type !== 'number' && target.type !== 'date')) return fail(`TRY_CONVERT to ${args[0].word ?? 'this type'}`);
      const pattern = target.type === 'number' ? '^\\s*-?\\d+(\\.\\d+)?\\s*$' : '^\\s*\\d{4}-\\d{2}-\\d{2}';
      return {
        ok: true,
        sql: `(CASE WHEN (${args[1].sql})::text ~ '${pattern}' THEN CAST((${args[1].sql})::text AS ${target.sql}) END)`,
        type: target.type,
      };
    }
    case 'special:format': {
      const pattern = typeof args[1].literal === 'string' ? args[1].literal : null;
      if (pattern === null) return fail('FORMAT needs a text pattern');
      if (args[0].type === 'number') {
        const p = netNumberPattern(pattern);
        if (!p) return fail(`FORMAT pattern "${pattern}"`);
        return { ok: true, sql: `to_char(${args[0].sql}, '${p}')`, type: 'text' };
      }
      const p = netDatePattern(pattern);
      if (!p) return fail(`FORMAT pattern "${pattern}"`);
      return { ok: true, sql: `to_char(${args[0].sql}, '${p}')`, type: 'text' };
    }
    default:
      return fail(fn.name);
  }
}
