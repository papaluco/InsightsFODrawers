// Live smoke test for the Prompt 4 admin functions (opt-in: QR_SMOKE=1 npx vitest run src/features/queryReports/service).
// Checks that the database, not just the UI, decides who may use each SC Admin area (qr_app.require_admin), that its answers agree
// with access/access.ts, and that the seed cases exist. It only reads, or tries writes that must be refused, so it leaves nothing behind.

import { describe, expect, it } from 'vitest';
import { canOpenAdminTab, viewerFor } from '../access/access';
import type { AdminTab, PersonaId } from '../access/personas';
import {
  cloneDashboard, deleteDashboard, getDashboard, getDictionaryOverview, getHealth, listDashboards, listWidgetViews, purgeDashboard, saveDashboard, getImpact, getPdfOverview, getRunLog, listAdminTemplates, listAdminUsers, listForValidation, listSmartParameters,
  reassignOwner, saveRules, savePdfTemplate, scanSchema, setNotifyList, setTableStatus,
} from './adminService';

const enabled = process.env.QR_SMOKE === '1';
const as = (id: PersonaId) => viewerFor(id, 101, id !== 'district-view' && id !== 'district-editor' && id !== 'module-pm');
const PERSONAS: PersonaId[] = ['district-view', 'district-editor', 'district-it', 'customer-support', 'platform-admin', 'module-pm'];

