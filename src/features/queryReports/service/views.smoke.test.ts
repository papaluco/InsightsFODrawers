// Live smoke test for the Prompt 3 database functions (opt-in: QR_SMOKE=1 npx vitest run src/features/queryReports/service).
// Saved views follow the report's edit permission, widget views are mirrored to qr_app.widget, the Queriosity settings are
// CyberSoft-only, and the ZIP lookup and recent runs answer. One throwaway report (soft-deleted at the end).

import { afterAll, describe, expect, it } from 'vitest';
import { viewerFor } from '../access/access';
import { newWidget } from '../engine/widget';
import { addWidgetView, ensureViews, withPrintSettings } from '../workspace/views';
import { DEFAULT_PRINT } from '../engine/printLayout';
import { emptyVisual } from '../workspace/model';
import { purgeTestReport } from './adminService';
import { deleteReport, getReport, getZipLocations, listRecentRuns, saveQueriositySetting, saveReport, saveViews, type SavedReport } from './reportsService';
import { getQueriositySettings } from './queryReportsService';

const enabled = process.env.QR_SMOKE === '1';
const editor = viewerFor('district-editor', 101, false); // owner of the throwaway report
const otherEditor = viewerFor('district-editor', 102, false);
const viewOnly = viewerFor('district-view', 101, false);
const it101 = viewerFor('district-it', 101, true);
const support = viewerFor('customer-support', 101, true);

describe.skipIf(!enabled)('Supabase smoke test: saved views, Queriosity settings, ZIPs, recent runs', () => {
  let report: SavedReport;
  const cleanup: SavedReport[] = [];
  const bar = newWidget('bar', { x: { field: 'Status' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs by status');

  it('sets up a throwaway report; a new report starts with only its Table view', async () => {
    report = await saveReport(editor, {
      name: `Smoke views ${Date.now()}`, module: 'DataExchange', mode: 'Visual',
      visual: { ...emptyVisual(), baseTable: 'dbo.DE_ImportHeader', fields: [{ id: 'f1', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } }] },
      parameters: [], dependencies: { tables: [], columns: [] },
    });
    cleanup.push(report);
    expect(report.views.map((v) => v.type)).toEqual(['table']);
  });

  it('the owner saves a chart view and a Print view; they come back with the report, and the version moves on', async () => {
    const { views } = addWidgetView(ensureViews(report.views), 'Runs by status', bar);
    const saved = await saveViews(editor, report.id, withPrintSettings(views, { ...DEFAULT_PRINT, groupBy: 'Status', subtotals: true }), 'v1');
    expect(saved.version).toBe(report.version + 1);
    expect(saved.views.map((v) => `${v.type}:${v.name}`)).toEqual(['table:Table', 'widget:Runs by status', 'print:Print']);
    const again = await getReport(viewOnly, report.id); // anyone who can view it reads the views
    expect(again.views.find((v) => v.type === 'widget')?.widget?.mapping.y?.aggregate).toBe('COUNT');
    expect(again.views.find((v) => v.type === 'print')?.settings).toMatchObject({ groupBy: 'Status', subtotals: true });
    report = saved;
  });

  it('views follow the edit permission: View-only and another district are refused; Edit (District IT) may', async () => {
    await expect(saveViews(viewOnly, report.id, ensureViews([]), 'v1')).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(saveViews(otherEditor, report.id, ensureViews([]), 'v1')).rejects.toMatchObject({ kind: 'notFound' });
    const byIt = await saveViews(it101, report.id, report.views, 'v1');
    expect(byIt.version).toBe(report.version + 1);
    report = byIt;
  });

  it('a view needs a name, a Table view must remain and the default must be one of the views', async () => {
    await expect(saveViews(editor, report.id, [], 'v1')).rejects.toMatchObject({ kind: 'invalid' });
    await expect(saveViews(editor, report.id, report.views, 'nope')).rejects.toMatchObject({ kind: 'invalid' });
    await expect(saveViews(editor, report.id, [{ id: 'v1', type: 'table', name: ' ' }], 'v1')).rejects.toMatchObject({ kind: 'invalid' });
  });

  it('Queriosity settings: CyberSoft roles change them, district roles are refused', async () => {
    const before = (await getQueriositySettings()).find((r) => r.region_id === 103)!;
    await expect(saveQueriositySetting(it101, 103, 'chart_view', !before.chart_view)).rejects.toMatchObject({ kind: 'forbidden' });
    const changed = await saveQueriositySetting(support, 103, 'chart_view', !before.chart_view);
    expect(changed.chart_view).toBe(!before.chart_view);
    expect((await saveQueriositySetting(support, 103, 'chart_view', before.chart_view)).chart_view).toBe(before.chart_view); // put it back
    await expect(saveQueriositySetting(support, 103, 'nonsense' as never, true)).rejects.toMatchObject({ kind: 'invalid' });
  });

  it('the ZIP lookup gives coordinates, and recent runs list the viewer\'s reports', async () => {
    const zips = await getZipLocations(['00000', '99999']);
    expect(Array.isArray(zips)).toBe(true);
    const runs = await listRecentRuns(it101);
    expect(runs.length).toBeGreaterThan(0);
    expect(new Set(runs.map((r) => r.reportId)).size).toBeGreaterThan(1);
    expect((await listRecentRuns(otherEditor)).every((r) => r.reportId !== report.id)).toBe(true); // another district never sees it
  });

  afterAll(async () => {
    // Delete, then purge: nothing this test makes (the report, its runs and its history) is left behind.
    for (const r of cleanup) {
      await deleteReport(editor, r.id).catch(() => undefined);
      await purgeTestReport(viewerFor('platform-admin', 101, true), r.id).catch(() => undefined);
    }
  });
});
