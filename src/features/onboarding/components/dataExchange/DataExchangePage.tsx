// Data Exchange onboarding tracking (UI-12; NXT-78530, NXT-78531). MOCK DATA ONLY.
// This is NOT the existing Data Exchange screen: it tracks, per required import, whether it is Configured (saved, whether
// cloned or built by hand), whether it has run successfully, and whether someone has signed it off as Verified.
// Cloning, import setup and the import engine already exist in production and are not prototyped here.
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, History } from 'lucide-react';
import { canEditDataExchange, canViewDataExchange, canViewAudit } from '../../domain/access';
import { dxCompletionBlockers, dxCounts, dxPhase, effectiveVerifyStatus, hasSuccessfulRun, latestRun } from '../../domain/dataExchange';
import type { DxConfigStatus, DxItem } from '../../domain/types';
import { onboardingPath } from '../../routes';
import { useOnboardingStore, usePersona, useRecord } from '../../services/onboardingStore';
import { AuditHistoryDrawer } from '../audit/AuditHistoryDrawer';
import { EmptyState, IconButton, Notice, Pill, SectionCard, StatusChip } from '../ui/primitives';
import { FilterCard } from '../ui/FilterCard';
import { btnPrimary, btnSm, filterFieldCls, filterLabelCls } from '../ui/styles';
import { formatDateTime } from '../ui/format';
import { useOnboardingToast } from '../ui/toastContext';

type StatusFilter = 'All' | DxConfigStatus | 'Needs attention';

