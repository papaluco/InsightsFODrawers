// D1. Dashboard list (brief): name, description, owner, last refreshed and the actions Open, Edit, Clone and Delete (with a small
// confirmation). SchoolCafé's admin module shows Global dashboards only, managed by the Global dashboards role.

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useToast } from '../../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../../onboarding/components/ui/primitives';
import { cloneDashboard, deleteDashboard, listDashboards, type DashboardSummary } from '../../../service/adminService';
import { useViewer } from '../../../store/prototypeStore';
import { MODULE_LABEL } from '../../listModel';
import { ScBadge, ScTh, scTd } from '../../ui/ScGrid';
import { ScButton } from '../../ui/ScUi';
import { ErrorNote, Loading, Panel, linkBtn, useLoad, when } from '../adminUi';

export function DashboardList({ onOpen, onEdit, onNew }: { onOpen: (id: string) => void; onEdit: (id: string) => void; onNew: () => void }) {
  const viewer = useViewer();
  const { showToast } = useToast();
  const list = useLoad(() => listDashboards(viewer), [viewer.persona.id]);
  const [confirm, setConfirm] = useState<DashboardSummary | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const clone = async (d: DashboardSummary) => {
    setBusy(d.id);
    try { const c = await cloneDashboard(viewer, d.id); showToast(`Cloned as "${c.name}".`, 'success'); list.reload(); } catch (e) { showToast((e as Error).message); } finally { setBusy(null); }
  };
  const remove = async (d: DashboardSummary) => {
    setConfirm(null);
    setBusy(d.id);
    try { await deleteDashboard(viewer, d.id); showToast(`"${d.name}" was deleted.`, 'success'); list.reload(); } catch (e) { showToast((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Panel title={list.data ? `${list.data.length} Global ${list.data.length === 1 ? 'dashboard' : 'dashboards'}` : 'Global dashboards'} actions={<ScButton onClick={onNew}><Plus size={14} aria-hidden /> New dashboard</ScButton>}>
      {list.error ? <ErrorNote message={list.error} /> : list.loading && !list.data ? <Loading /> : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><ScTh>Name</ScTh><ScTh>Module</ScTh><ScTh>Owner</ScTh><ScTh className="text-right">Widgets</ScTh><ScTh>Last refreshed</ScTh><ScTh>Updated</ScTh><ScTh>Actions</ScTh></tr></thead>
            <tbody>
              {list.data!.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-600">No Global dashboards yet. Choose New dashboard to build one.</td></tr>}
              {list.data!.map((d) => (
                <tr key={d.id}>
                  <td className={`${scTd} max-w-[420px]`}><button type="button" className="text-left font-semibold text-gray-900 hover:text-primary" onClick={() => onOpen(d.id)}>{d.name}</button>{d.description && <p className="mt-0.5 text-[13px] font-normal text-gray-600">{d.description}</p>}</td>
                  <td className={scTd}>{d.module ? <ScBadge tone="info">{MODULE_LABEL[d.module as keyof typeof MODULE_LABEL] ?? d.module}</ScBadge> : <span className="text-gray-600">All modules</span>}</td>
                  <td className={scTd}>{d.ownerName ?? '—'}</td>
                  <td className={`${scTd} text-right tabular-nums`}>{d.widgetCount}</td>
                  <td className={`${scTd} whitespace-nowrap`}>{d.lastRefreshedOn ? when(d.lastRefreshedOn) : <span className="text-gray-600">Not yet</span>}</td>
                  <td className={scTd}>{d.updatedByName ?? '—'}<p className="whitespace-nowrap text-[12px] text-gray-600">{when(d.updatedOn)}</p></td>
                  <td className={scTd}>
                    <span className="flex flex-wrap gap-4">
                      <button type="button" className={linkBtn} onClick={() => onOpen(d.id)}>Open</button>
                      <button type="button" className={linkBtn} onClick={() => onEdit(d.id)}>Edit</button>
                      <button type="button" className={linkBtn} disabled={busy === d.id} onClick={() => void clone(d)}>Clone</button>
                      <button type="button" className={linkBtn} disabled={busy === d.id} onClick={() => setConfirm(d)}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirm && (
        <ConfirmDialog title={`Delete "${confirm.name}"?`} confirmLabel="Delete" destructive onConfirm={() => void remove(confirm)} onClose={() => setConfirm(null)}>
          <p>The dashboard disappears from the list. The reports and widgets behind it aren't affected.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}