describe.skipIf(!enabled)('Supabase smoke test: SC Admin (Prompt 4)', () => {
  it('each admin area is open to exactly the personas access.ts says (district roles are refused by the database)', async () => {
    const probes: Array<[AdminTab, (v: ReturnType<typeof as>) => Promise<unknown>]> = [
      ['dictionary', (v) => getDictionaryOverview(v)],
      ['health', (v) => getHealth(v)],
      ['run-log', (v) => getRunLog(v, { limit: 5 })],
      ['templates', (v) => listAdminTemplates(v)],
      ['smart-parameters', (v) => listSmartParameters(v)],
      ['pdf-template', (v) => getPdfOverview(v)],
      ['global-dashboards', (v) => listDashboards(v)],
    ];
    for (const id of PERSONAS) {
      const v = as(id);
      for (const [tab, call] of probes) {
        const result = await call(v).then(() => 'ok', (e: Error & { kind?: string }) => e.kind ?? 'error');
        expect(result, `${id} → ${tab}`).toBe(canOpenAdminTab(v, tab) ? 'ok' : 'forbidden');
      }
    }
  }, 60_000);

  it('writes are refused for roles that only read, or that own another module', async () => {
    const support = as('customer-support');
    const pm = as('module-pm');
    const noRules = { table: 'DE_Vendor', tableChanges: { audience: 'None' }, columns: [], audit: [] };
    await expect(saveRules(support, noRules)).rejects.toMatchObject({ kind: 'forbidden' }); // Customer Support reads the dictionary
    await expect(saveRules(pm, { ...noRules, table: 'PR_Site' })).rejects.toMatchObject({ kind: 'forbidden' }); // a Data Exchange PM can't change System tables
    await expect(setTableStatus(support, ['DE_Vendor'], 'blocked')).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(setTableStatus(pm, ['PR_Site'], 'approved')).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(setNotifyList(support, 'health', [1001])).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(savePdfTemplate(support, '<header></header><footer>{{PIINotice}}</footer>')).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(reassignOwner(as('district-it'), 'qr_0014', 101003)).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(scanSchema(as('district-editor'))).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('the seed cases are there: blocked column, disabled owner, never run, review queue', async () => {
    const platform = as('platform-admin');
    const h = await getHealth(platform);
    expect(h.broken.map((b) => b.id)).toEqual(expect.arrayContaining(['qr_0008', 'qr_0014']));
    expect(h.orphans.find((o) => o.id === 'qr_0015')?.reason).toBe('Owner disabled');
    expect(h.orphans.find((o) => o.id === 'qr_0016')?.reason).toBe('Never run');
    expect(h.failedRuns.some((f) => f.reportId === 'qr_0008')).toBe(true);
    const o = await getDictionaryOverview(platform);
    expect(o.items.map((i) => `${i.kind}:${i.table}.${i.column}`)).toEqual(expect.arrayContaining(['New column:DE_ImportHeader.RetryCount', 'Dropped column:DE_Vendor.VendorCode']));
    expect(o.tables.filter((t) => t.status === 'suggested').map((t) => t.table).sort()).toEqual(['DE_Config', 'DE_Import', 'DE_SISImport', 'DE_UserImport']);
  });

  it('a module PM sees only their module in the health lists', async () => {
    const h = await getHealth(as('module-pm'));
    expect([...h.broken, ...h.needsAttention, ...h.orphans].every((r) => r.module === 'DataExchange')).toBe(true);
    expect(h.canNotify).toBe(true);
    expect((await getHealth(as('customer-support'))).canNotify).toBe(false);
  });

  it('the impact check finds the reports that use a column, and the validation input has their definitions', async () => {
    const platform = as('platform-admin');
    const used = await getImpact(platform, [{ table: 'DE_Vendor', column: 'Description' }]);
    expect(used.map((r) => r.id)).toContain('qr_0014');
    expect((await getImpact(platform, [{ table: 'DE_Vendor', column: null }])).length).toBeGreaterThanOrEqual(2);
    const all = await listForValidation(as('district-view')); // a system job: any persona may trigger it
    expect(all.find((r) => r.id === 'qr_0014')?.visual).toBeTruthy();
    expect((await listAdminUsers(platform)).some((u) => u.userId === 101037 && !u.active)).toBe(true);
  });

  it('the run log filters by outcome and shows the refusal reason', async () => {
    const support = as('customer-support');
    const failed = await getRunLog(support, { status: 'Failed', limit: 20 });
    expect(failed.rows.every((r) => r.status === 'Failed')).toBe(true);
    expect(failed.rows.some((r) => r.reportId === 'qr_0008' && r.reason?.startsWith('Skipped'))).toBe(true); // the seeded skipped send, with its reason
    const mine = await getRunLog(support, { regionId: 102, limit: 20 });
    expect(mine.rows.every((r) => r.regionIds.includes(102))).toBe(true);
  });

  it('the three seeded dashboards are there, with their widgets and the reports behind them', async () => {
    const support = as('customer-support');
    const list = await listDashboards(support);
    expect(list.map((d) => d.name)).toEqual(expect.arrayContaining(['Data Exchange overview', 'Districts and licensing', 'Global presence']));
    const dx = await getDashboard(support, 'd_0001');
    expect(dx.dashboard.widgetCount).toBe(4);
    expect(dx.widgets.map((w) => w.id).sort()).toEqual(['w_gd_errors', 'w_gd_exceptions', 'w_gd_fail_vendor', 'w_gd_runs_day']);
    expect(dx.reports.every((r) => r.scopeLevel === 'Global')).toBe(true);
    const views = await listWidgetViews(support);
    expect(views.map((v) => v.id)).toEqual(expect.arrayContaining(['w_seed_map', 'w_gd_students', 'w_gd_active', 'w_gd_modules']));
  });

  it('dashboards are saved with a version, refuse a stale save and an overfull row, and are deleted softly', async () => {
    const platform = as('platform-admin');
    const layout = { columns: 12 as const, rows: [{ cells: [{ span: 6, widgetId: 'w_gd_errors' }, { span: 6, widgetId: 'w_gd_active' }] }] };
    const base = { name: `Smoke dashboard ${Date.now()}`, description: 'made by the smoke test', module: null, filters: [], layout };
    const made = await saveDashboard(platform, base);
    const created = [made.id];
    try {
      expect(made.version).toBe(1);
      const again = await saveDashboard(platform, { ...base, id: made.id, expectedVersion: 1, description: 'changed' });
      expect(again.version).toBe(2);
      await expect(saveDashboard(platform, { ...base, id: made.id, expectedVersion: 1 })).rejects.toMatchObject({ kind: 'conflict' });
      await expect(saveDashboard(platform, { ...base, id: made.id, layout: { columns: 12, rows: [{ cells: [{ span: 8, widgetId: 'w_gd_errors' }, { span: 8, widgetId: 'w_gd_active' }] }] } })).rejects.toMatchObject({ kind: 'invalid' });
      await expect(saveDashboard(platform, { ...base, id: made.id, layout: { columns: 12, rows: [{ cells: [{ span: 12, widgetId: 'w_nope' }] }] } })).rejects.toMatchObject({ kind: 'invalid' });
      await expect(saveDashboard(platform, { ...base, name: 'Data Exchange overview' })).rejects.toMatchObject({ kind: 'conflict' }); // names are unique
      const copy = await cloneDashboard(platform, made.id);
      expect(copy.name).toBe(`Copy of ${base.name}`);
      created.push(copy.id);
    } finally {
      // Delete, then purge: nothing this test makes (the dashboards or their history) is left behind.
      for (const id of created) {
        await deleteDashboard(platform, id).catch(() => undefined);
        await purgeDashboard(platform, id).catch(() => undefined);
      }
    }
    const after = await listDashboards(platform);
    expect(created.some((id) => after.some((d) => d.id === id))).toBe(false);
    await expect(getDashboard(platform, made.id)).rejects.toMatchObject({ kind: 'notFound' });
    await expect(purgeDashboard(platform, 'd_0001')).rejects.toMatchObject({ kind: 'forbidden' }); // a seeded dashboard can't be purged
    await expect(purgeDashboard(platform, 'd_0002')).rejects.toMatchObject({ kind: 'forbidden' });
  }, 60_000);

  it('only Customer Support and Platform admin may touch dashboards (the database refuses the rest)', async () => {
    for (const id of ['district-it', 'district-editor', 'module-pm'] as PersonaId[]) {
      await expect(cloneDashboard(as(id), 'd_0001'), id).rejects.toMatchObject({ kind: 'forbidden' });
      await expect(deleteDashboard(as(id), 'd_0001'), id).rejects.toMatchObject({ kind: 'forbidden' });
    }
  });
});
