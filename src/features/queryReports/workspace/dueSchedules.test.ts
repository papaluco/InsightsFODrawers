import { describe, expect, it } from 'vitest';
import { viewerFor } from '../access/access';
import { SAMPLE_REPORTS } from '../data/sampleContent';
import { QR_DEMO_NOW } from '../engine/demoClock';
import { loadTestDictionary } from '../engine/testFixtures';
import type { DeliveryDeps } from './deliver';
import { reportRegionIds, runDueSchedules } from './dueSchedules';
import type { DeliveryRecord, DueSchedule } from '../service/distributionService';
import type { SavedReport } from '../service/reportsService';

const dict = loadTestDictionary();
const viewer = viewerFor('customer-support', 101, true);

const asSaved = (id: string): SavedReport => {
  const r = SAMPLE_REPORTS.find((x) => x.id === id)!;
  return { id, name: r.name, mode: r.mode, module: r.module, regionIds: r.regionIds, scopeLevel: 'District', visual: r.visual ?? null, sqlText: r.sqlText ?? null, parameters: r.parameters, description: r.description } as unknown as SavedReport;
};

const due = (reportId: string, over: Partial<DueSchedule> = {}): DueSchedule => ({
  reportId, name: reportId, regionIds: [101], canDistribute: true,
  distribution: { enabled: true, includeHeaders: true, customFileName: null, format: 'CSV', threshold: null, email: null, inbox: { userIds: [101003], roleIds: [] }, ftp: null },
  schedule: { enabled: true, kind: 'Recurring', startDate: '2026-10-12', endDate: null, days: ['Mon'], timeLocal: '06:00', nextRun: null, updatedOn: '2026-10-05T15:20:00Z' },
  ...over,
});

function setup(list: DueSchedule[]) {
  const records: DeliveryRecord[] = [];
  const delivery: DeliveryDeps = {
    runQuery: async () => ({ columns: [{ name: 'Run started', type: 'text' }], rows: [{ 'Run started': 'x' }], rowCount: 1, truncated: false, rowLimit: 10000, durationMs: 1 }),
    record: async (rec) => (records.push(rec), records.length),
    renderPdf: async () => new Uint8Array(),
    pdfSettings: async () => ({ regionId: 101, title: '', subtitle: '', updatedBy: null, updatedOn: null, templateId: 't', templateHtml: '' }),
    encode: async (fileName, mime, bytes) => ({ fileName, mime, encoding: 'gzip', sizeBytes: bytes.length, contentB64: 'x' }),
  };
  return { records, run: () => runDueSchedules(viewer, {
    list: async () => list, getReport: async (id) => asSaved(id),
    directory: async () => ({ roles: [], users: [{ userId: 101003, name: 'Morgan Calloway', active: true, roleIds: [] }] }),
    delivery, dict, calendars: [], now: QR_DEMO_NOW,
  }) };
}

describe('Run due schedules now (stands in for the background job)', () => {
  it('delivers each due schedule as System and moves it to its next run on the district calendar', async () => {
    const { records, run } = setup([due('qr_0002')]);
    const result = await run();
    expect(result.ran).toHaveLength(1);
    expect(records[0].run).toMatchObject({ trigger: 'Scheduled', system: true, status: 'Success' });
    // Wed Dec 9 → the next Monday at 6:00 AM Central
    expect(records[0].extra).toEqual({ scheduleReportId: 'qr_0002', nextRun: '2026-12-14T12:00:00.000Z', keepEnabled: true });
  });
  it('leaves schedules that are not due yet, and ones whose distribution is off', async () => {
    const future = due('qr_0002', { schedule: { enabled: true, kind: 'Recurring', startDate: '2026-10-12', endDate: null, days: ['Mon'], timeLocal: '06:00', nextRun: '2026-12-14T12:00:00Z' } });
    const off = due('qr_0003', { distribution: { ...due('x').distribution!, enabled: false } });
    const { records, run } = setup([future, off]);
    expect((await run()).ran).toHaveLength(0);
    expect(records).toHaveLength(0);
  });
  it('a one-time schedule is switched off after it runs', async () => {
    const once = due('qr_0002', { schedule: { enabled: true, kind: 'Once', startDate: '2026-12-08', endDate: null, days: [], timeLocal: '09:00', nextRun: '2026-12-08T15:00:00Z' } });
    const { records, run } = setup([once]);
    await run();
    expect(records[0].extra).toEqual({ scheduleReportId: 'qr_0002', nextRun: null, keepEnabled: false });
  });
  it('an all-districts report runs for every district', () => {
    expect(reportRegionIds({ regionIds: [], scopeLevel: 'Global' }, 101).length).toBeGreaterThan(40);
    expect(reportRegionIds({ regionIds: [102], scopeLevel: 'District' }, 101)).toEqual([102]);
  });
});
