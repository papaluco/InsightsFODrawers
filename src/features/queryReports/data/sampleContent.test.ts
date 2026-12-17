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
  it('has 10 reports across Data Exchange and System with the required variety', () => {
    expect(SAMPLE_REPORTS).toHaveLength(10);
    expect(new Set(SAMPLE_REPORTS.map((r) => r.module))).toEqual(new Set(['DataExchange', 'System']));
    expect(SAMPLE_REPORTS.some((r) => r.mode === 'SQL')).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.schedule)).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.health?.status === 'Broken')).toBe(true);
    expect(SAMPLE_REPORTS.some((r) => r.starredBy.length)).toBe(true);
    expect(new Set(SAMPLE_REPORTS.map((r) => r.ownerUserId)).size).toBeGreaterThanOrEqual(5);
  });

  it.each(SAMPLE_REPORTS.filter((r) => r.health?.status !== 'Broken').map((r) => [r.name, r] as const))('%s compiles', (_n, r) => {
    const result = compile(r, r.regionIds[0], {});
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
    for (const r of SAMPLE_REPORTS.filter((x) => x.health?.status !== 'Broken' && x.id !== 'qr_0007')) {
      expect(compile(r, r.regionIds[0], { audience: 'district', piiViewer: false }).ok, r.name).toBe(true);
    }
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
