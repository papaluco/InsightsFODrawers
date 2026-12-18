// Delivery rules (brief screens 7, 8, 12): PII per recipient, threshold, inbox, run log and the full download, with the
// database, PDF renderer and encoder replaced by fakes.
import { describe, expect, it } from 'vitest';
import { piiAccessFor, viewerFor } from '../access/access';
import { SAMPLE_REPORTS } from '../data/sampleContent';
import { QR_DEMO_NOW } from '../engine/demoClock';
import { loadTestDictionary } from '../engine/testFixtures';
import type { DeliveryRecord, StoredFile } from '../service/distributionService';
import type { QueryRunResult } from '../service/queryReportsService';
import { FULL_DOWNLOAD_LIMIT, performDelivery, performFullDownload, type DeliveryDeps, type DeliveryRequest } from './deliver';
import { newDraft } from './draft';
import type { Directory } from './recipients';
import { emptyVisual } from './model';

const dict = loadTestDictionary();
const viewer = viewerFor('district-it', 101, true);
const calendar = { regionId: 101, timeZone: 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] };

const directory: Directory = {
  roles: [{ roleId: 10101, name: 'Reports Viewer' }, { roleId: 10103, name: 'District IT' }],
  users: [
    { userId: 101001, name: 'Riley Ashdown', active: true, roleIds: [10101] },
    { userId: 101003, name: 'Morgan Calloway', active: true, roleIds: [10103] },
    { userId: 101012, name: 'Lane Calloway', active: false, roleIds: [10101] },
  ],
};

const sample = (id: string) => SAMPLE_REPORTS.find((r) => r.id === id)!;
const draftOf = (id: string) => {
  const r = sample(id);
  return { ...newDraft(101), name: r.name, module: r.module, mode: r.mode, visual: r.visual ?? emptyVisual(), sqlText: r.sqlText ?? '', parameters: r.parameters };
};

function result(columns: string[], n: number): QueryRunResult {
  return { columns: columns.map((name) => ({ name, type: 'text' })), rows: Array.from({ length: n }, (_, i) => Object.fromEntries(columns.map((c) => [c, `${c} ${i + 1}`]))), rowCount: n, truncated: false, rowLimit: 10000, durationMs: 5 };
}

function fakes(results: QueryRunResult[]) {
  const calls: Array<{ sql: string; limit: number }> = [];
  const records: DeliveryRecord[] = [];
  const deps: DeliveryDeps = {
    runQuery: async (sql, limit) => {
      calls.push({ sql, limit });
      return results[Math.min(calls.length - 1, results.length - 1)];
    },
    record: async (rec) => {
      records.push(rec);
      return records.length;
    },
    renderPdf: async () => new Uint8Array([37, 80, 68, 70]),
    pdfSettings: async () => ({ regionId: 101, title: 'Cedar Valley Unified', subtitle: 'Child Nutrition Services', updatedBy: null, updatedOn: null, templateId: 't', templateHtml: '<header><h1>{{Title}}</h1></header><footer><span>Page {{Page}} of {{PageCount}}</span></footer>' }),
    encode: async (fileName, mime, bytes): Promise<StoredFile> => ({ fileName, mime, encoding: 'gzip', sizeBytes: bytes.length, contentB64: 'x' }),
  };
  return { deps, calls, records };
}

const base = (id: string, over: Partial<DeliveryRequest> = {}): DeliveryRequest => ({
  source: { reportId: id, name: sample(id).name, draft: draftOf(id), regionIds: [101] },
  dict, calendar, timeZone: 'America/Chicago', now: QR_DEMO_NOW, districtName: 'Cedar Valley Unified',
  trigger: 'Distribute Now', format: 'CSV', includeHeaders: true, customFileName: null, threshold: null,
  email: null, inbox: null, ftp: null, directory, piiAccess: piiAccessFor(viewer), ...over,
});

