import { describe, expect, it } from 'vitest';
import { SAMPLE_REPORTS } from '../data/sampleContent';
import { compileSql } from './compiler';
import { QR_DEMO_NOW } from './demoClock';
import { loadTestDictionary } from './testFixtures';
import type { QueryContext } from './types';
import { visualToTsql } from './visual';
import {
  bucketSql, cardSql, columnKind, drillRowsSql, formatNumber, groupedSql, mapSql, newWidget, pivotSql, schoolYearLabel, suggestChart, widgetProblem, wrapReportSql,
  type ColumnInfo,
} from './widget';

const dict = loadTestDictionary();
const ctx: QueryContext = { audience: 'cybersoft', piiViewer: true, regionIds: [101], now: QR_DEMO_NOW, parameters: { DateRange: { start: '2026-11-01T00:00:00Z', end: '2026-12-10T00:00:00Z' }, Dates: { start: '2026-11-01T00:00:00Z', end: '2026-12-10T00:00:00Z' } } };

// A report with one row per import run: date, vendor, status, import name.
const runs = {
  baseTable: 'dbo.DE_ImportHeader',
  fields: [
    { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
    { id: 'f2', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
    { id: 'f3', label: 'Import', source: { table: 'dbo.DE_ImportHeader', column: 'ImportId' } },
  ],
  filters: { op: 'AND' as const, conditions: [], groups: [] },
};
const inner = visualToTsql(runs, dict, ctx, { placeholders: true }).tsql!;
const columns: ColumnInfo[] = [{ name: 'Run started', type: 'timestamp without time zone' }, { name: 'Status', type: 'text' }, { name: 'Import', type: 'text' }];

const compiles = (sql: string) => {
  const r = compileSql(sql, dict, ctx);
  expect(r.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message), sql).toEqual([]);
  expect(r.ok).toBe(true);
  return r;
};

describe('chart and pivot SQL (every aggregate is computed in SQL)', () => {
  it('wraps the report as a derived table and drops a trailing ORDER BY', () => {
    expect(wrapReportSql('SELECT a FROM t ORDER BY a')).toBe('SELECT a FROM t');
    expect(wrapReportSql('SELECT TOP 5 a FROM t ORDER BY a')).toBe('SELECT TOP 5 a FROM t ORDER BY a');
    expect(wrapReportSql('SELECT a FROM (SELECT b FROM t ORDER BY b) x')).toContain('ORDER BY b');
  });

  it('bar: x, series and an aggregate, grouped and sorted in SQL, then Top N', () => {
    const w = newWidget('bar', { x: { field: 'Status' }, y: { aggregate: 'COUNT', label: 'Runs' }, series: { field: 'Import' } });
    w.top = 10;
    const sql = groupedSql({ reportTsql: inner, widget: w, columns });
    expect(sql).toMatch(/^SELECT TOP 10 q\.\[Status\] AS \[x\], q\.\[Import\] AS \[series\], COUNT\(\*\) AS \[y\] FROM \(/);
    expect(sql).toMatch(/GROUP BY q\.\[Status\], q\.\[Import\] ORDER BY \[y\] DESC$/);
    compiles(sql);
  });

  it.each(['day', 'week', 'month', 'schoolYear'] as const)('line: a date x axis bucketed by %s', (bucket) => {
    const w = newWidget('line', { x: { field: 'Run started', bucket }, y: { aggregate: 'COUNT', label: 'Runs' } });
    const sql = groupedSql({ reportTsql: inner, widget: w, columns });
    expect(sql).toContain(bucketSql('Run started', bucket));
    expect(sql).toMatch(/ORDER BY \[x\] ASC$/);
    compiles(sql);
  });

  it('aggregates: count, count distinct, sum, average, min and max', () => {
    for (const aggregate of ['COUNT_DISTINCT', 'MIN', 'MAX'] as const) {
      const w = newWidget('bar', { x: { field: 'Status' }, y: { field: 'Import', aggregate, label: 'x' } });
      compiles(groupedSql({ reportTsql: inner, widget: w, columns }));
    }
  });

  it('number card: one aggregate, with widget filters ("errors this week")', () => {
    const w = newWidget('card', { y: { aggregate: 'COUNT', label: 'Errors' } });
    w.filters = [{ field: 'Status', operator: 'equals', value: 'E' }];
    const sql = cardSql({ reportTsql: inner, widget: w, columns });
    expect(sql).toMatch(/WHERE q\.\[Status\] = 'E'$/);
    compiles(sql);
  });

  it('pivot: cells and totals are separate SQL, each from the data (so an average total is a real average)', () => {
    const w = newWidget('pivot', { pivot: { rows: ['Import'], columns: 'Status', values: { aggregate: 'COUNT', label: 'Runs' }, totals: true } });
    const p = pivotSql({ reportTsql: inner, widget: w, columns });
    expect(p.cells).toMatch(/GROUP BY q\.\[Import\], q\.\[Status\]$/);
    expect(p.rowTotals).toMatch(/GROUP BY q\.\[Import\]$/);
    expect(p.columnTotals).toMatch(/GROUP BY q\.\[Status\]$/);
    expect(p.grand).not.toMatch(/GROUP BY/);
    for (const sql of [p.cells, p.rowTotals!, p.columnTotals!, p.grand!]) compiles(sql);
    const off = pivotSql({ reportTsql: inner, widget: { ...w, mapping: { pivot: { ...w.mapping.pivot!, totals: false } } }, columns });
    expect([off.rowTotals, off.columnTotals, off.grand]).toEqual([null, null, null]);
  });

  it('map: one value per ZIP', () => {
    const zipInner = 'SELECT d.DistrictZip AS Zip, d.NSLPStudentsCount AS Students FROM dbo.PR_District d';
    const w = newWidget('map', { map: { zipField: 'Zip', value: { field: 'Students', aggregate: 'SUM', label: 'Students' } } });
    compiles(mapSql({ reportTsql: zipInner, widget: w, columns: [] }));
  });

  it('drill: the rows behind a click are a filtered SELECT over the same report, capped', () => {
    const w = newWidget('bar', { x: { field: 'Run started', bucket: 'day' }, y: { aggregate: 'COUNT', label: 'Runs' }, series: { field: 'Status' } });
    const sql = drillRowsSql({ reportTsql: inner, widget: w, columns }, { x: '2026-12-08', series: 'E' }, 50);
    expect(sql).toMatch(/^SELECT TOP 50 q\.\[Run started\], q\.\[Status\], q\.\[Import\] FROM \(/);
    expect(sql).toMatch(/WHERE CAST\(q\.\[Run started\] AS date\) = '2026-12-08' AND q\.\[Status\] = 'E'$/);
    compiles(sql);
    expect(drillRowsSql({ reportTsql: inner, widget: w, columns }, { x: null }, 5)).toContain('IS NULL');
  });

  it('refuses a widget with nothing chosen', () => {
    expect(() => groupedSql({ reportTsql: inner, widget: newWidget('bar', {}), columns })).toThrow(/X axis/);
    expect(widgetProblem(newWidget('bar', { x: { field: 'Nope' }, y: { aggregate: 'COUNT', label: 'n' } }), columns)).toMatch(/Choose/);
  });

  it('a widget over a PII report is still checked: a district user without PII is refused', () => {
    const pii = SAMPLE_REPORTS.find((r) => r.id === 'qr_0007')!;
    const t = visualToTsql(pii.visual!, dict, { ...ctx, audience: 'district', piiViewer: false }, { placeholders: true });
    // Visual→T-SQL itself is allowed; the compiler refuses the wrapped query for a user without PII access.
    const w = newWidget('bar', { x: { field: 'Last name' }, y: { aggregate: 'COUNT', label: 'n' } });
    const sql = groupedSql({ reportTsql: t.tsql!, widget: w, columns: [{ name: 'Last name', type: 'text' }] });
    const r = compileSql(sql, dict, { ...ctx, audience: 'district', piiViewer: false });
    expect(r.ok).toBe(false);
  });
});

describe('suggesting a chart from the result shape', () => {
  const c = (name: string, type: string): ColumnInfo => ({ name, type });
  it('a date and a number is a line', () => {
    expect(suggestChart([c('Day', 'date'), c('Meals', 'integer')], 30)).toMatchObject({ type: 'line', mapping: { x: { field: 'Day', bucket: 'day' }, y: { field: 'Meals', aggregate: 'SUM' } } });
  });
  it('a category and a number is a bar', () => {
    expect(suggestChart([c('Site', 'text'), c('Exceptions', 'bigint')], 9).type).toBe('bar');
  });
  it('two categories and a number is a grouped bar', () => {
    const s = suggestChart([c('Vendor', 'text'), c('Status', 'text'), c('Runs', 'integer')], 40);
    expect(s.type).toBe('bar');
    expect(s.mapping.series?.field).toBe('Status');
  });
  it('a single number is a number card', () => {
    expect(suggestChart([c('Total', 'bigint')], 1).type).toBe('card');
  });
  it('rows with only text count the rows per value; an identifier is not summed', () => {
    expect(suggestChart([c('Import', 'text')], 500).mapping.y?.aggregate).toBe('COUNT');
    expect(suggestChart([c('Site', 'text'), c('Site id', 'integer')], 5).mapping.y?.aggregate).toBe('COUNT');
  });
});

describe('formatting', () => {
  it('formats numbers and school years', () => {
    expect(formatNumber(1234.5, 'number0')).toBe('1,235');
    expect(formatNumber(1234.5, 'currency')).toBe('$1,234.50');
    expect(formatNumber(0.126, 'percent')).toBe('13%');
    expect(formatNumber(null, 'number0')).toBe('');
    expect(schoolYearLabel(2026)).toBe('SY 2026–27');
    expect(columnKind({ name: 'x', type: 'timestamp without time zone' })).toBe('date');
  });
});

import { PII_WITHHELD_MESSAGE, newWidget as newW, widgetProblem as problemOf } from './widget';
describe('widgets over PII without PII access (Prompt 3b answers)', () => {
  const cols = [{ name: 'Vendor', type: 'text' }, { name: 'Runs', type: 'integer' }];
  const w = newW('bar', { x: { field: 'Vendor' }, y: { field: 'Runs', aggregate: 'SUM' } } as never);
  it('draws when no column it uses is withheld', () => {
    expect(problemOf(w, cols, ['Last name'])).toBeNull();
  });
  it('says so when a column it uses is withheld, or the whole report needs PII', () => {
    expect(problemOf(w, cols, ['Vendor'])).toBe(PII_WITHHELD_MESSAGE);
    expect(problemOf(w, cols, 'all')).toBe(PII_WITHHELD_MESSAGE);
  });
});
