// Chart and Pivot views ("widgets"; brief: Visualizations, Q3, Q4, "Saved object definitions"). Pure TypeScript.
//
// RULE: every aggregate is computed in the generated SQL (GROUP BY), never in the browser ("aggregate is applied in the
// generated SQL"; Q4 "calculated in the query, so it is not cut off by the row limit"). A widget does not change the report's
// query: it WRAPS it. The report's own T-SQL becomes a derived table and the widget adds the grouping on top:
//
//     SELECT <x bucket> AS [x], <aggregate> AS [y] FROM ( <the report's T-SQL> ) AS q GROUP BY <x bucket> ORDER BY …
//
// The wrapped text goes through the same compiler as any query, so it is checked, scoped to the district and run like one.
// Widgets point at the report's OUTPUT columns by name, so they work for Visual and SQL reports alike (a small step away from
// the brief's field ids, which exist only in Visual mode).

export type Aggregate = 'COUNT' | 'COUNT_DISTINCT' | 'SUM' | 'AVG' | 'MIN' | 'MAX';
export const AGGREGATES: Array<{ id: Aggregate; label: string }> = [
  { id: 'COUNT', label: 'Count' },
  { id: 'COUNT_DISTINCT', label: 'Count distinct' },
  { id: 'SUM', label: 'Sum' },
  { id: 'AVG', label: 'Average' },
  { id: 'MIN', label: 'Min' },
  { id: 'MAX', label: 'Max' },
];

export type DateBucket = 'day' | 'week' | 'month' | 'schoolYear';
export const DATE_BUCKETS: Array<{ id: DateBucket; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'schoolYear', label: 'School year' },
];

export type WidgetType = 'card' | 'bar' | 'line' | 'table' | 'map' | 'pivot';

export interface ValueSpec {
  /** Output column of the report; omitted for COUNT(*). */
  field?: string;
  aggregate: Aggregate;
  label: string;
}

export interface WidgetFilter {
  field: string;
  operator: 'equals' | 'notEquals' | 'greaterThan' | 'lessThan' | 'in';
  value: string | number | Array<string | number>;
}

export interface DrillSpec {
  /** rows: the rows behind a click (default). path: the next field down. target: open another report. */
  mode: 'rows' | 'path' | 'target';
  path: string[];
  target: { kind: 'report'; id: string } | null;
}

export interface WidgetFormat {
  title: string;
  numberFormat: NumberFormatId;
  showLegend: boolean;
}

export interface WidgetMapping {
  x?: { field: string; bucket?: DateBucket };
  y?: ValueSpec;
  series?: { field: string };
  /** `labelField`: the report column that names each bubble in the tooltip (Prompt 4 item 32); blank = the first District or Name column. */
  map?: { zipField: string; value: ValueSpec; labelField?: string };
  pivot?: { rows: string[]; columns: string | null; values: ValueSpec; totals: boolean };
}

export interface WidgetDef {
  id: string;
  version: number;
  type: WidgetType;
  mapping: WidgetMapping;
  filters: WidgetFilter[];
  sort: Array<{ by: 'x' | 'y'; dir: 'asc' | 'desc' }>;
  top: number | null;
  drill: DrillSpec;
  format: WidgetFormat;
}

export type NumberFormatId = 'number0' | 'number1' | 'number2' | 'currency' | 'percent';
export const NUMBER_FORMATS: Array<{ id: NumberFormatId; label: string; sample: string }> = [
  { id: 'number0', label: '1,234', sample: '#,##0' },
  { id: 'number1', label: '1,234.5', sample: '#,##0.0' },
  { id: 'number2', label: '1,234.56', sample: '#,##0.00' },
  { id: 'currency', label: '$1,234.56', sample: '$#,##0.00' },
  { id: 'percent', label: '12%', sample: '0%' },
];

