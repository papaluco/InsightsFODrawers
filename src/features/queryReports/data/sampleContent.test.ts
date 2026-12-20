// Every sample report and template must compile against the real Data Dictionary (only the deliberately broken one fails).
import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW } from '../engine/demoClock';
import { compileSql } from '../engine/compiler';
import { defaultInputs, resolveParameters } from '../engine/parameters';
import { loadTestDictionary } from '../engine/testFixtures';
import type { DistrictCalendar } from '../engine/smartParameters';
import type { QueryContext } from '../engine/types';
import { compileVisual } from '../engine/visual';
import { SAMPLE_REPORTS, SAMPLE_TEMPLATES } from './sampleContent';

const dict = loadTestDictionary();
const cal = (regionId: number, timeZone: string): DistrictCalendar => ({
  regionId, timeZone, schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }],
});
const calendars: Record<number, DistrictCalendar> = { 101: cal(101, 'America/Chicago'), 102: cal(102, 'America/New_York'), 103: cal(103, 'America/Denver') };

function compile(def: { visual?: never } | { visual?: unknown; sqlText?: string; parameters: Parameters<typeof defaultInputs>[0] }, regionId: number, ctxBase: Partial<QueryContext>) {
  const d = def as { visual?: Parameters<typeof compileVisual>[0]; sqlText?: string; parameters: Parameters<typeof defaultInputs>[0] };
  const resolved = resolveParameters(d.parameters, defaultInputs(d.parameters), calendars[regionId], QR_DEMO_NOW);
  expect(resolved.missing).toEqual([]);
  const ctx: QueryContext = { audience: 'cybersoft', piiViewer: true, regionIds: [regionId], now: QR_DEMO_NOW, parameters: resolved.values, ...ctxBase };
  return d.visual ? compileVisual(d.visual, dict, ctx) : compileSql(d.sqlText!, dict, ctx);
}

describe('sample reports', () => {
  it('has 22 reports across Data Exchange and System with the required variety', () => {
    expect(SAMPLE_REPORTS).toHaveLength(22);
    expect(new Set(SAMPLE_REPORTS.map((r) => r.module))).toEqual(new Set(['DataExchange', 'System']));
    expect(SAMPLE_REPORTS.some((r) => r.mode === 'SQL')).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.schedule)).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.health?.status === 'Broken')).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.starredBy.length)).toBe(true);
    expect(new Set(SAMPLE_REPORTS.map((r) => r.ownerUserId)).size).toBeGreaterThanOrEqual(5);
  });

  it.each(SAMPLE_REPORTS.filter((r) => r.health?.status !== 'Broken').map((r) => [r.name, r] as const))('%s compiles', (_n, r) => {
    const result = compile(r, r.regionIds[0] ?? 101, {});
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('the broken report really does not compile', () => {
    const broken = SAMPLE_REPORTS.find((r) => r.health?.status === 'Broken')!;
    const result = compile(broken, 101, {});
    expect(result.ok).toBe(false);
    expect(result.diagnostics[0].message).toMatch(/VendorCode/);
  });

  it('district users can run the ones without PII; the PII report needs the PII viewer', () => {
    for (const r of SAMPLE_REPORTS.filter((x) => x.health?.status === undefined && x.id !== 'qr_0007')) {
      expect(compile(r, r.regionIds[0] ?? 101, { audience: 'district', piiViewer: false }).ok, r.name).toBe(true);
    }
    // Needs attention: a Hidden column that district users lose (Prompt 6 item 51 keeps PII out of this status).
    const hidden = SAMPLE_REPORTS.find((r) => r.id === 'qr_0022')!;
    expect(compile(hidden, 101, { audience: 'district', piiViewer: false }).ok).toBe(false);
    expect(compile(hidden, 101, { audience: 'cybersoft', piiViewer: true }).ok).toBe(true);
    const pii = SAMPLE_REPORTS.find((r) => r.id === 'qr_0007')!;
    expect(compile(pii, 101, { audience: 'district', piiViewer: false }).ok).toBe(false);
    expect(compile(pii, 101, { audience: 'district', piiViewer: true }).ok).toBe(true);
  });
});

