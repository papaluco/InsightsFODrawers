// Running a chart or pivot view and shaping what comes back for drawing. Every number here was computed by the database
// (engine/widget.ts builds the GROUP BY SQL); this file only runs it through the same compiler and arranges rows into a chart's
// points or a pivot's grid. Pure TypeScript apart from the calls passed in.

import { compileSql } from '../engine/compiler';
import type { Dictionary } from '../engine/dictionary';
import type { ExportTable } from '../engine/files';
import type { QueryContext } from '../engine/types';
import {
  cardSql, groupedSql, mapSql, pivotSql, columnKind, formatNumber, type NumberFormatId, type BuildInput, type ColumnInfo, type WidgetDef,
} from '../engine/widget';
import { runQuery, type QueryRunResult } from '../service/queryReportsService';
import { getZipLocations, type ZipLocation } from '../service/reportsService';

/** Bars and lines stop here; past it the chart asks for a Top N (the brief's nudge to summarize). */
export const CHART_ROW_CAP = 2000;

export class WidgetRunError extends Error {}

export interface RunDeps {
  runQuery: (postgres: string, rowLimit: number) => Promise<QueryRunResult>;
  zips: (zips: string[]) => Promise<ZipLocation[]>;
}
export const liveDeps: RunDeps = { runQuery: (sql, limit) => runQuery(sql, limit), zips: getZipLocations };

/** Compiles (checked, scoped, PII-aware) and runs widget SQL. */
export async function runWidgetSql(sql: string, dict: Dictionary, ctx: QueryContext, deps: RunDeps, limit = CHART_ROW_CAP): Promise<QueryRunResult> {
  const c = compileSql(sql, dict, ctx);
  if (!c.ok || !c.postgres) throw new WidgetRunError(c.diagnostics.find((d) => d.severity === 'error')?.message ?? "This view can't be drawn.");
  return deps.runQuery(c.postgres, limit);
}

// --- Bar, line, table -----------------------------------------------------------------------------------
export interface GroupedPoint {
  x: string | number | null;
  series: string | null;
  y: number;
}
export interface GroupedData {
  points: GroupedPoint[];
  /** Series names in first-seen order (empty without a series). */
  series: string[];
  /** x values in order. */
  xs: Array<string | number | null>;
  truncated: boolean;
  sql: string;
}

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export function shapeGrouped(r: QueryRunResult, sql: string): GroupedData {
  const hasSeries = r.columns.some((c) => c.name === 'series');
  const points: GroupedPoint[] = r.rows.map((row) => ({ x: (row.x as string | number | null) ?? null, series: hasSeries ? String(row.series ?? '(blank)') : null, y: num(row.y) }));
  const xs: Array<string | number | null> = [];
  for (const p of points) if (!xs.some((x) => x === p.x)) xs.push(p.x);
  const series: string[] = [];
  for (const p of points) if (p.series !== null && !series.includes(p.series)) series.push(p.series);
  return { points, series, xs, truncated: r.truncated, sql };
}

/** One object per x with a key per series, as a chart library wants it. */
export function wideRows(d: GroupedData): Array<Record<string, string | number | null>> {
  return d.xs.map((x) => {
    const row: Record<string, string | number | null> = { x };
    if (d.series.length) for (const s of d.series) row[s] = d.points.find((p) => p.x === x && p.series === s)?.y ?? 0;
    else row.y = d.points.find((p) => p.x === x)?.y ?? 0;
    return row;
  });
}

export async function loadGrouped(i: BuildInput & { dict: Dictionary; ctx: QueryContext }, deps: RunDeps): Promise<GroupedData> {
  const sql = groupedSql(i);
  return shapeGrouped(await runWidgetSql(sql, i.dict, i.ctx, deps, CHART_ROW_CAP), sql);
}

// --- Number card -----------------------------------------------------------------------------------------
export async function loadCard(i: BuildInput & { dict: Dictionary; ctx: QueryContext }, deps: RunDeps): Promise<{ value: number | null; sql: string }> {
  const sql = cardSql(i);
  const r = await runWidgetSql(sql, i.dict, i.ctx, deps, 1);
  return { value: r.rows[0]?.y === null || r.rows[0]?.y === undefined ? null : Number(r.rows[0].y), sql };
}

// --- Map -------------------------------------------------------------------------------------------------
export interface MapPoint {
  zip: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
  value: number;
  /** The district (or other name) the bubble stands for. */
  label?: string;
}
export async function loadMap(i: BuildInput & { dict: Dictionary; ctx: QueryContext }, deps: RunDeps): Promise<{ points: MapPoint[]; missing: number; sql: string }> {
  const sql = mapSql(i);
  const r = await runWidgetSql(sql, i.dict, i.ctx, deps, CHART_ROW_CAP);
  const rows = r.rows.filter((x) => x.zip !== null && x.zip !== undefined).map((x) => ({ zip: String(x.zip).slice(0, 5), value: num(x.y), label: x.label == null ? undefined : String(x.label) }));
  const locations = new Map((await deps.zips([...new Set(rows.map((x) => x.zip))])).map((z) => [z.zip, z]));
  const points: MapPoint[] = [];
  let missing = 0;
  for (const x of rows) {
    const z = locations.get(x.zip);
    if (z) points.push({ zip: x.zip, city: z.city, state: z.state, lat: Number(z.lat), lon: Number(z.lon), value: x.value, label: x.label });
    else missing += 1;
  }
  return { points, missing, sql };
}

