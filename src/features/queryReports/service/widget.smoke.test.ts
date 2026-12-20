// Live smoke test for chart and pivot SQL (opt-in: QR_SMOKE=1 npx vitest run src/features/queryReports/service).
// The generated GROUP BY SQL goes through the compiler and the database; the numbers must match what a plain count says.

import { beforeAll, describe, expect, it } from 'vitest';
import { compileSql } from '../engine/compiler';
import { QR_DEMO_NOW } from '../engine/demoClock';
import type { QueryContext } from '../engine/types';
import { visualToTsql } from '../engine/visual';
import { cardSql, groupedSql, mapSql, newWidget, pivotSql, type ColumnInfo } from '../engine/widget';
import { loadDictionary, runQuery } from './queryReportsService';

const enabled = process.env.QR_SMOKE === '1';

describe.skipIf(!enabled)('Supabase smoke test: chart and pivot SQL', async () => {
  const { dictionary: dict } = enabled ? await loadDictionary() : { dictionary: null as never };
  const ctx: QueryContext = { audience: 'cybersoft', piiViewer: true, regionIds: [101], now: QR_DEMO_NOW };
  let inner = '';
  beforeAll(() => {
    inner = visualToTsql({
    baseTable: 'dbo.DE_ImportHeader',
    fields: [
      { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
      { id: 'f2', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
    ],
    filters: { op: 'AND', conditions: [], groups: [] },
  }, dict, ctx, { placeholders: true }).tsql!;
  });
  const columns: ColumnInfo[] = [{ name: 'Run started', type: 'timestamp without time zone' }, { name: 'Status', type: 'text' }];
  const run = async (sql: string, limit = 2000) => {
    const c = compileSql(sql, dict, ctx);
    expect(c.ok, c.diagnostics.map((d) => d.message).join('; ')).toBe(true);
    return runQuery(c.postgres!, limit);
  };

  const total = async () => Number((await run(cardSql({ reportTsql: inner, widget: newWidget('card', { y: { aggregate: 'COUNT', label: 'n' } }), columns }), 1)).rows[0].y);

  it.each(['day', 'week', 'month', 'schoolYear'] as const)('a count by %s adds up to the total', async (bucket) => {
    const w = newWidget('line', { x: { field: 'Run started', bucket }, y: { aggregate: 'COUNT', label: 'n' } });
    const r = await run(groupedSql({ reportTsql: inner, widget: w, columns }));
    expect(r.rows.length).toBeGreaterThan(0);
    expect(r.rows.reduce((s, x) => s + Number(x.y), 0)).toBe(await total());
    if (bucket === 'week') for (const x of r.rows.slice(0, 5)) expect(new Date(String(x.x).slice(0, 10) + 'T12:00:00Z').getUTCDay()).toBe(1); // Mondays
    if (bucket === 'month') for (const x of r.rows.slice(0, 5)) expect(String(x.x)).toMatch(/-01$/);
  });

  it('the pivot cells add up to the grand total, and the totals come from the data', async () => {
    const w = newWidget('pivot', { pivot: { rows: ['Status'], columns: null, values: { aggregate: 'COUNT', label: 'n' }, totals: true } });
    const p = pivotSql({ reportTsql: inner, widget: w, columns });
    const cells = await run(p.cells);
    expect(cells.rows.reduce((s, x) => s + Number(x.v), 0)).toBe(Number((await run(p.grand!, 1)).rows[0].v));
  });

  it('a district map: one value per ZIP, from PR_District for all districts', async () => {
    const all = Array.from(new Set([101, 102, 103, ...Array.from({ length: 40 }, (_, i) => 201 + i)]));
    const zipInner = 'SELECT d.DistrictZip AS Zip, d.NSLPStudentsCount AS Students FROM dbo.PR_District d';
    const w = newWidget('map', { map: { zipField: 'Zip', value: { field: 'Students', aggregate: 'SUM', label: 'Students' } } });
    const c = compileSql(mapSql({ reportTsql: zipInner, widget: w, columns: [] }), dict, { ...ctx, regionIds: all });
    expect(c.ok, c.diagnostics.map((d) => d.message).join('; ')).toBe(true);
    const r = await runQuery(c.postgres!, 500);
    expect(r.rows.length).toBeGreaterThan(30);
  });
});
