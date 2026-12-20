// A2. Table detail (brief): a full-page overlay. Header: friendly name, description, module, tenant scope, audience, status and
// Approve / Save. Tabs: Columns (rules per column), Relationships (links, suggested ones accepted or rejected), Used by (every report,
// template and schedule that uses the table), History (the audit trail). Saving a change that could break or expose something opens
// the impact check (A3) first. A saved rule takes effect on the next run, without a redeploy.

import { useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { findTable, type Audience, type DictColumn, type DictTable, type Dictionary, type Meaning, type TenantScope, type Visibility } from '../../engine/dictionary';
import { effectOf, strongestChange, summarizeImpact, type ChangeKind, type ImpactReport } from '../../engine/impact';
import { getAdminHistory, getDictionaryOverview, getImpact, saveRules, setRelationship, setTableStatus, type AuditChange, type ImpactTarget } from '../../service/adminService';
import { loadDictionary } from '../../service/queryReportsService';
import { useViewer } from '../../store/prototypeStore';
import { QR_ROUTES } from '../../routes';
import { canEditModule, friendlyRef, statusLabel } from '../../workspace/adminModel';
import { invalidateDictionary } from '../../workspace/hooks';
import { ScSelect, ScTextField } from '../ui/ScForm';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ScButton, ScTabs } from '../ui/ScUi';
import { ErrorNote, HealthBadge, Loading, Panel, linkBtn, useLoad, when } from './adminUi';
import { ImpactDrawer } from './ImpactDrawer';

const VISIBILITY: Array<{ id: Visibility; label: string }> = [
  { id: 'Visible', label: 'Visible' }, { id: 'Hidden', label: 'Hidden' }, { id: 'PII', label: 'PII' }, { id: 'ResolveToName', label: 'Show as name' }, { id: 'Blocked', label: 'Blocked' },
];
const MEANINGS: Meaning[] = ['Date', 'Site', 'Site type', 'District', 'Vendor'];
const SCOPES: TenantScope[] = ['Regional', 'Chained', 'Global', 'Needs review', 'Blocked'];
const AUDIENCES: Audience[] = ['District + Support', 'Support only', 'None'];

type ColEdit = Partial<{ friendlyName: string; description: string; visibility: Visibility; resolveTable: string; resolveColumn: string; meaning: Meaning | '' }>;
type TableEdit = Partial<{ friendlyName: string; description: string; tenantScope: TenantScope; audience: Audience }>;

const visLabel = (v: Visibility) => VISIBILITY.find((x) => x.id === v)?.label ?? v;

