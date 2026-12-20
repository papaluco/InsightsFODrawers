// Live smoke test for the 2b database functions (opt-in: QR_SMOKE=1 npx vitest run src/features/queryReports/service).
// Checks that the database enforces the same rules as access/access.ts, and that deliveries, run files, history, the inbox and
// the PDF settings behave. It makes one throwaway report as a District Editor and deletes it at the end (a soft delete).

import { afterAll, describe, expect, it } from 'vitest';
import { canDistributeReport, reportRef, viewerFor } from '../access/access';
import { emptyVisual } from '../workspace/model';
import {
  deleteInboxMessage, getDistribution, getPdfSettings, getRunFile, listAudit, listInbox, listRecipients, listRuns, markInboxRead, recordDelivery, saveDistribution,
  setPdfSettings, EMPTY_DISTRIBUTION,
} from './distributionService';
import { purgeTestReport } from './adminService';
import { deleteReport, getReport, listReports, saveReport, type SavedReport } from './reportsService';

const enabled = process.env.QR_SMOKE === '1';
const editor = viewerFor('district-editor', 101, false); // Jordan Brightwater, owner of the throwaway report
const otherEditor = viewerFor('district-editor', 102, false);
const viewOnly = viewerFor('district-view', 101, false);
const it101 = viewerFor('district-it', 101, true);
const itNoPii = viewerFor('district-it', 101, false);
const support = viewerFor('customer-support', 101, true);
const mesaViewer = viewerFor('district-view', 103, false); // Harper Galloway: the smoke test's inbox message goes to a district the demos don't use