// --- Pivot -----------------------------------------------------------------------------------------------
export interface PivotData {
  rowFields: string[];
  columnField: string | null;
  /** Each row's key (one value per row field), in order. */
  rowKeys: string[][];
  columnKeys: string[];
  cells: Map<string, number>;
  rowTotals: Map<string, number> | null;
  columnTotals: Map<string, number> | null;
  grand: number | null;
  sql: string[];
}

export const pivotCellKey = (row: string[], column: string | null) => `${row.join('\u0001')}\u0002${column ?? ''}`;
export const pivotRowKey = (row: string[]) => row.join('\u0001');

const text = (v: unknown) => (v === null || v === undefined || v === '' ? '(blank)' : String(v));
const cmp = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

export function assemblePivot(
  def: NonNullable<WidgetDef['mapping']['pivot']>,
  results: { cells: QueryRunResult; rowTotals?: QueryRunResult | null; columnTotals?: QueryRunResult | null; grand?: QueryRunResult | null },
  sql: string[] = [],
): PivotData {
  const rowOf = (row: Record<string, unknown>) => def.rows.map((_, i) => text(row[`r${i + 1}`]));
  const rowKeyMap = new Map<string, string[]>();
  const colSet = new Set<string>();
  const cells = new Map<string, number>();
  for (const row of results.cells.rows) {
    const rk = rowOf(row);
    rowKeyMap.set(pivotRowKey(rk), rk);
    const c = def.columns ? text(row.c) : null;
    if (c !== null) colSet.add(c);
    cells.set(pivotCellKey(rk, c), num(row.v));
  }
  const rowKeys = [...rowKeyMap.values()].sort((a, b) => { for (let i = 0; i < a.length; i++) { const d = cmp(a[i], b[i]); if (d) return d; } return 0; });
  const columnKeys = [...colSet].sort(cmp);
  const rowTotals = results.rowTotals ? new Map(results.rowTotals.rows.map((r) => [pivotRowKey(rowOf(r)), num(r.v)])) : null;
  const columnTotals = results.columnTotals ? new Map(results.columnTotals.rows.map((r) => [text(r.c), num(r.v)])) : null;
  const grand = results.grand ? num(results.grand.rows[0]?.v) : null;
  return { rowFields: def.rows, columnField: def.columns, rowKeys, columnKeys, cells, rowTotals, columnTotals, grand, sql };
}

export async function loadPivot(i: BuildInput & { dict: Dictionary; ctx: QueryContext }, deps: RunDeps): Promise<PivotData> {
  const def = i.widget.mapping.pivot;
  if (!def) throw new WidgetRunError('Choose the rows, columns and value.');
  const p = pivotSql(i);
  const run = (s: string | null) => (s ? runWidgetSql(s, i.dict, i.ctx, deps, CHART_ROW_CAP * 5) : Promise.resolve(null));
  const [cells, rowTotals, columnTotals, grand] = await Promise.all([run(p.cells), run(p.rowTotals), run(p.columnTotals), run(p.grand)]);
  return assemblePivot(def, { cells: cells!, rowTotals, columnTotals, grand }, [p.cells, p.rowTotals, p.columnTotals, p.grand].filter(Boolean) as string[]);
}

/** Columns a report can offer a widget (the result's columns), with their kinds. */
export const describeColumns = (columns: ColumnInfo[]) => columns.map((c) => ({ ...c, kind: columnKind(c) }));

// --- Pivot as Excel (Prompt 4 item 33) ----------------------------------------------------------------------
/** The pivot as a table, as shown: row fields, one column per column value (or the value), and Total when the grid has totals. Numbers stay numbers. */
export function pivotToExportTable(data: PivotData, format: NumberFormatId, valueLabel: string): ExportTable {
  const cols: Array<string | null> = data.columnField ? data.columnKeys : [null];
  const showRowTotals = !!data.rowTotals && !!data.columnField;
  const columns = [
    ...data.rowFields.map((name) => ({ name, kind: 'text' as const, pii: false })),
    ...cols.map((c) => ({ name: c ?? valueLabel, kind: 'number' as const, pii: false })),
    ...(showRowTotals ? [{ name: 'Total', kind: 'number' as const, pii: false }] : []),
  ];
  const line = (keys: string[], cell: (c: string | null) => number | undefined, rowTotal: number | undefined): unknown[] => [
    ...data.rowFields.map((_, i) => keys[i] ?? ''), ...cols.map((c) => cell(c) ?? null), ...(showRowTotals ? [rowTotal ?? null] : []),
  ];
  const raw: unknown[][] = data.rowKeys.map((rk) => line(rk, (c) => data.cells.get(pivotCellKey(rk, c)), data.rowTotals?.get(pivotRowKey(rk))));
  if (data.grand !== null) {
    raw.push(line(['Total'], (c) => (data.columnField ? data.columnTotals?.get(c ?? '') : data.grand ?? undefined), data.grand ?? undefined));
  }
  return { columns, raw, text: raw.map((r) => r.map((v, i) => (typeof v === 'number' && columns[i].kind === 'number' ? formatNumber(v, format) : v == null ? '' : String(v)))) };
}