export function formatNumber(v: unknown, id: NumberFormatId): string {
  if (v === null || v === undefined || v === '') return '';
  const n = Number(v);
  if (Number.isNaN(n)) return String(v);
  switch (id) {
    case 'number1': return n.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    case 'number2': return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    case 'currency': return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
    case 'percent': return `${(n * 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}%`;
    default: return n.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
}

// --- Result columns -------------------------------------------------------------------------------------
export interface ColumnInfo {
  name: string;
  /** Postgres type name from qr_run_query. */
  type: string;
}

export type ColumnKind = 'date' | 'number' | 'text' | 'boolean';

export function columnKind(c: ColumnInfo): ColumnKind {
  const t = c.type.toLowerCase();
  if (t.startsWith('timestamp') || t === 'date') return 'date';
  if (t === 'boolean') return 'boolean';
  if (/^(integer|smallint|bigint|numeric|double|real|decimal)/.test(t)) return 'number';
  return 'text';
}

/** A number column that is really an identifier or a code is a poor thing to sum. */
const looksLikeKey = (name: string) => /(^|[\s_])(id|key|code|zip|number|no)$/i.test(name.trim());

// --- SQL building ----------------------------------------------------------------------------------------
const br = (name: string) => `[${name.replace(/]/g, ']]')}]`;
const col = (name: string) => `q.${br(name)}`;
const lit = (v: string | number) => (typeof v === 'number' ? String(v) : `'${v.replace(/'/g, "''")}'`);

/** The report's SQL as a derived table: a trailing ORDER BY is dropped (T-SQL only allows it there with TOP). */
export function wrapReportSql(reportTsql: string): string {
  const text = reportTsql.trim().replace(/;\s*$/, '');
  const hasTop = /^\s*(WITH[\s\S]*?\)\s*)?SELECT\s+(DISTINCT\s+)?TOP\b/i.test(text) || /\bOFFSET\b/i.test(text);
  let depth = 0;
  let cut = -1;
  const re = /\(|\)|\bORDER\s+BY\b/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m[0] === '(') depth++;
    else if (m[0] === ')') depth--;
    else if (depth === 0) cut = m.index;
  }
  return cut >= 0 && !hasTop ? text.slice(0, cut).trim() : text;
}

export function bucketSql(field: string, bucket: DateBucket): string {
  const c = col(field);
  switch (bucket) {
    case 'day': return `CAST(${c} AS date)`;
    // Weeks start on Monday (feature-notes: "Weeks start on Monday"). With SQL Server's default DATEFIRST (Sunday = 1), Monday is 2.
    case 'week': return `DATEADD(day, -((DATEPART(weekday, CAST(${c} AS date)) + 5) % 7), CAST(${c} AS date))`;
    case 'month': return `DATEFROMPARTS(YEAR(${c}), MONTH(${c}), 1)`;
    // The school year starts in August (the sample districts' calendars all start in mid August); the number is the start year.
    case 'schoolYear': return `CASE WHEN MONTH(${c}) >= 8 THEN YEAR(${c}) ELSE YEAR(${c}) - 1 END`;
  }
}

/** "SY 2026–27" from the school-year bucket's start year. */
export const schoolYearLabel = (startYear: number | string) => {
  const y = Number(startYear);
  return `SY ${y}–${String((y + 1) % 100).padStart(2, '0')}`;
};

export function aggregateSql(v: ValueSpec): string {
  const f = v.field ? col(v.field) : null;
  switch (v.aggregate) {
    case 'COUNT': return f ? `COUNT(${f})` : 'COUNT(*)';
    case 'COUNT_DISTINCT': return `COUNT(DISTINCT ${f ?? '1'})`;
    default: return `${v.aggregate}(${f ?? '1'})`;
  }
}