describe.skipIf(!enabled)('Supabase smoke test: distribution, runs, history, inbox, PDF settings', () => {
  let report: SavedReport;
  const cleanup: SavedReport[] = [];
  const subject = `Smoke report is ready ${Date.now()}`; // unique, so earlier runs' inbox messages don't match

  it('sets up a throwaway report owned by the District Editor', async () => {
    report = await saveReport(editor, {
      name: `Smoke distribution ${Date.now()}`, module: 'DataExchange', mode: 'Visual',
      visual: { ...emptyVisual(), baseTable: 'dbo.DE_ImportHeader', fields: [{ id: 'f1', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } }] },
      parameters: [], dependencies: { tables: [], columns: [] },
    });
    cleanup.push(report);
    expect(report.ownerUserId).toBe(101002);
  });

  it('the database and access.ts agree on who may distribute (Edit, or owner with Create)', async () => {
    for (const [name, v] of Object.entries({ editor, viewOnly, it101, support, otherEditor })) {
      const state = await getDistribution(v, report.id).catch(() => null);
      if (name === 'otherEditor') {
        expect(state, 'another district cannot see the report').toBeNull();
        continue;
      }
      expect(state?.canDistribute, name).toBe(canDistributeReport(v, reportRef(report)));
    }
    expect(canDistributeReport(editor, reportRef(report))).toBe(true);
    expect(canDistributeReport(viewOnly, reportRef(report))).toBe(false);
  });

  it('saving needs the right: View-only is refused, the owner Editor can, and it is audited', async () => {
    const dist = { ...EMPTY_DISTRIBUTION, enabled: true, inbox: { userIds: [101001], roleIds: [] } };
    const sched = { enabled: true, kind: 'Recurring' as const, startDate: '2026-12-10', endDate: null, days: ['Mon'], timeLocal: '06:00', nextRun: '2026-12-14T12:00:00Z' };
    await expect(saveDistribution(viewOnly, report.id, dist, sched)).rejects.toMatchObject({ kind: 'forbidden' });
    const saved = await saveDistribution(editor, report.id, dist, sched);
    expect(saved.distribution?.inbox?.userIds).toEqual([101001]);
    expect(saved.schedule?.days).toEqual(['Mon']);
    const history = await listAudit(viewOnly, report.id); // View History needs only View
    expect(history.map((h) => h.action)).toEqual(expect.arrayContaining(['Add', 'Edit']));
    expect(history.flatMap((h) => h.changes ?? []).map((c) => c.field)).toEqual(expect.arrayContaining(['Distribution', 'Schedule']));
    expect((await getReport(viewOnly, report.id)).distributedMethods).toEqual(['Inbox']);
    // Prompt 3b items 12, 15: the entries carry what View History needs to say it in words, and "Changed" moves.
    const changes = history.flatMap((h) => h.changes ?? []);
    expect(changes.find((c) => c.field === 'Distribution')?.detail).toMatchObject({ channels: ['Inbox'] });
    expect(changes.find((c) => c.field === 'Schedule')?.detail).toMatchObject({ kind: 'Recurring', days: ['Mon'] });
    expect((await getReport(viewOnly, report.id)).updatedOn).not.toBeNull();
  });

  it('the FTP password is never stored', async () => {
    const dist = { ...EMPTY_DISTRIBUTION, enabled: true, ftp: { host: 'sftp.example.org', port: 22, folder: '/x', type: 'SFTP' as const, username: 'u', password: 'secret' } as never };
    const saved = await saveDistribution(editor, report.id, dist, { enabled: false, kind: 'Recurring', startDate: '', endDate: null, days: [], timeLocal: '' });
    expect(JSON.stringify(saved)).not.toContain('secret');
  });

  it('turning distribution on with no way to deliver is refused', async () => {
    await expect(saveDistribution(editor, report.id, { ...EMPTY_DISTRIBUTION, enabled: true }, { enabled: false, kind: 'Recurring', startDate: '', endDate: null, days: [], timeLocal: '' })).rejects.toMatchObject({ kind: 'invalid' });
  });

  let runId: number;
  it('a delivery writes the run log, a file, a PII-free copy and the recipient\'s inbox message', async () => {
    runId = await recordDelivery(it101, {
      run: { reportId: report.id, regionIds: [101], trigger: 'Distribute Now', status: 'Success', rowCount: 3, containsPii: true, detail: { format: 'CSV', recipients: [{ name: 'Riley Ashdown', channel: 'Inbox', outcome: 'Sent without PII columns', skippedColumns: ['Email'] }] } },
      file: { fileName: 'full.csv', mime: 'text/csv', encoding: 'gzip', sizeBytes: 10, contentB64: 'AAAA', plain: { fileName: 'plain.csv', mime: 'text/csv', encoding: 'gzip', sizeBytes: 5, contentB64: 'BBBB' } },
      inbox: [{ userId: 103001, subject, body: 'Three rows.', link: 'qr-run:{runId}' }],
    });
    const runs = await listRuns(viewOnly, report.id);
    expect(runs[0]).toMatchObject({ id: runId, trigger: 'Distribute Now', containsPii: true, fileName: 'full.csv', hasPlainFile: true, runBy: 'Morgan Calloway' });
    const inbox = await listInbox(mesaViewer);
    expect(inbox.find((m) => m.subject === subject)?.link).toBe(`qr-run:${runId}`);
  });

  it('a file from a run with PII goes to PII viewers whole, and to everyone else as the PII-free copy', async () => {
    expect((await getRunFile(it101, runId)).fileName).toBe('full.csv');
    const plain = await getRunFile(itNoPii, runId);
    expect(plain.fileName).toBe('plain.csv');
  });

  it('a PII run with no PII-free copy is refused to people without PII access', async () => {
    const noCopy = await recordDelivery(it101, { run: { reportId: report.id, regionIds: [101], trigger: 'Email Now', status: 'Success', rowCount: 1, containsPii: true }, file: { fileName: 'only-full.csv', mime: 'text/csv', encoding: 'gzip', sizeBytes: 1, contentB64: 'CCCC' } });
    await expect(getRunFile(itNoPii, noCopy)).rejects.toMatchObject({ kind: 'forbidden' });
    expect((await getRunFile(it101, noCopy)).fileName).toBe('only-full.csv');
  });

  it('the file of a run of an unsaved report belongs to the person who ran it', async () => {
    const id = await recordDelivery(support, { run: { reportId: null, regionIds: [101], trigger: 'Full download', status: 'Success', rowCount: 1 }, file: { fileName: 'unsaved.csv', mime: 'text/csv', encoding: 'gzip', sizeBytes: 1, contentB64: 'DDDD' } });
    expect((await getRunFile(support, id)).fileName).toBe('unsaved.csv');
    await expect(getRunFile(it101, id)).rejects.toMatchObject({ kind: 'notFound' });
  });

  it('system runs show "System" as the person; inbox messages can be marked read', async () => {
    await recordDelivery(it101, { run: { reportId: report.id, regionIds: [101], trigger: 'Scheduled', status: 'Success', system: true, rowCount: 0 } });
    expect((await listRuns(it101, report.id))[0].runBy).toBe('System');
    const v = mesaViewer;
    const msg = (await listInbox(v)).find((m) => m.subject === subject)!; // the message this test created, never someone else's
    await markInboxRead(v, msg.id);
    expect((await listInbox(v)).find((m) => m.id === msg.id)?.read).toBe(true);
  });

  it('other districts cannot read a report\'s runs or files', async () => {
    await expect(listRuns(otherEditor, report.id)).rejects.toMatchObject({ kind: 'notFound' });
    await expect(getRunFile(otherEditor, runId)).rejects.toMatchObject({ kind: 'notFound' });
  });

  it('lists the district\'s users and roles for recipients', async () => {
    const dir = await listRecipients(editor);
    expect(dir.users.length).toBeGreaterThan(10);
    expect(dir.roles.map((r) => r.name)).toEqual(expect.arrayContaining(['District IT', 'Reports Viewer']));
    expect(dir.users.find((u) => u.userId === 101003)?.roleIds).toContain(10103);
  });

  it('PDF title and subtitle: only a district administrator (District IT) changes them', async () => {
    const before = await getPdfSettings(it101);
    await expect(setPdfSettings(editor, 'Nope', 'Nope')).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(setPdfSettings(support, 'Nope', 'Nope')).rejects.toMatchObject({ kind: 'forbidden' });
    const changed = await setPdfSettings(it101, before.title, before.subtitle); // the same values: nothing is written and no history entry is left
    expect(changed.title).toBe(before.title);
    expect(changed.templateHtml).toContain('{{Title}}');
    await expect(setPdfSettings(it101, 'x'.repeat(101), '')).rejects.toMatchObject({ kind: 'invalid' });
  });

  afterAll(async () => {
    // Prompt 3b item 13: the inbox message this test created goes too (by its own id, never by a filter on other messages).
    if (enabled) {
      const mine = (await listInbox(mesaViewer).catch(() => [])).filter((m) => m.subject === subject);
      for (const m of mine) await deleteInboxMessage(mesaViewer, m.id).catch(() => undefined);
      expect((await listInbox(mesaViewer)).some((m) => m.subject === subject)).toBe(false);
    }
    // Delete, then purge: nothing this test makes (the report, its runs and its history) is left behind.
    for (const r of cleanup) {
      await deleteReport(editor, r.id).catch(() => undefined);
      await purgeTestReport(viewerFor('platform-admin', 101, true), r.id).catch(() => undefined);
    }
    // The throwaway report must be gone from the list.
    if (enabled && cleanup[0]) expect((await listReports(editor)).some((r) => r.id === cleanup[0].id)).toBe(false);
  });
});