export function TableDetail({ table, onClose, access }: { table: string; onClose: () => void; access: 'none' | 'read' | 'all' | 'DataExchange' }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'columns' | 'relationships' | 'used' | 'history'>('columns');
  const [colEdits, setColEdits] = useState<Record<string, ColEdit>>({});
  const [tableEdit, setTableEdit] = useState<TableEdit>({});
  const [impact, setImpact] = useState<{ list: ImpactReport[]; kind: ChangeKind; change: string; run: () => Promise<void> } | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [busy, setBusy] = useState(false);

  const dict = useLoad(() => loadDictionary(), []);
  const overview = useLoad(() => getDictionaryOverview(viewer), [viewer.persona.id]);
  const t: DictTable | undefined = dict.data ? findTable(dict.data.dictionary, table) : undefined;
  const review = overview.data?.tables.find((r) => r.table === table);
  const editable = !!t && canEditModule(access, t.module);
  const dirty = Object.keys(colEdits).length > 0 || Object.keys(tableEdit).length > 0;

  const val = <K extends keyof ColEdit>(c: DictColumn, k: K): NonNullable<ColEdit[K]> | string => {
    const e = colEdits[c.name]?.[k];
    if (e !== undefined) return e as never;
    switch (k) {
      case 'friendlyName': return c.friendlyName;
      case 'description': return c.description ?? '';
      case 'visibility': return c.visibility;
      case 'resolveTable': return c.resolveTo?.table ?? '';
      case 'resolveColumn': return c.resolveTo?.column ?? '';
      default: return c.meaning ?? '';
    }
  };
  const editCol = (name: string, patch: ColEdit) => setColEdits((s) => ({ ...s, [name]: { ...s[name], ...patch } }));

  /** What the save would change, as database rule changes and as words for the history. */
  const plan = useMemo(() => {
    if (!t) return null;
    const columns: Array<{ column: string; changes: Record<string, unknown> }> = [];
    const audit: AuditChange[] = [];
    const targets: ImpactTarget[] = [];
    const kinds: ChangeKind[] = [];
    const notices: string[] = [];
    for (const c of t.columns) {
      const e = colEdits[c.name];
      if (!e) continue;
      const ch: Record<string, unknown> = {};
      const name = c.friendlyName;
      if (e.friendlyName !== undefined && e.friendlyName !== c.friendlyName) { ch.friendlyName = e.friendlyName; audit.push({ field: `${name}: friendly name`, before: c.friendlyName, after: e.friendlyName }); }
      if (e.description !== undefined && e.description !== (c.description ?? '')) { ch.description = e.description; audit.push({ field: `${name}: description`, before: c.description ?? '', after: e.description }); }
      if (e.meaning !== undefined && e.meaning !== (c.meaning ?? '')) { ch.meaning = e.meaning || null; audit.push({ field: `${name}: meaning`, before: c.meaning ?? 'none', after: e.meaning || 'none' }); }
      if (e.visibility !== undefined && e.visibility !== c.visibility) {
        ch.visibility = e.visibility;
        audit.push({ field: `${name}: visibility`, before: visLabel(c.visibility), after: visLabel(e.visibility) });
        if (e.visibility === 'Hidden' || e.visibility === 'Blocked' || e.visibility === 'PII') {
          targets.push({ table: t.name, column: c.name });
          kinds.push(e.visibility);
          notices.push(`${c.friendlyName} in ${t.friendlyName} is now ${e.visibility === 'Blocked' ? 'blocked' : e.visibility === 'Hidden' ? 'hidden from district users' : 'PII, so only people with the PII viewer role can see it'}.`);
        }
      }
      if ((e.resolveTable !== undefined || e.resolveColumn !== undefined) && (e.resolveTable ?? c.resolveTo?.table) && (e.resolveColumn ?? c.resolveTo?.column)) {
        const rt = e.resolveTable ?? c.resolveTo?.table; const rc = e.resolveColumn ?? c.resolveTo?.column;
        if (rt !== c.resolveTo?.table || rc !== c.resolveTo?.column) { ch.resolveTable = rt; ch.resolveColumn = rc; audit.push({ field: `${name}: shown as`, before: c.resolveTo ? `${c.resolveTo.table}.${c.resolveTo.column}` : 'none', after: `${rt}.${rc}` }); }
      }
      if (Object.keys(ch).length) columns.push({ column: c.name, changes: ch });
    }
    const tableChanges: Record<string, unknown> = {};
    if (tableEdit.friendlyName !== undefined && tableEdit.friendlyName !== t.friendlyName) { tableChanges.friendlyName = tableEdit.friendlyName; audit.push({ field: 'Friendly name', before: t.friendlyName, after: tableEdit.friendlyName }); }
    if (tableEdit.description !== undefined && tableEdit.description !== (t.description ?? '')) { tableChanges.description = tableEdit.description; audit.push({ field: 'Description', before: t.description ?? '', after: tableEdit.description }); }
    if (tableEdit.tenantScope && tableEdit.tenantScope !== t.tenantScope) { tableChanges.tenantScope = tableEdit.tenantScope; audit.push({ field: 'Tenant scope', before: t.tenantScope, after: tableEdit.tenantScope }); targets.push({ table: t.name, column: null }); kinds.push(tableEdit.tenantScope === 'Blocked' ? 'Blocked' : 'ScopeChange'); notices.push(tableEdit.tenantScope === 'Blocked' ? `${t.friendlyName} is now blocked.` : `Who can use ${t.friendlyName} changed.`); }
    if (tableEdit.audience && tableEdit.audience !== t.audience) { tableChanges.audience = tableEdit.audience; audit.push({ field: 'Audience', before: t.audience, after: tableEdit.audience }); targets.push({ table: t.name, column: null }); kinds.push(tableEdit.audience === 'None' ? 'Blocked' : 'ScopeChange'); notices.push(tableEdit.audience === 'None' ? `${t.friendlyName} is no longer available.` : `Who can use ${t.friendlyName} changed.`); }
    return { columns, tableChanges, audit, targets, kind: strongestChange(kinds), notice: notices.join(' ') };
  }, [t, colEdits, tableEdit]);

  const finish = () => { setColEdits({}); setTableEdit({}); invalidateDictionary(); dict.reload(); overview.reload(); };

  const save = async () => {
    if (!t || !plan) return;
    const apply = async () => {
      await saveRules(viewer, { table: t.name, tableChanges: plan.tableChanges, columns: plan.columns, audit: [...(plan.notice ? [{ field: '_notice', after: plan.notice, effect: effectOf(plan.kind) }] : []), ...plan.audit] });
      showToast('Saved. The rules apply on the next run, with no redeploy.', 'success');
      finish();
    };
    setBusy(true);
    try {
      if (plan.targets.length > 0) {
        const list = await getImpact(viewer, plan.targets);
        if (list.length > 0) {
          setImpact({ list, kind: plan.kind, change: plan.audit.map((a) => `${a.field}: ${String(a.before)} → ${String(a.after)}`).join('. '), run: async () => { await apply(); setImpact(null); } });
          return;
        }
      }
      await apply();
    } catch (e) { showToast((e as Error).message); } finally { setBusy(false); }
  };

  const approve = async () => {
    setBusy(true);
    try { await setTableStatus(viewer, [table], 'approved'); showToast(`${table} approved.`, 'success'); finish(); } catch (e) { showToast((e as Error).message); } finally { setBusy(false); }
  };

  const close = () => (dirty ? setConfirmLeave(true) : onClose());
  const status = statusLabel(review?.status ?? t?.status ?? 'suggested');
  const mirroredTables = dict.data ? [...dict.data.dictionary.tables.values()].filter((x) => x.mirrored).sort((a, b) => a.name.localeCompare(b.name)) : [];

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#F6F5FB]">
      <header className="flex items-center justify-between gap-4 border-b border-gray-200 bg-white px-5 py-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={close} aria-label="Back to the Data Dictionary" className="rounded p-1.5 text-gray-700 hover:bg-gray-100"><ArrowLeft size={20} /></button>
          <div>
            <h1 className="text-[20px] font-semibold text-gray-900">{t?.friendlyName ?? table}</h1>
            <p className="text-[13px] text-gray-600">{table} · {t?.module === 'DataExchange' ? 'Data Exchange' : 'System'}</p>
          </div>
          <ScBadge tone={status === 'Approved' ? 'yes' : status === 'Blocked' ? 'danger' : status === 'Changed' ? 'info' : 'warn'}>{status}</ScBadge>
        </div>
        <div className="flex items-center gap-3">
          {!editable && t && <span className="text-[13px] text-gray-600">Read-only for your role</span>}
          <ScButton variant="outline" onClick={() => void approve()} disabled={!editable || busy || status === 'Approved'}><Check size={14} aria-hidden /> Approve</ScButton>
          <ScButton onClick={() => void save()} disabled={!editable || busy || !dirty}>{busy && <Loader2 size={14} className="animate-spin" aria-hidden />} Save</ScButton>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {dict.error ? <ErrorNote message={dict.error} /> : !t ? (dict.loading ? <Loading /> : <ErrorNote message={`${table} isn't in the Data Dictionary.`} />) : (
          <>
            <Panel>
              <div className="grid grid-cols-1 gap-4 px-4 py-5 md:grid-cols-4">
                <ScTextField label="Friendly name" value={tableEdit.friendlyName ?? t.friendlyName} disabled={!editable} onChange={(e) => setTableEdit((s) => ({ ...s, friendlyName: e.target.value }))} />
                <ScTextField label="Description" className="md:col-span-3" value={tableEdit.description ?? t.description ?? ''} disabled={!editable} onChange={(e) => setTableEdit((s) => ({ ...s, description: e.target.value }))} />
                <ScSelect label="Tenant scope" value={tableEdit.tenantScope ?? t.tenantScope} disabled={!editable} onChange={(e) => setTableEdit((s) => ({ ...s, tenantScope: e.target.value as TenantScope }))}>
                  {SCOPES.map((s) => <option key={s}>{s}</option>)}
                </ScSelect>
                <ScSelect label="Audience" value={tableEdit.audience ?? t.audience} disabled={!editable} onChange={(e) => setTableEdit((s) => ({ ...s, audience: e.target.value as Audience }))}>
                  {AUDIENCES.map((s) => <option key={s}>{s}</option>)}
                </ScSelect>
                <p className="self-center text-[13px] text-gray-700 md:col-span-2">
                  {t.tenantScope === 'Chained' && t.regionPath ? <>Chain to RegionId: {[t.name, ...t.regionPath, 'RegionId'].join(' → ')}</> : t.tenantScope === 'Regional' ? 'Has its own RegionId.' : t.tenantScope === 'Global' ? 'Not scoped to a district.' : 'Review this table before using it.'}
                  {' '}Reviewed: {review?.reviewedBy ? `${review.reviewedBy}, ${when(review.reviewedOn)}` : 'not yet'}.
                </p>
              </div>
            </Panel>

            <ScTabs tabs={[{ id: 'columns', label: 'Columns' }, { id: 'relationships', label: 'Relationships' }, { id: 'used', label: 'Used by' }, { id: 'history', label: 'History' }]} active={tab} onChange={setTab} />

            {tab === 'columns' && (
              <Panel>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead><tr><ScTh>Column</ScTh><ScTh>Friendly name</ScTh><ScTh>Description</ScTh><ScTh>Visibility</ScTh><ScTh>Show as</ScTh><ScTh>Meaning</ScTh><ScTh>Set by</ScTh></tr></thead>
                    <tbody>
                      {t.columns.map((c) => {
                        const vis = val(c, 'visibility') as Visibility;
                        const edited = !!colEdits[c.name];
                        const lookup = findTable(dict.data!.dictionary, String(val(c, 'resolveTable')));
                        return (
                          <tr key={c.name} className={edited ? 'bg-primary/5' : ''}>
                            <td className={scTd}><span className="font-semibold">{c.name}</span><p className="text-[12px] text-gray-600">{c.type}{c.primaryKey ? ' · key' : ''}</p></td>
                            <td className={scTd}><input aria-label={`Friendly name of ${c.name}`} className="h-9 w-44 rounded border border-gray-300 px-2 text-[14px] disabled:bg-gray-50" disabled={!editable} value={String(val(c, 'friendlyName'))} onChange={(e) => editCol(c.name, { friendlyName: e.target.value })} /></td>
                            <td className={scTd}><input aria-label={`Description of ${c.name}`} className="h-9 w-56 rounded border border-gray-300 px-2 text-[14px] disabled:bg-gray-50" disabled={!editable} value={String(val(c, 'description'))} onChange={(e) => editCol(c.name, { description: e.target.value })} /></td>
                            <td className={scTd}>
                              <select aria-label={`Visibility of ${c.name}`} className="h-9 rounded border border-gray-300 px-2 text-[14px] disabled:bg-gray-50" disabled={!editable} value={vis}
                                onChange={(e) => editCol(c.name, { visibility: e.target.value as Visibility, ...(e.target.value === 'ResolveToName' && !c.resolveTo ? { resolveTable: mirroredTables[0]?.name ?? '', resolveColumn: mirroredTables[0]?.columns[0]?.name ?? '' } : {}) })}>
                                {VISIBILITY.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                              </select>
                            </td>
                            <td className={scTd}>
                              {vis === 'ResolveToName' ? (
                                <span className="flex gap-1">
                                  <select aria-label={`Lookup table of ${c.name}`} className="h-9 w-36 rounded border border-gray-300 px-1 text-[13px] disabled:bg-gray-50" disabled={!editable} value={String(val(c, 'resolveTable')).replace(/^dbo\./, '')}
                                    onChange={(e) => editCol(c.name, { resolveTable: e.target.value, resolveColumn: findTable(dict.data!.dictionary, e.target.value)?.columns[0]?.name ?? '' })}>
                                    {mirroredTables.map((x) => <option key={x.name} value={x.name}>{x.friendlyName}</option>)}
                                  </select>
                                  <select aria-label={`Display column of ${c.name}`} className="h-9 w-36 rounded border border-gray-300 px-1 text-[13px] disabled:bg-gray-50" disabled={!editable} value={String(val(c, 'resolveColumn'))} onChange={(e) => editCol(c.name, { resolveColumn: e.target.value })}>
                                    {(lookup?.columns ?? []).map((x) => <option key={x.name} value={x.name}>{x.friendlyName}</option>)}
                                  </select>
                                </span>
                              ) : <span className="text-gray-500">—</span>}
                            </td>
                            <td className={scTd}>
                              <select aria-label={`Meaning of ${c.name}`} className="h-9 rounded border border-gray-300 px-2 text-[14px] disabled:bg-gray-50" disabled={!editable} value={String(val(c, 'meaning'))} onChange={(e) => editCol(c.name, { meaning: e.target.value as Meaning | '' })}>
                                <option value="">None</option>{MEANINGS.map((m) => <option key={m}>{m}</option>)}
                              </select>
                            </td>
                            <td className={scTd}>{c.overrides.some((o) => o.startsWith('admin:')) ? <ScBadge tone="info">SC Admin</ScBadge> : c.overrides.length ? <ScBadge tone="warn">PM review</ScBadge> : <span className="text-[12px] text-gray-600">Seed rule</span>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Panel>
            )}

            {tab === 'relationships' && <Relationships dict={dict.data!.dictionary} table={t} editable={editable} mirrored={mirroredTables} onChanged={() => { invalidateDictionary(); dict.reload(); }} />}
            {tab === 'used' && <UsedBy table={table} onOpen={(id) => navigate(QR_ROUTES.scQueryReport(id))} />}
            {tab === 'history' && <History table={table} />}
          </>
        )}
      </div>

      {impact && plan && (
        <ImpactDrawer title={`Save changes to ${t?.friendlyName ?? table}`} change={impact.change} summary={summarizeImpact(impact.list, impact.kind)} list={impact.list} onCancel={() => { setImpact(null); setBusy(false); }} onConfirm={impact.run} refLabel={(raw) => friendlyRef(dict.data!.dictionary, raw)} />
      )}
      {confirmLeave && (
        <ConfirmDialog title="Leave without saving?" confirmLabel="Leave" destructive onConfirm={onClose} onClose={() => setConfirmLeave(false)}>
          <p>Your changes to {table} haven't been saved.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

function Relationships({ dict, table, editable, mirrored, onChanged }: { dict: Dictionary; table: DictTable; editable: boolean; mirrored: DictTable[]; onChanged: () => void }) {
  const viewer = useViewer();
  const { showToast } = useToast();
  const [links, setLinks] = useState(() => dict.relationships.filter((r) => r.child === table.key || r.parent === table.key));
  const [add, setAdd] = useState({ childColumn: table.columns[0]?.name ?? '', parent: mirrored[0]?.name ?? '', parentColumn: mirrored[0]?.columns[0]?.name ?? '' });
  const act = async (action: 'accept' | 'reject' | 'add' | 'remove', r: { child: string; childColumn: string; parent: string; parentColumn: string }) => {
    try {
      await setRelationship(viewer, action, r.child, r.childColumn, r.parent, r.parentColumn);
      setLinks((cur) => (action === 'reject' || action === 'remove' ? cur.filter((x) => !(x.child === r.child && x.childColumn === r.childColumn && x.parent === r.parent && x.parentColumn === r.parentColumn))
        : action === 'accept' ? cur.map((x) => (x.child === r.child && x.childColumn === r.childColumn && x.parent === r.parent && x.parentColumn === r.parentColumn ? { ...x, source: 'manual' as const } : x))
        : [...cur, { ...r, source: 'manual' as const }]));
      showToast(action === 'add' ? 'Link added.' : action === 'accept' ? 'Link accepted.' : 'Link removed.', 'success');
      onChanged();
    } catch (e) { showToast((e as Error).message); }
  };
  const parentTable = mirrored.find((m) => m.name === add.parent);
  return (
    <Panel>
      <table className="w-full border-collapse">
        <thead><tr><ScTh>Child column</ScTh><ScTh>Parent table and column</ScTh><ScTh>Source</ScTh><ScTh>Actions</ScTh></tr></thead>
        <tbody>
          {links.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-600">No links yet.</td></tr>}
          {links.map((r) => (
            <tr key={`${r.child}.${r.childColumn}>${r.parent}.${r.parentColumn}`}>
              <td className={scTd}>{r.child.replace('dbo.', '')}.{r.childColumn}</td>
              <td className={scTd}>{r.parent.replace('dbo.', '')}.{r.parentColumn}</td>
              <td className={scTd}><ScBadge tone={r.source === 'suggested' ? 'warn' : r.source === 'manual' ? 'info' : 'yes'}>{r.source === 'foreignKey' ? 'Database' : r.source === 'manual' ? 'Added by hand' : 'Suggested'}</ScBadge></td>
              <td className={scTd}>
                <span className="flex gap-4">
                  {r.source === 'suggested' && <button type="button" className={linkBtn} disabled={!editable} onClick={() => void act('accept', r)}>Accept</button>}
                  {r.source === 'suggested' && <button type="button" className={linkBtn} disabled={!editable} onClick={() => void act('reject', r)}>Reject</button>}
                  {r.source === 'manual' && <button type="button" className={linkBtn} disabled={!editable} onClick={() => void act('remove', r)}>Remove</button>}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editable && (
        <div className="flex flex-wrap items-end gap-3 border-t border-gray-200 px-4 py-4">
          <ScSelect label="Child column" className="w-48" value={add.childColumn} onChange={(e) => setAdd({ ...add, childColumn: e.target.value })}>{table.columns.map((c) => <option key={c.name}>{c.name}</option>)}</ScSelect>
          <ScSelect label="Parent table" className="w-56" value={add.parent} onChange={(e) => setAdd({ ...add, parent: e.target.value, parentColumn: mirrored.find((m) => m.name === e.target.value)?.columns[0]?.name ?? '' })}>{mirrored.map((m) => <option key={m.name} value={m.name}>{m.friendlyName}</option>)}</ScSelect>
          <ScSelect label="Parent column" className="w-48" value={add.parentColumn} onChange={(e) => setAdd({ ...add, parentColumn: e.target.value })}>{(parentTable?.columns ?? []).map((c) => <option key={c.name}>{c.name}</option>)}</ScSelect>
          <ScButton variant="outline" onClick={() => void act('add', { child: table.key, childColumn: add.childColumn, parent: `dbo.${add.parent}`, parentColumn: add.parentColumn })}>Add link</ScButton>
        </div>
      )}
    </Panel>
  );
}

function UsedBy({ table, onOpen }: { table: string; onOpen: (id: string) => void }) {
  const viewer = useViewer();
  const q = useLoad(() => getImpact(viewer, [{ table, column: null }]), [table]);
  return (
    <Panel title={q.data ? summarizeImpact(q.data, 'Hidden').text : 'Used by'}>
      {q.error ? <ErrorNote message={q.error} /> : q.loading ? <Loading /> : q.data!.length === 0 ? <p className="px-4 py-8 text-center text-gray-600">No saved report, schedule or template uses this table.</p> : (
        <table className="w-full border-collapse">
          <thead><tr><ScTh>Name</ScTh><ScTh>Type</ScTh><ScTh>Owner</ScTh><ScTh>Health</ScTh><ScTh>Scheduled</ScTh></tr></thead>
          <tbody>
            {q.data!.map((r) => (
              <tr key={r.id}>
                <td className={scTd}><button type="button" className="font-semibold text-primary hover:underline" onClick={() => onOpen(r.id)}>{r.name}</button></td>
                <td className={scTd}>{r.kind}</td><td className={scTd}>{r.ownerName ?? '—'}</td>
                <td className={scTd}><HealthBadge status={(r as ImpactReport & { health?: string }).health ?? 'Healthy'} /></td>
                <td className={scTd}>{r.scheduled ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function History({ table }: { table: string }) {
  const viewer = useViewer();
  const q = useLoad(() => getAdminHistory(viewer, 'dictionary', table), [table]);
  return (
    <Panel>
      {q.error ? <ErrorNote message={q.error} /> : q.loading ? <Loading /> : q.data!.length === 0 ? <p className="px-4 py-8 text-center text-gray-600">No changes yet.</p> : (
        <ol className="divide-y divide-gray-200">
          {q.data!.map((h) => (
            <li key={h.id} className="px-4 py-3">
              <p className="flex items-center justify-between text-[14px] font-semibold text-gray-900"><span>{h.actor} <span className="font-normal text-gray-600">· {h.action}</span></span><span className="text-[13px] font-normal text-gray-600">{when(h.at)}</span></p>
              <ul className="mt-1 list-disc pl-5 text-[13px] text-gray-800">{(h.changes ?? []).map((c, i) => <li key={i}>{c.field}{c.before !== undefined ? `: ${String(c.before)} → ${String(c.after)}` : c.after !== undefined ? `: ${String(c.after)}` : ''}</li>)}</ul>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