function whereSql(filters: WidgetFilter[], extra: string[] = []): string {
  const parts = filters.map((f) => {
    const c = col(f.field);
    switch (f.operator) {
      case 'equals': return `${c} = ${lit(f.value as string | number)}`;
      case 'notEquals': return `${c} <> ${lit(f.value as string | number)}`;
      case 'greaterThan': return `${c} > ${lit(f.value as string | number)}`;
      case 'lessThan': return `${c} < ${lit(f.value as string | number)}`;
      case 'in': return `${c} IN (${(f.value as Array<string | number>).map(lit).join(', ')})`;
    }
  });
  const all = [...parts, ...extra];
  return all.length ? ` WHERE ${all.join(' AND ')}` : '';
}

const xExpr = (m: WidgetMapping, kind: ColumnKind | undefined): string =>
  !m.x ? '' : kind === 'date' ? bucketSql(m.x.field, m.x.bucket ?? 'day') : col(m.x.field);

export interface BuildInput {
  reportTsql: string;
  widget: WidgetDef;
  columns: ColumnInfo[];
}

const kindOf = (columns: ColumnInfo[], name: string | undefined): ColumnKind | undefined => {
  const c = columns.find((x) => x.name === name);
  return c ? columnKind(c) : undefined;
};

/** Bar, line and table widgets: x (bucketed when it is a date), optional series, one value. */
export function groupedSql({ reportTsql, widget, columns }: BuildInput): string {
  const m = widget.mapping;
  if (!m.x || !m.y) throw new Error('Choose an X axis and a value.');
  const x = xExpr(m, kindOf(columns, m.x.field));
  const series = m.series ? col(m.series.field) : null;
  const top = widget.top ? `TOP ${Math.floor(widget.top)} ` : '';
  const order = (widget.sort.length ? widget.sort : [{ by: widget.type === 'line' ? 'x' : 'y', dir: widget.type === 'line' ? 'asc' : 'desc' } as const])
    .map((s) => `${s.by === 'x' ? br('x') : br('y')} ${s.dir === 'desc' ? 'DESC' : 'ASC'}`).join(', ');
  return (
    `SELECT ${top}${x} AS ${br('x')}${series ? `, ${series} AS ${br('series')}` : ''}, ${aggregateSql(m.y)} AS ${br('y')} ` +
    `FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters)} ` +
    `GROUP BY ${x}${series ? `, ${series}` : ''} ORDER BY ${order}`
  );
}

/** How many report rows a view used (Prompt 4 item 26): the report's rows that pass the view's own filters, counted in SQL. */
export function usedRowsSql({ reportTsql, widget }: Pick<BuildInput, 'reportTsql' | 'widget'>): string {
  return `SELECT COUNT(*) AS ${br('n')} FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters)}`;
}

/** Number card: a single aggregate over the whole result. */
export function cardSql({ reportTsql, widget }: BuildInput): string {
  const y = widget.mapping.y;
  if (!y) throw new Error('Choose a value.');
  return `SELECT ${aggregateSql(y)} AS ${br('y')} FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters)}`;
}

/** The column that names a bubble: the chosen one, else the first District or Name column that isn't the ZIP. */
export function mapLabelField(widget: WidgetDef, columns: ColumnInfo[]): string | null {
  const m = widget.mapping.map;
  if (!m) return null;
  if (m.labelField) return columns.some((c) => c.name === m.labelField) ? m.labelField : null;
  return columns.find((c) => c.name !== m.zipField && columnKind(c) === 'text' && /district|name/i.test(c.name))?.name ?? null;
}

/** Map: one value per ZIP code (the coordinates come from the ZIP lookup). */
export function mapSql({ reportTsql, widget, columns }: BuildInput): string {
  const m = widget.mapping.map;
  if (!m) throw new Error('Choose the ZIP field and a value.');
  const label = mapLabelField(widget, columns);
  return `SELECT ${col(m.zipField)} AS ${br('zip')}${label ? `, MIN(${col(label)}) AS ${br('label')}` : ''}, ${aggregateSql(m.value)} AS ${br('y')} FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters)} GROUP BY ${col(m.zipField)}`;
}

export interface PivotSql {
  cells: string;
  rowTotals: string | null;
  columnTotals: string | null;
  grand: string | null;
}

