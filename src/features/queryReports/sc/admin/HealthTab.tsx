// A4. Health dashboard (brief): summary cards across the top, each opening its list below. Last scan and Scan now, Validate now (the
// nightly validation, run by hand in the prototype), and the Notify list for this area. Orphaned reports can be reassigned, turned
// off or deleted. Module PMs see their module's items only (enforced in the database).

import { useState } from 'react';
import { AlertTriangle, Ban, Bell, CheckCircle2, FileQuestion, Loader2, ScanSearch, ShieldCheck, Table2, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { demoNow } from '../../engine/demoClock';
import { listForValidation, getHealth, listAdminUsers, notifyOwner, reassignOwner, saveHealth, scanSchema, setNotifyList, setReportOff, type HealthItem, type OrphanItem } from '../../service/adminService';
import { deleteReport } from '../../service/reportsService';
import { useViewer } from '../../store/prototypeStore';
import { QR_ROUTES } from '../../routes';
import { loadDictionaryOnce, invalidateDictionary } from '../../workspace/hooks';
import { runValidation, summaryText } from '../../workspace/validation';
import type { ValidationInput } from '../../engine/health';
import { friendlyRef } from '../../workspace/adminModel';
import { ScChipPicker } from '../ui/ScChipPicker';
import { ScSelect } from '../ui/ScForm';
import { ScDrawer } from '../ui/ScDrawer';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ScButton } from '../ui/ScUi';
import { ErrorNote, Loading, Panel, linkBtn, useLoad, when } from './adminUi';

/** "2 broken · 1 needs attention · 18 healthy" (Prompt 5 item 36): problems first. */
export const bannerText = (c: { broken: number; needsAttention: number; healthy: number }): string =>
  [c.broken ? `${c.broken} broken` : null, c.needsAttention ? `${c.needsAttention} ${c.needsAttention === 1 ? 'needs' : 'need'} attention` : null, `${c.healthy} healthy`].filter(Boolean).join(' · ');

type CardId = 'pendingReview' | 'schemaChanges' | 'broken' | 'needsAttention' | 'failedRuns' | 'orphaned';

const CARDS: Array<{ id: CardId; label: string; icon: typeof Table2; tone: string }> = [
  { id: 'pendingReview', label: 'Pending review', icon: Table2, tone: 'text-amber-700' },
  { id: 'schemaChanges', label: 'Schema changes', icon: ScanSearch, tone: 'text-sky-700' },
  { id: 'broken', label: 'Broken reports', icon: XCircle, tone: 'text-red-700' },
  { id: 'needsAttention', label: 'Needs attention', icon: AlertTriangle, tone: 'text-amber-700' },
  { id: 'failedRuns', label: 'Failed runs', icon: Ban, tone: 'text-red-700' },
  { id: 'orphaned', label: 'Orphaned reports', icon: FileQuestion, tone: 'text-gray-700' },
];