describe('Distribute Now, scheduled runs and Email Now', () => {
  it('runs the report, saves the file, logs the run and puts an Inbox message in the recipient\'s inbox', async () => {
    const { deps, records } = fakes([result(['Run started', 'Status'], 4)]);
    const out = await performDelivery(viewer, base('qr_0002', { inbox: { userIds: [101001], roleIds: [] } }), deps);
    expect(out.ok).toBe(true);
    expect(records).toHaveLength(1);
    const r = records[0];
    expect(r.run).toMatchObject({ status: 'Success', trigger: 'Distribute Now', rowCount: 4, containsPii: false });
    expect(r.file?.fileName).toMatch(/\.csv$/);
    expect(r.inbox).toEqual([expect.objectContaining({ userId: 101001, link: 'qr-run:{runId}' })]);
    expect(r.run.detail?.recipients?.[0]).toMatchObject({ name: 'Riley Ashdown', channel: 'Inbox', outcome: 'Sent' });
  });

  it('scheduled runs are run by System and move the schedule to its next run', async () => {
    const { deps, records } = fakes([result(['Run started'], 2)]);
    await performDelivery(viewer, base('qr_0002', { trigger: 'Scheduled', email: { userIds: [101001], roleIds: [], externalEmails: [] }, schedule: { reportId: 'qr_0002', nextRun: '2026-12-14T12:00:00Z', keepEnabled: true } }), deps);
    expect(records[0].run.system).toBe(true);
    expect(records[0].extra).toEqual({ scheduleReportId: 'qr_0002', nextRun: '2026-12-14T12:00:00Z', keepEnabled: true });
  });

  it('PII: a recipient with the role gets everything; others get the file without PII columns; the log says which', async () => {
    const full = result(['First name', 'Last name', 'Email', 'Site', 'Status'], 3);
    const plain = result(['Site', 'Status'], 3);
    const { deps, records, calls } = fakes([full, plain]);
    const out = await performDelivery(viewer, base('qr_0007', { email: { userIds: [101003, 101001], roleIds: [], externalEmails: ['outside@example.org'] } }), deps);
    expect(out).toMatchObject({ ok: true, sent: 3, blocked: 0, withoutPii: 2 });
    expect(calls).toHaveLength(2); // the full run, then the PII-free run
    const rec = records[0];
    expect(rec.run.containsPii).toBe(true);
    expect(rec.file?.plain?.fileName).toMatch(/\(without PII\)/);
    const byName = Object.fromEntries((rec.run.detail?.recipients ?? []).map((x) => [x.name, x]));
    expect(byName['Morgan Calloway'].outcome).toBe('Sent');
    expect(byName['Riley Ashdown']).toMatchObject({ outcome: 'Sent without PII columns', skippedColumns: ['First name', 'Last name', 'Email'] });
    expect(byName['outside@example.org'].outcome).toBe('Sent without PII columns'); // external addresses never get PII
  });

  it('PII: if only people without PII access are on the list, the saved file has no PII either', async () => {
    const { deps, records } = fakes([result(['First name', 'Last name', 'Email', 'Site', 'Status'], 3), result(['Site', 'Status'], 3)]);
    await performDelivery(viewer, base('qr_0007', { email: { userIds: [101001], roleIds: [], externalEmails: [] } }), deps);
    expect(records[0].run.containsPii).toBe(false);
    expect(records[0].file?.plain).toBeUndefined();
  });

  it('PII: an SQL report is blocked for recipients without PII access, and the send fails if nobody can get it', async () => {
    const sqlDraft = { ...newDraft(101), module: 'DataExchange' as const, mode: 'SQL' as const, sqlText: 'SELECT u.FirstName, u.Email FROM dbo.DE_UserImport u' };
    const { deps, records } = fakes([result(['FirstName', 'Email'], 2)]);
    const out = await performDelivery(viewer, { ...base('qr_0007', { email: { userIds: [101001], roleIds: [], externalEmails: [] } }), source: { reportId: null, name: 'Staff', draft: sqlDraft, regionIds: [101] } }, deps);
    expect(out.ok).toBe(false);
    expect(out.message).toMatch(/PII/);
    expect(records[0].run.status).toBe('Failed');
    expect(records[0].run.detail?.recipients?.[0].outcome).toBe('Blocked: PII required');
  });

  it('skips inactive users and says so', async () => {
    const { deps, records } = fakes([result(['Run started'], 1)]);
    const out = await performDelivery(viewer, base('qr_0002', { inbox: { userIds: [101001, 101012], roleIds: [] } }), deps);
    expect(out.sent).toBe(1);
    expect(records[0].run.detail?.recipients?.find((r) => r.name === 'Lane Calloway')?.outcome).toBe('Skipped: inactive user');
  });

  it('threshold: a run with fewer rows than the threshold is logged but not sent', async () => {
    const { deps, records } = fakes([result(['Run started'], 2)]);
    const out = await performDelivery(viewer, base('qr_0002', { threshold: 5, inbox: { userIds: [101001], roleIds: [] } }), deps);
    expect(out).toMatchObject({ ok: true, sent: 0 });
    expect(records[0].file).toBeUndefined();
    expect(records[0].inbox).toBeUndefined();
    expect(records[0].run.detail?.skippedReason).toMatch(/below the threshold of 5/);
  });

  it('FTP is a destination, not a person: it never receives PII columns', async () => {
    const { deps, records } = fakes([result(['First name', 'Last name', 'Email', 'Site', 'Status'], 2), result(['Site', 'Status'], 2)]);
    await performDelivery(viewer, base('qr_0007', { ftp: { host: 'sftp.example.org', port: 22, folder: '/out', type: 'SFTP', username: 'cvu' } }), deps);
    expect(records[0].run.detail?.recipients?.[0]).toMatchObject({ channel: 'SFTP', outcome: 'Sent without PII columns' });
  });

  it('PDF goes through the renderer, with the district header; other formats do not', async () => {
    const { deps, records } = fakes([result(['Run started'], 2)]);
    let pdfCalls = 0;
    deps.renderPdf = async (layout, chrome) => {
      pdfCalls += 1;
      expect(chrome.header[0].text).toBe('Cedar Valley Unified');
      expect(layout.rowCount).toBe(2);
      return new Uint8Array([37, 80, 68, 70]);
    };
    await performDelivery(viewer, base('qr_0002', { format: 'PDF', inbox: { userIds: [101001], roleIds: [] } }), deps);
    expect(pdfCalls).toBe(1);
    expect(records[0].file?.fileName).toMatch(/\.pdf$/);
  });

  it('fails with a message and a Failed run when there is nobody to send to', async () => {
    const { deps, records } = fakes([result(['Run started'], 2)]);
    const out = await performDelivery(viewer, base('qr_0002'), deps);
    expect(out.ok).toBe(false);
    expect(records[0].run.status).toBe('Failed');
  });
});