/** Pivot: the cells, and (when "Show totals" is on) the row, column and grand totals, each from the data in SQL. */
export function pivotSql({ reportTsql, widget }: BuildInput): PivotSql {
  const p = widget.mapping.pivot;
  if (!p || (p.rows.length === 0 && !p.columns)) throw new Error('Choose at least one row or column field.');
  const from = `FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters)}`;
  const agg = aggregateSql(p.values);
  const rows = p.rows.map((r, i) => `${col(r)} AS ${br(`r${i + 1}`)}`);
  const rowCols = p.rows.map((r) => col(r));
  const colExpr = p.columns ? col(p.columns) : null;
  const cellsSelect = [...rows, ...(colExpr ? [`${colExpr} AS ${br('c')}`] : []), `${agg} AS ${br('v')}`].join(', ');
  const cellsGroup = [...rowCols, ...(colExpr ? [colExpr] : [])].join(', ');
  return {
    cells: `SELECT ${cellsSelect} ${from} GROUP BY ${cellsGroup}`,
    rowTotals: p.totals && colExpr && rowCols.length ? `SELECT ${[...rows, `${agg} AS ${br('v')}`].join(', ')} ${from} GROUP BY ${rowCols.join(', ')}` : null,
    columnTotals: p.totals && colExpr && rowCols.length ? `SELECT ${colExpr} AS ${br('c')}, ${agg} AS ${br('v')} ${from} GROUP BY ${colExpr}` : null,
    grand: p.totals ? `SELECT ${agg} AS ${br('v')} ${from}` : null,
  };
}

/** "Show the rows behind a click" (default drill): the report's rows for one x value (and series value). */
export function drillRowsSql({ reportTsql, widget, columns }: BuildInput, click: { x?: string | number | null; series?: string | number | null; zip?: string }, limit = 200): string {
  const m = widget.mapping;
  const where: string[] = [];
  if (m.x && click.x !== undefined) {
    const x = xExpr(m, kindOf(columns, m.x.field));
    where.push(click.x === null ? `${x} IS NULL` : `${x} = ${lit(click.x)}`);
  }
  if (m.map && click.zip !== undefined) where.push(`${col(m.map.zipField)} = ${lit(click.zip)}`);
  if (m.series && click.series !== undefined) where.push(click.series === null ? `${col(m.series.field)} IS NULL` : `${col(m.series.field)} = ${lit(click.series)}`);
  return `SELECT TOP ${limit} ${columns.map((c) => col(c.name)).join(', ')} FROM (${wrapReportSql(reportTsql)}) AS q${whereSql(widget.filters, where)}`;
}