describe('sample templates', () => {
  it('has 5 templates: 4 published, 1 draft', () => {
    expect(SAMPLE_TEMPLATES).toHaveLength(5);
    expect(SAMPLE_TEMPLATES.filter((t) => t.status === 'Published')).toHaveLength(4);
  });

  it.each(SAMPLE_TEMPLATES.map((t) => [t.name, t] as const))('%s compiles for a district user', (_n, t) => {
    const result = compile(t, 101, { audience: 'district', piiViewer: false });
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(result.ok).toBe(true);
  });
});

describe('saved views on the sample reports (Prompt 3, step 8)', async () => {
  const { visualToTsql } = await import('../engine/visual');
  const { cardSql, groupedSql, mapSql, pivotSql, widgetProblem } = await import('../engine/widget');
  const withViews = SAMPLE_REPORTS.filter((r) => r.views && r.views.some((v) => v.type === 'widget'));

  it('there are a runs-per-day bar, runs by vendor, a vendor × status pivot, an errors-this-week card and a district map', () => {
    const w = withViews.flatMap((r) => (r.views ?? []).filter((v) => v.type === 'widget').map((v) => ({ report: r, name: v.name, type: v.widget!.type })));
    expect(w.map((x) => `${x.name}:${x.type}`).sort()).toEqual(expect.arrayContaining(['District map:map', 'Errors this week:card', 'Runs by vendor:bar', 'Runs per day:bar', 'Vendor by status:pivot']));
    // Prompt 5: the Global dashboards' widgets (students by district, active districts, licensed modules, failures, exceptions) are saved views too.
    expect(w.map((x) => x.name)).toEqual(expect.arrayContaining(['Students by district', 'Active districts', 'Districts by module licensed', 'Failures by vendor', 'Fields with the most exceptions']));
    expect(withViews.find((r) => r.id === 'qr_0013')).toMatchObject({ global: true, regionIds: [] });
  });

  it.each(withViews.map((r) => [r.name, r] as const))('every widget view of %s compiles for the report it belongs to', (_n, r) => {
    const regionId = r.regionIds[0] ?? 101;
    const resolved = resolveParameters(r.parameters, defaultInputs(r.parameters), calendars[regionId], QR_DEMO_NOW);
    const ctx: QueryContext = { audience: 'cybersoft', piiViewer: true, regionIds: r.global ? [101, 102, 103] : [regionId], now: QR_DEMO_NOW, parameters: resolved.values };
    const inner = visualToTsql(r.visual!, dict, ctx, { placeholders: true });
    expect(inner.tsql, r.name).toBeTruthy();
    const columns = (r.visual!.fields.filter((f) => !f.hidden)).map((f) => ({ name: f.label!, type: f.source?.column === 'CreatedOn' ? 'timestamp without time zone' : f.source?.column === 'NSLPStudentsCount' ? 'integer' : 'text' }));
    for (const v of r.views!.filter((x) => x.type === 'widget')) {
      const w = v.widget!;
      expect(widgetProblem(w, columns), `${r.name} / ${v.name}`).toBeNull();
      const input = { reportTsql: inner.tsql!, widget: w, columns };
      const sqls = w.type === 'card' ? [cardSql(input)] : w.type === 'map' ? [mapSql(input)] : w.type === 'pivot' ? Object.values(pivotSql(input)).filter(Boolean) as string[] : [groupedSql(input)];
      for (const sql of sqls) {
        const c = compileSql(sql, dict, ctx);
        expect(c.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message), `${r.name} / ${v.name}`).toEqual([]);
        expect(c.ok).toBe(true);
      }
    }
  });
});