describe('Download full data (decision 77)', () => {
  it('runs with no row limit, completes the job, logs "Full download" and leaves an inbox message with the link', async () => {
    const { deps, records, calls } = fakes([result(['Run started', 'Status'], 7)]);
    const out = await performFullDownload(viewer, { source: { reportId: 'qr_0002', name: 'Weekly import runs', draft: draftOf('qr_0002'), regionIds: [101] }, dict, calendar, timeZone: 'America/Chicago', now: QR_DEMO_NOW, districtName: 'Cedar Valley Unified', format: 'EXCEL', jobId: 42 }, 101003, deps);
    expect(out.ok).toBe(true);
    expect(calls[0].limit).toBe(FULL_DOWNLOAD_LIMIT);
    expect(records[0].run).toMatchObject({ trigger: 'Full download', status: 'Success', rowCount: 7, truncated: false });
    expect(records[0].extra).toEqual({ jobId: 42, jobStatus: 'Ready' });
    expect(records[0].inbox).toEqual([expect.objectContaining({ userId: 101003, link: 'qr-run:{runId}' })]);
    expect(records[0].file?.fileName).toMatch(/\(full data\)\.xlsx$/);
  });
  it('a failed query fails the job and logs it', async () => {
    const { deps, records } = fakes([result([], 0)]);
    deps.runQuery = async () => { throw new Error('The query took too long and was stopped.'); };
    const out = await performFullDownload(viewer, { source: { reportId: 'qr_0002', name: 'W', draft: draftOf('qr_0002'), regionIds: [101] }, dict, calendar, timeZone: 'America/Chicago', now: QR_DEMO_NOW, districtName: 'C', format: 'CSV', jobId: 9 }, 101003, deps);
    expect(out.ok).toBe(false);
    expect(records[0].extra).toEqual({ jobId: 9, jobStatus: 'Failed' });
  });
});
