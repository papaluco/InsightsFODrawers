// A1. Data Dictionary list (brief): tabs All tables | Review queue; filters; the grid (table, module, tenant scope, audience,
// columns, status, last reviewed, actions); select several rows to Approve or Block together. A table stays invisible to report
// builders until it is Approved (a Blocked table to everyone). Opening a table shows A2 as a full-page overlay.

import { useMemo, useState } from 'react';
import { Check, Loader2, Ban, Search } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useToast } from '../../../../components/Common/toastContext';
import { loadDictionary } from '../../service/queryReportsService';
import { getDictionaryOverview, getImpact, resolveReviewItem, scanSchema, setTableStatus, type ReviewItem } from '../../service/adminService';
import { useViewer } from '../../store/prototypeStore';
import { summarizeImpact } from '../../engine/impact';
import { buildDictionaryRows, canEditModule, friendlyRef, EMPTY_DICTIONARY_FILTERS, filterRows, inReviewQueue, type DictionaryFilters, type DictionaryRow, type TableStatus } from '../../workspace/adminModel';
import { invalidateDictionary } from '../../workspace/hooks';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { ScSelect, ScTextField } from '../ui/ScForm';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ScButton, ScTabs } from '../ui/ScUi';
import { ErrorNote, Loading, Panel, linkBtn, useLoad, when } from './adminUi';
import { ImpactDrawer } from './ImpactDrawer';
import { TableDetail } from './TableDetail';
import type { ImpactReport } from '../../engine/impact';

const STATUS_TONE: Record<TableStatus, 'yes' | 'warn' | 'info' | 'danger'> = { Approved: 'yes', Suggested: 'warn', Changed: 'info', Blocked: 'danger' };