export function DataExchangePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const persona = usePersona();
  const record = useRecord(id);
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<'All' | DxItem['type']>('All');
  const [status, setStatus] = useState<StatusFilter>('All');
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [showAudit, setShowAudit] = useState(false);

  const items = useMemo(() => record?.dataExchange.items ?? [], [record]);
  const shown = items.filter((i) => {
    const run = latestRun(i);
    return (
      (type === 'All' || i.type === type) &&
      (!search || i.name.toLowerCase().includes(search.toLowerCase())) &&
      (status === 'All' || (status === 'Needs attention' ? run?.outcome === 'Failed' || i.configStatus !== 'Configured' || !hasSuccessfulRun(i) : i.configStatus === status))
    );
  });
  const isFiltered = !!search || type !== 'All' || status !== 'All';
  const reset = () => { setSearch(''); setType('All'); setStatus('All'); };

  if (!record) return <Notice tone="red">That onboarding record was not found.</Notice>;
  const view = canViewDataExchange(persona);
  if (!view.allowed) return <Notice tone="red">{view.reason}</Notice>;
  const edit = canEditDataExchange(persona, record);
  const audit = canViewAudit(persona);
  const phase = dxPhase(record);
  const counts = dxCounts(record);
  const blockers = dxCompletionBlockers(record);

  const result = (r: { ok: boolean } & { error?: string }, ok: string) => showToast(r.ok ? ok : r.error ?? 'Something went wrong.', r.ok ? 'success' : 'error');
  const openSetup = () => showToast('In production this opens the existing Data Exchange setup screen. Simulated here.', 'info');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(onboardingPath.home())} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} /> Back</button>
        <IconButton label="Audit History" icon={<History size={20} />} disabled={!audit.allowed} disabledReason={audit.reason} onClick={() => setShowAudit(true)} />
      </div>

      <header className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Data Exchange Onboarding</h1>
            <p className="mt-1 text-sm text-gray-600">{record.districtName} · Lead Implementer {record.leadImplementerName}</p>
            <div className="mt-2 flex items-center gap-2 text-sm">Phase <StatusChip status={phase} /></div>
          </div>
          <div className="flex gap-6 text-center">
            {([['Required', counts.required], ['Configured', counts.configured], ['Verified', counts.verified]] as const).map(([k, v]) => (
              <div key={k}><p className="text-2xl font-bold text-gray-900">{v}</p><p className="text-xs text-gray-500">{k}</p></div>
            ))}
          </div>
        </div>
      </header>

      <FilterCard isOpen={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} canReset={isFiltered} onReset={reset}>
        <div>
          <label htmlFor="dx-search" className={filterLabelCls}>Search</label>
          <input id="dx-search" className={filterFieldCls} placeholder="Search imports" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div>
          <label htmlFor="dx-type" className={filterLabelCls}>Type</label>
          <select id="dx-type" className={`${filterFieldCls} bg-white cursor-pointer`} value={type} onChange={(e) => setType(e.target.value as typeof type)}>
            <option value="All">All types</option><option>File</option><option>API</option><option>Export</option>
          </select>
        </div>
        <div>
          <label htmlFor="dx-status" className={filterLabelCls}>Status</label>
          <select id="dx-status" className={`${filterFieldCls} bg-white cursor-pointer`} value={status} onChange={(e) => setStatus(e.target.value as StatusFilter)}>
            <option value="All">All statuses</option><option>Pending</option><option>Configured</option><option>Needs attention</option>
          </select>
        </div>
      </FilterCard>

      <SectionCard>
        {items.length === 0 ? (
          <EmptyState title="No Data Exchange requirements apply" hint="This district's modules do not require any imports." />
        ) : shown.length === 0 ? (
          <EmptyState title="No requirements match your filters" />
        ) : (
          <div className="-m-5 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-gray-200 bg-white text-[11px] font-bold uppercase tracking-wider text-gray-400">
                <tr>{['Import', 'Type', 'Configuration', 'Ran successfully', 'Last activity', ''].map((h) => <th key={h} className="whitespace-nowrap px-4 py-3">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {shown.map((i) => {
                  const v = effectiveVerifyStatus(i);
                  const failedLast = latestRun(i)?.outcome === 'Failed';
                  return (
                    <tr key={i.id} className="whitespace-nowrap transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3 text-sm">
                        <button type="button" onClick={openSetup} title="Open in Data Exchange" className="font-semibold text-slate-700 hover:text-primary hover:underline">{i.name}</button>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">{i.type}</td>
                      <td className="px-4 py-3"><StatusChip status={i.configStatus} /></td>
                      <td className="px-4 py-3">
                        <StatusChip status={hasSuccessfulRun(i) ? 'Yes' : 'No'} tone={hasSuccessfulRun(i) ? 'green' : 'gray'} />
                        {failedLast && <span className="ml-2"><Pill tone="red">Latest run failed</Pill></span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(i.lastActivityAt)}</td>
                      <td className="px-4 py-3 text-right">
                        {v.status === 'Verified' ? (
                          <button type="button" onClick={() => navigate(onboardingPath.verification(record.id, i.id))} className="inline-flex items-center" title="View verification"><StatusChip status="Verified" /></button>
                        ) : (
                          <button type="button" className={`${btnPrimary} ${btnSm}`} onClick={() => navigate(onboardingPath.verification(record.id, i.id))} title={v.reason ?? 'Review the latest run and mark this import verified'}>Mark verified</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      {phase !== 'Complete' && phase !== 'Not Applicable' && blockers.length > 0 && (
        <details className="text-sm text-gray-600">
          <summary className="cursor-pointer font-semibold">Outstanding before this phase can be completed ({blockers.length})</summary>
          <ul className="mt-1 list-disc pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
        </details>
      )}

      {/* At the end of the content, not pinned. */}
      <div>
        <button className={btnPrimary} disabled={!edit.allowed || phase === 'Complete' || blockers.length > 0} title={!edit.allowed ? edit.reason : phase === 'Complete' ? 'Already complete.' : blockers.length ? `${blockers.length} requirement(s) are not finished.` : undefined} onClick={() => result(store.completeDataExchange(record.id), 'Data Exchange phase complete. This is not overall onboarding completion.')}>
          Complete Data Exchange
        </button>
      </div>

      {showAudit && <AuditHistoryDrawer recordId={record.id} entityName={record.districtName} scopes={['Data Exchange']} onClose={() => setShowAudit(false)} />}
    </div>
  );
}