// --- Defaults and suggestions ------------------------------------------------------------------------------
export function newWidgetId(): string {
  return `w_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

export const DEFAULT_DRILL: DrillSpec = { mode: 'rows', path: [], target: null };

export function newWidget(type: WidgetType, mapping: WidgetMapping, title = ''): WidgetDef {
  return {
    id: newWidgetId(), version: 1, type, mapping, filters: [], sort: [], top: null, drill: { ...DEFAULT_DRILL },
    format: { title, numberFormat: 'number0', showLegend: true },
  };
}

export interface Suggestion {
  type: WidgetType;
  mapping: WidgetMapping;
  why: string;
}

/**
 * Suggests a chart from the result's shape (brief, "Suggested chart by result shape"): a date and a number → line; a category
 * and a number → bar, sorted; two categories and a number → grouped bar; a single number → number card. With no number the
 * value is a count of rows. "Two numbers per row" (scatter) and "parts of a whole" (stacked) are not built; they fall back to
 * a bar.
 */
export function suggestChart(columns: ColumnInfo[], rowCount: number): Suggestion {
  const kinds = columns.map((c) => ({ c, k: columnKind(c) }));
  const dates = kinds.filter((x) => x.k === 'date').map((x) => x.c);
  const numbers = kinds.filter((x) => x.k === 'number' && !looksLikeKey(x.c.name)).map((x) => x.c);
  const cats = kinds.filter((x) => x.k === 'text' || x.k === 'boolean' || (x.k === 'number' && looksLikeKey(x.c.name))).map((x) => x.c);
  const countOfRows: ValueSpec = { aggregate: 'COUNT', label: 'Rows' };
  const sum = (c: ColumnInfo): ValueSpec => ({ field: c.name, aggregate: 'SUM', label: c.name });

  if (columns.length === 1 && rowCount === 1 && numbers.length === 1) return { type: 'card', mapping: { y: sum(numbers[0]) }, why: 'The result is a single number.' };
  if (dates.length && numbers.length) return { type: 'line', mapping: { x: { field: dates[0].name, bucket: 'day' }, y: sum(numbers[0]) }, why: 'A date and a number: a trend over time.' };
  if (dates.length) return { type: 'line', mapping: { x: { field: dates[0].name, bucket: 'day' }, y: countOfRows }, why: 'A date: the number of rows per day.' };
  if (cats.length >= 2 && numbers.length) return { type: 'bar', mapping: { x: { field: cats[0].name }, series: { field: cats[1].name }, y: sum(numbers[0]) }, why: 'Two categories and a number: a grouped bar.' };
  if (cats.length && numbers.length) return { type: 'bar', mapping: { x: { field: cats[0].name }, y: sum(numbers[0]) }, why: 'A category and a number: a bar, biggest first.' };
  if (cats.length >= 2) return { type: 'bar', mapping: { x: { field: cats[0].name }, series: { field: cats[1].name }, y: countOfRows }, why: 'Two categories: rows counted for each pair.' };
  if (cats.length) return { type: 'bar', mapping: { x: { field: cats[0].name }, y: countOfRows }, why: 'A category: the number of rows for each value.' };
  return { type: 'table', mapping: { x: { field: columns[0]?.name ?? '' }, y: countOfRows }, why: 'No clear shape; showing counts.' };
}

/** Which kinds of column fit which control. */
export const fieldsForX = (columns: ColumnInfo[]) => columns;
export const numericFields = (columns: ColumnInfo[]) => columns.filter((c) => columnKind(c) === 'number');

/** Every report output column a widget reads. */
export function widgetFields(w: WidgetDef): string[] {
  const m = w.mapping;
  const names = [m.x?.field, m.y?.field, m.series?.field, m.map?.zipField, m.map?.value.field, ...(m.pivot ? [...m.pivot.rows, m.pivot.columns, m.pivot.values.field] : []), ...w.filters.map((f) => f.field)];
  return names.filter((n): n is string => !!n);
}

export const PII_WITHHELD_MESSAGE = "This view uses PII columns you don't have access to";

/** Why a widget can't be drawn yet, or null. `withheld` = output columns left out because the viewer has no PII access ('all' = the whole report needs PII). */
export function widgetProblem(w: WidgetDef, columns: ColumnInfo[], withheld: readonly string[] | 'all' = []): string | null {
  if (withheld === 'all' || widgetFields(w).some((f) => withheld.includes(f))) return PII_WITHHELD_MESSAGE;
  const has = (n?: string) => !n || columns.some((c) => c.name === n);
  const m = w.mapping;
  if (w.type === 'card') return m.y && has(m.y.field) ? null : 'Choose a value for the card.';
  if (w.type === 'map') return m.map?.zipField && has(m.map.zipField) && has(m.map.value.field) ? null : 'Choose the ZIP field for the map.';
  if (w.type === 'pivot') return m.pivot && (m.pivot.rows.length || m.pivot.columns) && [...m.pivot.rows, m.pivot.columns ?? undefined, m.pivot.values.field].every(has) ? null : 'Choose the rows, columns and value.';
  return m.x && m.y && has(m.x.field) && has(m.y.field) && has(m.series?.field) ? null : 'Choose an X axis and a value.';
}
