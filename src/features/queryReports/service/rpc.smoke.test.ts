// Live smoke test against the Supabase project (opt-in: QR_SMOKE=1 npx vitest run src/features/queryReports/service).
// Compiles real queries with the engine, runs them through public.qr_run_query with the anon key, and checks the
// rows that come back are scoped to the districts in scope. Skipped by default so unit tests never need the network.

import { describe, expect, it } from 'vitest';
import { compileSql } from '../engine/compiler';
import { QR_DEMO_NOW } from '../engine/demoClock';
import { resolveDateParameter } from '../engine/smartParameters';
import type { QueryContext } from '../engine/types';
import { compileVisual, DISTRICT_FIELD, type VisualDefinition } from '../engine/visual';
import { loadDictionary, runQuery } from './queryReportsService';
import { supabase } from '../../../lib/supabase';

const enabled = process.env.QR_SMOKE === '1';

describe.skipIf(!enabled)('Supabase smoke test (qr_run_query, anon key)', async () => {
  const { dictionary: dict, calendars } = enabled ? await loadDictionary() : { dictionary: null as never, calendars: [] };
  const ctx = (audience: QueryContext['audience'], regionIds: number[], piiViewer = false): QueryContext => ({
    audience, regionIds, piiViewer, now: QR_DEMO_NOW,
  });

  it('loads the dictionary from qr_app (32 mirrored tables, overrides applied)', () => {
    expect([...dict.tables.values()]).toHaveLength(32);
    expect(dict.tables.get('de_importheader')!.columns.find((c) => c.name === 'CreatedOn')!.visibility).toBe('Visible');
    expect(calendars.length).toBeGreaterThanOrEqual(44);
  });

  it.each([101, 102, 103])('a district user in %i only ever sees their own runs and exceptions', async (region) => {
    const runs = compileSql('SELECT h.Id, r.Name AS District FROM DE_ImportHeader h JOIN PR_Region r ON r.RegionId = h.RegionId', dict, ctx('cybersoft', [region]));
    const result = await runQuery(runs.postgres!);
    expect(result.rowCount).toBeGreaterThan(500);
    expect(new Set(result.rows.map((r) => r.District)).size).toBe(1);

    const exceptions = compileSql('SELECT COUNT(*) AS n FROM DE_ImportException', dict, ctx('district', [region]));
    const all = compileSql('SELECT COUNT(*) AS n FROM DE_ImportException', dict, ctx('cybersoft', [101, 102, 103]));
    const mine = Number((await runQuery(exceptions.postgres!)).rows[0].n);
    const total = Number((await runQuery(all.postgres!)).rows[0].n);
    expect(mine).toBeGreaterThan(0);
    expect(mine).toBeLessThan(total);
  });

  it('a Global user picking several districts gets exactly those, with a District name column', async () => {
    const lastWeek = resolveDateParameter('LastWeek', QR_DEMO_NOW, calendars.find((c) => c.regionId === 101)!)!;
    const def: VisualDefinition = {
      baseTable: 'DE_ImportHeader',
      fields: [
        { id: 'v', label: 'Vendor', source: { table: 'DE_Config', column: 'VendorName' } },
        { id: 'd', source: { table: 'DE_ImportHeader', column: 'CreatedOn' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'd', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      summarize: { groupBy: [DISTRICT_FIELD, 'v'], measures: [{ id: 'n', label: 'Runs', fn: 'COUNT' }], having: [] },
      sort: [{ field: 'n', dir: 'desc' }],
    };
    const r = compileVisual(def, dict, { ...ctx('cybersoft', [101, 103]), parameters: { DateRange: lastWeek } });
    expect(r.ok).toBe(true);
    const result = await runQuery(r.postgres!);
    expect(result.columns.map((c) => c.name)).toEqual(['District', 'Vendor', 'Runs']);
    expect(new Set(result.rows.map((x) => x.District))).toEqual(new Set(['Cedar Valley Unified', 'Mesa Ridge School District']));
  });

  it('Flow 9: most common SIS provider across all districts', async () => {
    const allRegions = Array.from(new Set([101, 102, 103, ...Array.from({ length: 40 }, (_, i) => 201 + i)]));
    const r = compileSql(
      'SELECT p.Name AS Provider, COUNT(DISTINCT pr.RegionId) AS Districts FROM DE_APIProviderRegion pr ' +
        'JOIN DE_APIProvider p ON p.APIProviderId = pr.APIProviderId JOIN DE_SISImport s ON s.APIProviderId = p.APIProviderId ' +
        'GROUP BY p.Name ORDER BY Districts DESC',
      dict,
      ctx('cybersoft', allRegions),
    );
    expect(r.ok).toBe(true);
    const result = await runQuery(r.postgres!);
    expect(result.rows.length).toBeGreaterThanOrEqual(4);
    expect(Number(result.rows[0].Districts)).toBeGreaterThan(5);
  });

  it('flags results cut off at the row limit', async () => {
    const r = compileSql('SELECT Id FROM DE_ImportHeader', dict, ctx('cybersoft', [101, 102, 103]));
    const result = await runQuery(r.postgres!, 100);
    expect(result.rowCount).toBe(100);
    expect(result.truncated).toBe(true);
  });

  it('the database role stops slow queries (anon statement_timeout = 3 s)', async () => {
    const { error } = await supabase.rpc('qr_run_query', { p_sql: 'SELECT pg_sleep(5)::text AS slept', p_row_limit: 1 });
    expect(error?.code).toBe('57014');
  }, 15000);

  it('the database role can only read', async () => {
    const { error } = await supabase.rpc('qr_run_query', { p_sql: 'SELECT "Password" FROM qr_demo."NF_User"', p_row_limit: 1 });
    expect(error?.message).toMatch(/permission denied/);
  });
});
