// A6. Smart parameters (brief): Name, Applies to meaning, Resolves to (the rule, read-only here: it's code), Depends on, Active. Platform
// admin only. Active off hides the parameter from the choice lists on the next dictionary load; saved reports that already use it
// keep working.

import { useState } from 'react';
import { useToast } from '../../../../components/Common/toastContext';
import { listSmartParameters, saveSmartParameter, type SmartParameterRow } from '../../service/adminService';
import { useViewer } from '../../store/prototypeStore';
import { invalidateDictionary } from '../../workspace/hooks';
import { ScDrawer } from '../ui/ScDrawer';
import { ScSelect, ScTextField, ScToggle } from '../ui/ScForm';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ScButton } from '../ui/ScUi';
import { ErrorNote, Loading, Panel, linkBtn, useLoad } from './adminUi';

const MEANINGS = ['Date', 'Site', 'Site type', 'District', 'Vendor'];

export function SmartParametersTab() {
  const viewer = useViewer();
  const { showToast } = useToast();
  const list = useLoad(() => listSmartParameters(viewer), [viewer.persona.id]);
  const [edit, setEdit] = useState<SmartParameterRow | null>(null);
  const nameOf = (id: string | null) => (id ? list.data?.find((p) => p.id === id)?.name ?? id : '—');

  return (
    <Panel title="Smart parameters">
      {list.error ? <ErrorNote message={list.error} /> : list.loading && !list.data ? <Loading /> : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead><tr><ScTh>Name</ScTh><ScTh>Applies to meaning</ScTh><ScTh>Resolves to</ScTh><ScTh>Depends on</ScTh><ScTh>Active</ScTh><ScTh>Actions</ScTh></tr></thead>
            <tbody>
              {list.data!.map((p) => (
                <tr key={p.id}>
                  <td className={scTd}><span className="font-semibold">{p.name}</span></td>
                  <td className={scTd}>{p.meaning ?? '—'}</td>
                  <td className={`${scTd} max-w-[360px] text-[13px]`}>{p.resolves_to ?? '—'}</td>
                  <td className={scTd}>{nameOf(p.depends_on)}</td>
                  <td className={scTd}><ScBadge tone={p.active ? 'yes' : 'no'}>{p.active ? 'Yes' : 'No'}</ScBadge></td>
                  <td className={scTd}><button type="button" className={linkBtn} onClick={() => setEdit(p)}>Edit</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <EditDrawer row={edit} others={list.data ?? []} onClose={() => setEdit(null)} onSave={async (r) => {
          await saveSmartParameter(viewer, { id: r.id, name: r.name, meaning: r.meaning, dependsOn: r.depends_on, active: r.active });
          invalidateDictionary();
          showToast(`${r.name} saved. ${r.active ? '' : 'It is hidden from the choice lists. '}Reports that already use it keep working.`, 'success');
          setEdit(null);
          list.reload();
        }} />
      )}
    </Panel>
  );
}

function EditDrawer({ row, others, onClose, onSave }: { row: SmartParameterRow; others: SmartParameterRow[]; onClose: () => void; onSave: (r: SmartParameterRow) => Promise<void> }) {
  const [v, setV] = useState(row);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!v.name.trim()) return setError('Give the parameter a name.');
    setBusy(true);
    try { await onSave(v); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <ScDrawer title="Edit smart parameter" subtitle={row.name} onClose={onClose} locked={busy} footer={<><ScButton variant="outline" onClick={onClose} disabled={busy}>Cancel</ScButton><ScButton onClick={() => void submit()} disabled={busy}>Save</ScButton></>}>
      <div className="space-y-5">
        <ScTextField label="Name" required value={v.name} error={error} onChange={(e) => { setV({ ...v, name: e.target.value }); setError(null); }} />
        <ScSelect label="Applies to meaning" value={v.meaning ?? ''} onChange={(e) => setV({ ...v, meaning: e.target.value || null })}><option value="">None</option>{MEANINGS.map((m) => <option key={m}>{m}</option>)}</ScSelect>
        <ScSelect label="Depends on" value={v.depends_on ?? ''} onChange={(e) => setV({ ...v, depends_on: e.target.value || null })}><option value="">Nothing</option>{others.filter((o) => o.id !== v.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</ScSelect>
        <div>
          <p className="mb-1 text-[13px] font-semibold text-gray-900">Resolves to</p>
          <p className="rounded border border-gray-200 bg-gray-50 px-3 py-2 text-[13px] text-gray-800">{v.resolves_to ?? '—'}</p>
          <p className="mt-1 text-[12px] text-gray-600">The rule is worked out in the district's time zone and school-year calendar. Changing it needs a developer.</p>
        </div>
        <ScToggle label="Active" checked={v.active} onChange={(a) => setV({ ...v, active: a })} info="Off hides it from users. Reports that already use it keep working." />
      </div>
    </ScDrawer>
  );
}