export function DictionaryTab() {
  const viewer = useViewer();
  const { showToast } = useToast();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'all' | 'review'>('all');
  const [filters, setFilters] = useState<DictionaryFilters>(EMPTY_DICTIONARY_FILTERS);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [blocking, setBlocking] = useState<{ tables: string[]; list: ImpactReport[] } | null>(null);
  const [confirmApprove, setConfirmApprove] = useState<string[] | null>(null);

  const dict = useLoad(() => loadDictionary(), []);
  const overview = useLoad(() => getDictionaryOverview(viewer), [viewer.persona.id]);
  const rows = useMemo(() => (dict.data && overview.data ? buildDictionaryRows(dict.data.dictionary, overview.data.tables) : []), [dict.data, overview.data]);
  const access = overview.data?.access ?? 'none';
  const canEdit = (r: DictionaryRow) => canEditModule(access, r.module);

  const shown = useMemo(() => filterRows(tab === 'review' ? rows.filter(inReviewQueue) : rows, filters), [rows, filters, tab]);
  const openTable = params.get('table');
  const reload = () => { invalidateDictionary(); dict.reload(); overview.reload(); setSelected([]); };

  const approve = async (tables: string[]) => {
    setBusy(true);
    try {
      await setTableStatus(viewer, tables, 'approved');
      showToast(tables.length === 1 ? `${tables[0]} approved. Report builders can use it on their next run.` : `${tables.length} tables approved.`, 'success');
      reload();
    } catch (e) { showToast((e as Error).message); } finally { setBusy(false); setConfirmApprove(null); }
  };

  const startBlock = async (tables: string[]) => {
    setBusy(true);
    try {
      const list = await getImpact(viewer, tables.map((t) => ({ table: t, column: null })));
      setBlocking({ tables, list });
    } catch (e) { showToast((e as Error).message); } finally { setBusy(false); }
  };

  const scan = async () => {
    setBusy(true);
    try {
      const r = await scanSchema(viewer);
      showToast(r.newColumns + r.droppedColumns === 0 ? 'The scan found nothing new.' : `The scan found ${r.newColumns} new and ${r.droppedColumns} dropped columns. They are in the Review queue.`, 'info');
      reload();
    } catch (e) { showToast((e as Error).message); } finally { setBusy(false); }
  };

  const itemAction = async (item: ReviewItem, action: 'approve' | 'dismiss') => {
    setBusy(true);
    try {
      await resolveReviewItem(viewer, item.id, action);
      showToast(action === 'approve' ? `${item.table}.${item.column} approved. It stays Hidden until a rule says otherwise.` : 'Dismissed.', 'success');
      reload();
    } catch (e) { showToast((e as Error).message); } finally { setBusy(false); }
  };

  if (openTable) {
    return <TableDetail table={openTable} onClose={() => { setParams({}); reload(); }} access={access} />;
  }

  const allSelected = shown.length > 0 && shown.every((r) => selected.includes(r.table));
  const selectable = shown.filter(canEdit);
  const set = <K extends keyof DictionaryFilters>(k: K, v: DictionaryFilters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const items = overview.data?.items ?? [];

  return (
    <div className="space-y-4">
      <ScTabs
        tabs={[{ id: 'all', label: 'All tables' }, { id: 'review', label: `Review queue (${rows.filter(inReviewQueue).length + items.length})` }]}
        active={tab}
        onChange={(t) => { setTab(t); setSelected([]); }}
      />

      <Panel title="Filters">
        <div className="grid grid-cols-1 gap-4 px-4 py-5 md:grid-cols-3 lg:grid-cols-6">
          <ScSelect label="Database" value="System" disabled><option value="System">System</option></ScSelect>
          <ScSelect label="Module" value={filters.module} onChange={(e) => set('module', e.target.value as DictionaryFilters['module'])}>
            <option value="All">All</option><option value="DataExchange">Data Exchange</option><option value="System">System</option>
          </ScSelect>
          <ScSelect label="Tenant scope" value={filters.tenantScope} onChange={(e) => set('tenantScope', e.target.value as DictionaryFilters['tenantScope'])}>
            {['All', 'Regional', 'Chained', 'Global', 'Needs review', 'Blocked'].map((o) => <option key={o}>{o}</option>)}
          </ScSelect>
          <ScSelect label="Status" value={filters.status} onChange={(e) => set('status', e.target.value as DictionaryFilters['status'])}>
            {['All', 'Suggested', 'Approved', 'Changed', 'Blocked'].map((o) => <option key={o}>{o}</option>)}
          </ScSelect>
          <ScSelect label="Has PII" value={filters.hasPii} onChange={(e) => set('hasPii', e.target.value as DictionaryFilters['hasPii'])}>
            {['All', 'Yes', 'No'].map((o) => <option key={o}>{o}</option>)}
          </ScSelect>
          <ScTextField label="Name" value={filters.name} onChange={(e) => set('name', e.target.value)} />
        </div>
      </Panel>

      {tab === 'review' && (
        <Panel
          title="Found by the schema scan"
          actions={<><span className="text-[13px] text-gray-600">Last scan {when(overview.data?.lastScan)}</span><ScButton variant="outline" onClick={() => void scan()} disabled={busy}><Search size={14} aria-hidden /> Scan now</ScButton></>}
        >
          {overview.loading && !overview.data ? <Loading /> : items.length === 0 ? (
            <p className="px-4 py-6 text-[14px] text-gray-700">Nothing new or changed. New and changed columns stay invisible to report builders until someone approves them here.</p>
          ) : (
            <table className="w-full border-collapse">
              <thead><tr><ScTh>What changed</ScTh><ScTh>Found</ScTh><ScTh>Reports affected</ScTh><ScTh>Actions</ScTh></tr></thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className={scTd}><span className="font-semibold">{i.kind}</span>: {dict.data ? friendlyRef(dict.data.dictionary, `${i.table}${i.column ? `.${i.column}` : ''}`) : i.table}<p className="text-[13px] text-gray-600">{i.detail}</p></td>
                    <td className={scTd}>{when(i.foundOn)}</td>
                    <td className={scTd}>{i.affected.length === 0 ? 'None' : i.affected.map((a) => a.name).join(', ')}</td>
                    <td className={scTd}>
                      <span className="flex gap-4">
                        <button type="button" className={linkBtn} onClick={() => setParams({ table: i.table })}>Open</button>
                        <button type="button" className={linkBtn} disabled={busy || access === 'read' || access === 'none'} onClick={() => void itemAction(i, 'approve')}>{i.kind === 'New column' ? 'Approve' : 'Acknowledge'}</button>
                        <button type="button" className={linkBtn} disabled={busy || access === 'read' || access === 'none'} onClick={() => void itemAction(i, 'dismiss')}>Dismiss</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
      )}

      <Panel
        title={tab === 'review' ? 'Tables waiting for review' : `${shown.length} ${shown.length === 1 ? 'table' : 'tables'}`}
        actions={selected.length > 0 ? (
          <>
            <span className="text-[13px] text-gray-700">{selected.length} selected</span>
            <ScButton variant="outline" disabled={busy} onClick={() => setConfirmApprove(selected)}><Check size={14} aria-hidden /> Approve</ScButton>
            <ScButton variant="outline" disabled={busy} onClick={() => void startBlock(selected)}><Ban size={14} aria-hidden /> Block</ScButton>
          </>
        ) : <span className="text-[13px] text-gray-600">{access === 'read' ? 'Read-only for your role.' : access === 'DataExchange' ? 'You can change Data Exchange tables.' : ''}</span>}
      >
        {dict.error || overview.error ? <ErrorNote message={(dict.error ?? overview.error)!} /> : dict.loading || overview.loading ? <Loading /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <ScTh className="w-10">
                    <input type="checkbox" aria-label="Select all tables you can change" className="h-4 w-4 accent-primary" checked={allSelected && selectable.length > 0} disabled={selectable.length === 0}
                      onChange={(e) => setSelected(e.target.checked ? selectable.map((r) => r.table) : [])} />
                  </ScTh>
                  <ScTh>Table</ScTh><ScTh>Module</ScTh><ScTh>Tenant scope</ScTh><ScTh>Audience</ScTh><ScTh>Columns</ScTh><ScTh>Status</ScTh><ScTh>Last reviewed</ScTh><ScTh>Actions</ScTh>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-600">No tables match.</td></tr>}
                {shown.map((r) => (
                  <tr key={r.table}>
                    <td className={scTd}>
                      <input type="checkbox" aria-label={`Select ${r.friendlyName}`} className="h-4 w-4 accent-primary" checked={selected.includes(r.table)} disabled={!canEdit(r)}
                        onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.table] : s.filter((x) => x !== r.table)))} />
                    </td>
                    <td className={scTd}><button type="button" className="text-left font-semibold text-gray-900 hover:text-primary" onClick={() => setParams({ table: r.table })}>{r.friendlyName}</button><p className="text-[12px] text-gray-600">{r.table}</p></td>
                    <td className={scTd}>{r.module === 'DataExchange' ? 'Data Exchange' : 'System'}</td>
                    <td className={scTd}>{r.tenantScope}</td>
                    <td className={scTd}>{r.audience}</td>
                    <td className={scTd}>{r.columns}{(r.pii > 0 || r.blocked > 0) && <p className="text-[12px] text-gray-600">{r.pii > 0 ? `${r.pii} PII` : ''}{r.pii > 0 && r.blocked > 0 ? ' · ' : ''}{r.blocked > 0 ? `${r.blocked} Blocked` : ''}</p>}</td>
                    <td className={scTd}><ScBadge tone={STATUS_TONE[r.status]}>{r.status}</ScBadge></td>
                    <td className={scTd}>{r.reviewedBy ? <>{r.reviewedBy}<p className="text-[12px] text-gray-600">{when(r.reviewedOn)}</p></> : <span className="text-gray-600">Not reviewed</span>}</td>
                    <td className={scTd}>
                      <span className="flex gap-4">
                        <button type="button" className={linkBtn} onClick={() => setParams({ table: r.table })}>Open</button>
                        <button type="button" className={linkBtn} disabled={busy || !canEdit(r) || r.status === 'Approved'} onClick={() => setConfirmApprove([r.table])}>Approve</button>
                        <button type="button" className={linkBtn} disabled={busy || !canEdit(r) || r.status === 'Blocked'} onClick={() => void startBlock([r.table])}>Block</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {busy && <p className="flex items-center gap-2 px-4 py-3 text-[13px] text-gray-600"><Loader2 size={14} className="animate-spin" aria-hidden /> Working…</p>}
      </Panel>

      {confirmApprove && (
        <ConfirmDialog title={`Approve ${confirmApprove.length === 1 ? confirmApprove[0] : `${confirmApprove.length} tables`}?`} confirmLabel="Approve" onConfirm={() => void approve(confirmApprove)} onClose={() => setConfirmApprove(null)}>
          <p>Approved tables are available to report builders on their next run, within each table's audience and tenant scope.</p>
        </ConfirmDialog>
      )}
      {blocking && (
        <ImpactDrawer
          title={blocking.tables.length === 1 ? `Block ${blocking.tables[0]}` : `Block ${blocking.tables.length} tables`}
          change={`${blocking.tables.join(', ')} will be Blocked: invisible to everyone, including CyberSoft.`}
          summary={summarizeImpact(blocking.list, 'Blocked')}
          list={blocking.list}
          onCancel={() => setBlocking(null)}
          refLabel={(raw) => (dict.data ? friendlyRef(dict.data.dictionary, raw) : raw)}
          onConfirm={async () => {
            await setTableStatus(viewer, blocking.tables, 'blocked');
            showToast(`Blocked. ${blocking.list.length} ${blocking.list.length === 1 ? 'report' : 'reports'} will show Broken after the next validation.`, 'success');
            setBlocking(null);
            reload();
          }}
        />
      )}
    </div>
  );
}