export function HealthTab() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [open, setOpen] = useState<CardId>('broken');
  const [busy, setBusy] = useState<string | null>(null);
  const [reassign, setReassign] = useState<OrphanItem | null>(null);
  const [notifyEdit, setNotifyEdit] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<OrphanItem | null>(null);

  const health = useLoad(() => getHealth(viewer), [viewer.persona.id]);
  const users = useLoad(() => listAdminUsers(viewer), [viewer.persona.id]);
  const dict = useLoad(() => loadDictionaryOnce().then((d) => ({ dictionary: d.dictionary })), []);
  const h = health.data;

  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    try { showToast(await fn(), 'success'); health.reload(); } catch (e) { showToast((e as Error).message); } finally { setBusy(null); }
  };
  const validate = () => run('validate', async () => {
    const { dictionary, calendars } = await loadDictionaryOnce();
    const s = await runValidation({ list: () => listForValidation(viewer) as Promise<ValidationInput[]>, save: (r) => saveHealth(viewer, r) }, dictionary, calendars, demoNow());
    return summaryText(s);
  });
  const scan = () => run('scan', async () => {
    const r = await scanSchema(viewer);
    invalidateDictionary();
    return r.newColumns + r.droppedColumns === 0 ? 'The scan found nothing new.' : `The scan found ${r.newColumns} new and ${r.droppedColumns} dropped columns.`;
  });
  const notify = (item: { id: string; name: string }, owner: string | null) => run(`n:${item.id}`, async () => {
    await notifyOwner(viewer, item.id, '');
    return `Notified ${owner ?? 'the owner'}.`;
  });

  const userName = (id: number) => users.data?.find((u) => u.userId === id)?.name ?? `User ${id}`;
  const tz = 'America/Chicago';

  const reportRow = (r: HealthItem) => (
    <tr key={r.id}>
      <td className={scTd}><span className="font-semibold">{r.name}</span> {r.kind === 'Template' && <ScBadge tone="info">Template</ScBadge>} {r.pii && <ScBadge tone="warn">PII</ScBadge>} {r.turnedOff && <ScBadge tone="no">Off</ScBadge>}</td>
      <td className={scTd}>{r.ownerName ?? '—'}</td>
      <td className={scTd}><ul className="list-disc pl-4 text-[13px]">{r.issues.map((i, k) => <li key={k}>{i}</li>)}</ul><p className="mt-1 text-[12px] text-gray-600">Found {when(r.checkedOn, tz)}</p></td>
      <td className={scTd}><span className="flex gap-4"><button type="button" className={linkBtn} onClick={() => navigate(QR_ROUTES.scQueryReport(r.id))}>Open report</button><button type="button" className={linkBtn} disabled={busy === `n:${r.id}`} onClick={() => void notify(r, r.ownerName)}>Notify owner</button></span></td>
    </tr>
  );

  const list = () => {
    if (!h) return null;
    switch (open) {
      case 'pendingReview':
        return <Grid cols={['Table', 'Status', 'Actions']} empty={h.pendingReview.length === 0} emptyText="Nothing is waiting for review.">
          {h.pendingReview.map((p) => <tr key={p.table}><td className={scTd}>{p.table}</td><td className={scTd}><ScBadge tone={p.status === 'changed' ? 'info' : 'warn'}>{p.status === 'changed' ? 'Changed' : 'Suggested'}</ScBadge></td><td className={scTd}><button type="button" className={linkBtn} onClick={() => navigate(`${QR_ROUTES.scAdmin}/dictionary?table=${p.table}`)}>Open</button></td></tr>)}
        </Grid>;
      case 'schemaChanges':
        return <Grid cols={['What changed', 'Found', 'Reports affected', 'Actions']} empty={h.schemaChanges.length === 0} emptyText="The last scan found no changes.">
          {h.schemaChanges.map((i) => <tr key={i.id}><td className={scTd}><span className="font-semibold">{i.kind}</span>: {dict.data ? friendlyRef(dict.data.dictionary, `${i.table}${i.column ? `.${i.column}` : ''}`) : i.table}<p className="text-[13px] text-gray-600">{i.detail}</p></td><td className={scTd}>{when(i.foundOn, tz)}</td><td className={scTd}>{i.affected.length ? i.affected.map((a) => a.name).join(', ') : 'None'}</td><td className={scTd}><button type="button" className={linkBtn} onClick={() => navigate(`${QR_ROUTES.scAdmin}/dictionary?table=${i.table}`)}>Open in the Data Dictionary</button></td></tr>)}
        </Grid>;
      case 'broken':
        return <Grid cols={['Report', 'Owner', 'Why', 'Actions']} empty={h.broken.length === 0} emptyText="No report is broken.">{h.broken.map(reportRow)}</Grid>;
      case 'needsAttention':
        return <Grid cols={['Report', 'Owner', 'Why', 'Actions']} empty={h.needsAttention.length === 0} emptyText="No report needs attention.">{h.needsAttention.map(reportRow)}</Grid>;
      case 'failedRuns':
        return <Grid cols={['Report', 'Owner', 'When', 'Why', 'Actions']} empty={h.failedRuns.length === 0} emptyText="No scheduled run failed in the last 7 days.">
          {h.failedRuns.map((f) => <tr key={f.runId}><td className={scTd}><span className="font-semibold">{f.reportName}</span></td><td className={scTd}>{f.ownerName ?? '—'}</td><td className={scTd}>{when(f.startedOn, tz)}</td><td className={scTd}>{f.error ?? f.status}</td>
            <td className={scTd}><span className="flex gap-4"><button type="button" className={linkBtn} onClick={() => navigate(QR_ROUTES.scQueryReport(f.reportId))}>Open report</button><button type="button" className={linkBtn} onClick={() => void notify({ id: f.reportId, name: f.reportName }, f.ownerName)}>Notify owner</button></span></td></tr>)}
        </Grid>;
      case 'orphaned':
        return <Grid cols={['Report', 'Owner', 'Why', 'Actions']} empty={h.orphans.length === 0} emptyText="No orphaned reports.">
          {h.orphans.map((o) => <tr key={o.id}><td className={scTd}><span className="font-semibold">{o.name}</span> {o.turnedOff && <ScBadge tone="no">Off</ScBadge>}</td><td className={scTd}>{o.ownerName ?? '—'}</td><td className={scTd}><ScBadge tone={o.reason === 'Never run' ? 'info' : 'warn'}>{o.reason}</ScBadge></td>
            <td className={scTd}><span className="flex flex-wrap gap-4">
              <button type="button" className={linkBtn} onClick={() => setReassign(o)}>Reassign owner</button>
              <button type="button" className={linkBtn} disabled={busy === `o:${o.id}`} onClick={() => void run(`o:${o.id}`, async () => { await setReportOff(viewer, o.id, !o.turnedOff); return o.turnedOff ? `${o.name} is on again.` : `${o.name} is turned off: its schedule and distribution stopped.`; })}>{o.turnedOff ? 'Turn on' : 'Turn off'}</button>
              <button type="button" className={linkBtn} onClick={() => setConfirmDelete(o)}>Delete</button></span></td></tr>)}
        </Grid>;
    }
  };

  return (
    <div className="space-y-4">
      {health.error ? <ErrorNote message={health.error} /> : health.loading && !h ? <Loading /> : h && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-gray-200 bg-white px-4 py-3">
            <p className="flex flex-wrap items-center gap-2 text-[14px] text-gray-800" data-testid="health-banner">
              {h.counts.broken + h.counts.needsAttention === 0
                ? <CheckCircle2 size={18} className="text-emerald-600" aria-label="Nothing needs attention" />
                : h.counts.broken > 0 ? <XCircle size={18} className="text-red-600" aria-label="Something is broken" /> : <AlertTriangle size={18} className="text-amber-600" aria-label="Something needs attention" />}
              <span className="font-semibold">{bannerText(h.counts)}</span>
              <span className="text-gray-600">· Last scan {when(h.lastScan, tz)}</span>
            </p>
            <div className="flex gap-2">
              <ScButton variant="outline" onClick={() => void scan()} disabled={busy !== null}>{busy === 'scan' ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <ScanSearch size={14} aria-hidden />} Scan now</ScButton>
              <ScButton onClick={() => void validate()} disabled={busy !== null}>{busy === 'validate' ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <ShieldCheck size={14} aria-hidden />} Validate now</ScButton>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6" role="group" aria-label="Health summary">
            {CARDS.map((c) => {
              const Icon = c.icon;
              const n = h.counts[c.id];
              return (
                <button key={c.id} type="button" aria-pressed={open === c.id} onClick={() => setOpen(c.id)}
                  className={`rounded border bg-white px-4 py-4 text-left transition-colors hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${open === c.id ? 'border-primary ring-1 ring-primary' : 'border-gray-200'}`}>
                  <span className={`flex items-center gap-2 text-[13px] font-semibold ${c.tone}`}><Icon size={16} aria-hidden /> {c.label}</span>
                  <span className="mt-1 block text-[28px] font-semibold text-gray-900">{n}</span>
                </button>
              );
            })}
          </div>

          <Panel title={CARDS.find((c) => c.id === open)!.label}>{list()}</Panel>

          <Panel title="Notify list" actions={h.canNotify ? <ScButton variant="outline" onClick={() => setNotifyEdit(true)}><Bell size={14} aria-hidden /> Edit</ScButton> : undefined}>
            <p className="px-4 py-3 text-[14px] text-gray-800">
              {h.notify.length === 0 ? 'Nobody is on the list.' : h.notify.map(userName).join(', ')}
              <span className="block text-[13px] text-gray-600">These people are told when a report turns Broken. The owner is always told too.</span>
            </p>
          </Panel>
        </>
      )}

      {reassign && users.data && (
        <ReassignDrawer item={reassign} users={users.data.filter((u) => u.active)} onClose={() => setReassign(null)} onDone={(name) => { setReassign(null); showToast(`${reassign.name} now belongs to ${name}.`, 'success'); health.reload(); }} />
      )}
      {notifyEdit && h && users.data && (
        <NotifyDrawer value={h.notify} users={users.data} onClose={() => setNotifyEdit(false)} onSaved={() => { setNotifyEdit(false); showToast('Notify list saved.', 'success'); health.reload(); }} />
      )}
      {confirmDelete && (
        <ConfirmDialog title={`Delete "${confirmDelete.name}"?`} confirmLabel="Delete" destructive
          onConfirm={() => { const o = confirmDelete; setConfirmDelete(null); void run(`o:${o.id}`, async () => { await deleteReport(viewer, o.id); return `${o.name} was deleted.`; }); }} onClose={() => setConfirmDelete(null)}>
          <p>Its schedule and distribution stop. The history is kept.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Grid({ cols, empty, emptyText, children }: { cols: string[]; empty: boolean; emptyText: string; children: React.ReactNode }) {
  return empty ? <p className="px-4 py-8 text-center text-[14px] text-gray-600">{emptyText}</p> : (
    <div className="overflow-x-auto"><table className="w-full border-collapse"><thead><tr>{cols.map((c) => <ScTh key={c}>{c}</ScTh>)}</tr></thead><tbody>{children}</tbody></table></div>
  );
}

function ReassignDrawer({ item, users, onClose, onDone }: { item: OrphanItem; users: Array<{ userId: number; name: string; district: string | null; regionId: number }>; onClose: () => void; onDone: (name: string) => void }) {
  const viewer = useViewer();
  const [owner, setOwner] = useState<number | ''>('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const eligible = users.filter((u) => item.regionIds.length === 0 || item.regionIds.includes(u.regionId) || u.regionId === 1);
  const submit = async () => {
    if (owner === '') return setError('Choose the new owner.');
    setBusy(true);
    try { onDone((await reassignOwner(viewer, item.id, owner)).ownerName); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <ScDrawer title="Reassign owner" subtitle={item.name} onClose={onClose} locked={busy} footer={<><ScButton variant="outline" onClick={onClose} disabled={busy}>Cancel</ScButton><ScButton onClick={() => void submit()} disabled={busy}>Reassign</ScButton></>}>
      <p className="mb-4 text-[14px] text-gray-700">Current owner: {item.ownerName ?? 'Unknown'}. The new owner is told.</p>
      <ScSelect label="New owner" required value={owner} error={error} onChange={(e) => { setOwner(e.target.value ? Number(e.target.value) : ''); setError(null); }}>
        <option value="">Choose a person…</option>
        {eligible.map((u) => <option key={u.userId} value={u.userId}>{u.name}{u.district ? ` (${u.district})` : ''}</option>)}
      </ScSelect>
    </ScDrawer>
  );
}

function NotifyDrawer({ value, users, onClose, onSaved }: { value: number[]; users: Array<{ userId: number; name: string; district: string | null }>; onClose: () => void; onSaved: () => void }) {
  const viewer = useViewer();
  const [ids, setIds] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setBusy(true);
    try { await setNotifyList(viewer, 'health', ids); onSaved(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <ScDrawer title="Notify list" subtitle="Health notifications" onClose={onClose} locked={busy} footer={<><ScButton variant="outline" onClick={onClose} disabled={busy}>Cancel</ScButton><ScButton onClick={() => void save()} disabled={busy}>Save</ScButton></>}>
      <ScChipPicker label="People" options={users.map((u) => ({ id: u.userId, label: u.name, detail: u.district ?? undefined }))} value={ids} onChange={setIds} placeholder="Pick people" hint="They are told when a report turns Broken." error={error} />
    </ScDrawer>
  );
}
