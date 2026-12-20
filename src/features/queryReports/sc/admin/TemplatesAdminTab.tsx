// A5. Templates (brief): Name, Module, Status, Version, Copies, Updated and the actions Edit (opens the workspace), Publish,
// Unpublish, Versions, Delete. Customer Support can create, edit and publish directly, with no review step. Publishing a new
// version tells the owners of copies that a newer one exists; copies are never changed automatically.

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { MODULE_LABEL } from '../listModel';
import { listAdminTemplates, listTemplateVersions, type AdminTemplate } from '../../service/adminService';
import { deleteReport, setTemplateStatus } from '../../service/reportsService';
import { canManageTemplates } from '../../access/access';
import { useViewer } from '../../store/prototypeStore';
import { QR_ROUTES } from '../../routes';
import { ScDrawer } from '../ui/ScDrawer';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ErrorNote, HealthBadge, Loading, Panel, linkBtn, useLoad, when } from './adminUi';

export function TemplatesAdminTab() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const list = useLoad(() => listAdminTemplates(viewer), [viewer.persona.id]);
  const [versions, setVersions] = useState<AdminTemplate | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminTemplate | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const canManage = canManageTemplates(viewer);
  const why = canManage ? undefined : 'Customer Support edits and publishes templates.';

  const act = async (id: string, fn: () => Promise<unknown>, done: string) => {
    setBusy(id);
    try { await fn(); showToast(done, 'success'); list.reload(); } catch (e) { showToast((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Panel title="Templates" actions={canManage ? undefined : <span className="text-[13px] text-gray-600">Read-only for your role: Customer Support edits and publishes templates.</span>}>
      {list.error ? <ErrorNote message={list.error} /> : list.loading && !list.data ? <Loading /> : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><ScTh>Name</ScTh><ScTh>Module</ScTh><ScTh>Status</ScTh><ScTh>Version</ScTh><ScTh>Copies</ScTh><ScTh>Health</ScTh><ScTh>Updated</ScTh><ScTh>Actions</ScTh></tr></thead>
            <tbody>
              {list.data!.length === 0 && <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-600">No templates yet.</td></tr>}
              {list.data!.map((t) => (
                <tr key={t.id}>
                  <td className={scTd}><span className="font-semibold">{t.name}</span></td>
                  <td className={scTd}>{MODULE_LABEL[t.module as keyof typeof MODULE_LABEL] ?? t.module}</td>
                  <td className={scTd}><ScBadge tone={t.status === 'Published' ? 'yes' : 'warn'}>{t.status}</ScBadge></td>
                  <td className={scTd}>{t.version ?? '—'}</td>
                  <td className={scTd}>{t.copies}</td>
                  <td className={scTd}><HealthBadge status={t.health} /></td>
                  <td className={scTd}>{t.updatedBy ?? '—'}<p className="text-[12px] text-gray-600">{when(t.updatedOn)}</p></td>
                  <td className={scTd}>
                    <span className="flex flex-wrap gap-4">
                      <button type="button" className={linkBtn} onClick={() => navigate(QR_ROUTES.scQueryReport(t.id))} disabled={!canManage} title={why}>Edit</button>
                      {t.status === 'Draft'
                        ? <button type="button" className={linkBtn} disabled={busy === t.id || !canManage} title={why} onClick={() => void act(t.id, () => setTemplateStatus(viewer, t.id, 'Published'), `${t.name} published as version ${(t.version ?? 0) + 1}.`)}>Publish</button>
                        : <button type="button" className={linkBtn} disabled={busy === t.id || !canManage} title={why} onClick={() => void act(t.id, () => setTemplateStatus(viewer, t.id, 'Draft'), `${t.name} unpublished.`)}>Unpublish</button>}
                      <button type="button" className={linkBtn} onClick={() => setVersions(t)}>Versions ({t.versions})</button>
                      <button type="button" className={linkBtn} onClick={() => setConfirmDelete(t)} disabled={!canManage} title={why}>Delete</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {versions && <VersionsDrawer template={versions} onClose={() => setVersions(null)} />}
      {confirmDelete && (
        <ConfirmDialog title={`Delete the template "${confirmDelete.name}"?`} confirmLabel="Delete" destructive
          onConfirm={() => { const t = confirmDelete; setConfirmDelete(null); void act(t.id, () => deleteReport(viewer, t.id), `${t.name} was deleted. Copies keep working.`); }} onClose={() => setConfirmDelete(null)}>
          <p>Existing copies aren't affected{confirmDelete.copies > 0 ? `: ${confirmDelete.copies} ${confirmDelete.copies === 1 ? 'copy was' : 'copies were'} made from it and ${confirmDelete.copies === 1 ? 'keeps' : 'keep'} working` : ''}. People just can't start new copies from it.</p>
        </ConfirmDialog>
      )}
    </Panel>
  );
}

function VersionsDrawer({ template, onClose }: { template: AdminTemplate; onClose: () => void }) {
  const viewer = useViewer();
  const q = useLoad(() => listTemplateVersions(viewer, template.id), [template.id]);
  return (
    <ScDrawer title="Versions" subtitle={template.name} onClose={onClose}>
      {q.error ? <ErrorNote message={q.error} /> : q.loading ? <Loading /> : q.data!.length === 0 ? <p className="text-gray-700">This template hasn't been published yet.</p> : (
        <ul className="divide-y divide-gray-200 rounded border border-gray-200">
          {q.data!.map((v) => (
            <li key={v.version} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span><span className="font-semibold">Version {v.version}</span><span className="block text-[13px] text-gray-600">{v.publishedBy ?? '—'} · {when(v.publishedOn)}</span></span>
              <span className="text-[13px] text-gray-700">{v.copies} {v.copies === 1 ? 'copy' : 'copies'}</span>
            </li>
          ))}
        </ul>
      )}
    </ScDrawer>
  );
}
