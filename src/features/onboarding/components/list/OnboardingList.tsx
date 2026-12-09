// The merged Onboarding list (UI-01 + UI-14; NXT-78504, NXT-78534). Internal (Customer Support / Tech Support) view.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onboardingPath } from '../../routes';
import { AlertTriangle, BarChart3, Eye, Pencil, Plus, Settings, Users } from 'lucide-react';
import { ReportPaging } from '../../../../components/InsightsReports/ReportPaging';
import {
  canAddNew, canCancelRecord, canCloseOnboarding, canCompleteOnboarding, canEditRecord, canManageQuestionSettings,
  canViewAudit, canViewReports, canViewChecklist, canViewDataExchange,
} from '../../domain/access';
import { checklistCounts } from '../../domain/checklist';
import { attentionReasons, completionBlockers, phases } from '../../domain/lifecycle';
import { filterRecords, presetCounts, PRESETS, sortRecords, DEFAULT_FILTERS, DEFAULT_SORT, type SortField } from '../../domain/listView';
import type { OnboardingRecord } from '../../domain/types';
import { moduleNames } from '../../services/catalog';
import { useDistricts, useOnboardingStore, usePersona } from '../../services/onboardingStore';
import { AuditHistoryDrawer } from '../audit/AuditHistoryDrawer';
import { DetailsDrawer } from '../config/DetailsDrawer';
import { RecordFormDrawer } from '../config/RecordFormDrawer';
import { ConfirmDialog, EmptyState, IconButton, StatusChip } from '../ui/primitives';
import { OnboardingFilters } from './OnboardingFilters';
import { btnPrimary, btnSecondary } from '../ui/styles';
import { formatDate } from '../ui/format';
import { useOnboardingToast } from '../ui/toastContext';
import { RowMenu, type MenuAction } from './RowMenu';
import { useListState } from './listState';

type Dialog =
  | { kind: 'cancel' | 'complete' | 'close'; record: OnboardingRecord }
  | null;

export function OnboardingList() {
  const navigate = useNavigate();
  const persona = usePersona();
  const records = useOnboardingStore((s) => s.records);
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const { filters, setFilters, sort, setSort, page, setPage, perPage, setPerPage, filtersOpen, setFiltersOpen } = useListState();

  const [form, setForm] = useState<{ mode: 'add' } | { mode: 'edit'; record: OnboardingRecord } | null>(null);
  const [details, setDetails] = useState<OnboardingRecord | null>(null);
  const [audit, setAudit] = useState<OnboardingRecord | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  // Complete Onboarding asks; it never sets the district's Implementation complete on its own (product owner, 2026-12-09).
  const [markImplementation, setMarkImplementation] = useState(false);
  const districts = useDistricts();

  // Stable within a minute so the memos below only recompute when data changes.
  const now = `${new Date().toISOString().slice(0, 16)}:00.000Z`;
  const counts = useMemo(() => presetCounts(records, now), [records, now]);
  const filtered = useMemo(() => sortRecords(filterRecords(records, filters, now), sort), [records, filters, sort, now]);
  const pageRows = perPage === -1 ? filtered : filtered.slice((page - 1) * perPage, page * perPage);

  const addCheck = canAddNew(persona);
  const settingsCheck = canManageQuestionSettings(persona);
  const reportsCheck = canViewReports(persona);

  const sortBy = (field: SortField) =>
    setSort({ field, direction: sort.field === field && sort.direction === 'asc' ? 'desc' : 'asc' });
  const thCls = 'px-2.5 py-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap';
  const SortHead = ({ field, children }: { field: SortField; children: string }) => (
    <th scope="col" className={`${thCls} cursor-pointer hover:text-slate-800`} aria-sort={sort.field === field ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'} onClick={() => sortBy(field)}>
      <button type="button" className="flex items-center uppercase">
        {children}
        {sort.field === field && <span className="ml-1 text-blue-600">{sort.direction === 'asc' ? '↑' : '↓'}</span>}
      </button>
    </th>
  );
  const Head = ({ children }: { children: string }) => (
    <th scope="col" className={thCls}>{children}</th>
  );

  const actionsFor = (r: OnboardingRecord): MenuAction[] => {
    const reason = (c: { allowed: boolean; reason?: string }) => (c.allowed ? undefined : c.reason);
    const blockers = completionBlockers(r);
    const completeCheck = canCompleteOnboarding(persona, r);
    // House convention: the most used actions (Edit, View Details) are icons before the menu, not menu items.
    return [
      { key: 'checklist', label: checklistCounts(r).pending > 0 ? 'Open Checklist / Review' : 'Open Checklist', onSelect: () => navigate(onboardingPath.checklist(r.id)), disabledReason: reason(canViewChecklist(persona, r)) },
      { key: 'fulfillment', label: 'Open Fulfillment', onSelect: () => navigate(onboardingPath.fulfillment(r.id)), disabledReason: checklistCounts(r).approved > 0 ? undefined : 'Approve at least one checklist answer first.' },
      { key: 'dx', label: 'Open Data Exchange', onSelect: () => navigate(onboardingPath.dataExchange(r.id)), disabledReason: reason(canViewDataExchange(persona)) },
      { key: 'audit', label: 'View Audit History', onSelect: () => setAudit(r), disabledReason: reason(canViewAudit(persona)) },
      { key: 'complete', label: 'Complete Onboarding', onSelect: () => { setMarkImplementation(false); setDialog({ kind: 'complete', record: r }); }, disabledReason: !completeCheck.allowed ? completeCheck.reason : blockers.length ? `Outstanding: ${blockers.join('; ')}` : undefined },
      { key: 'close', label: 'Close', onSelect: () => setDialog({ kind: 'close', record: r }), disabledReason: reason(canCloseOnboarding(persona, r)) },
      { key: 'cancel', label: 'Cancel Onboarding', danger: true, onSelect: () => setDialog({ kind: 'cancel', record: r }), disabledReason: reason(canCancelRecord(persona, r)) },
    ];
  };

  const runDialog = (reason: string) => {
    if (!dialog) return;
    const id = dialog.record.id;
    const result = dialog.kind === 'cancel' ? store.cancel(id, reason) : dialog.kind === 'complete' ? store.completeOnboarding(id, { markImplementationComplete: markImplementation }) : store.close(id);
    if (!result.ok) {
      setDialogError(result.error);
      return;
    }
    showToast(dialog.kind === 'cancel' ? 'Onboarding cancelled. History is preserved.' : dialog.kind === 'complete' ? (markImplementation ? 'Onboarding marked Completed. The district is marked Implementation complete.' : 'Onboarding marked Completed.') : 'Onboarding closed.', 'success');
    setDialog(null);
    setDialogError(null);
  };

  const reset = () => {
    setFilters(DEFAULT_FILTERS);
    setSort(DEFAULT_SORT);
    setPage(1);
  };
  const isFiltered = filters.search !== '' || filters.status !== 'All' || filters.implementerId !== 'All' || filters.preset !== 'open';

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Onboarding</h1>
          <p className="text-sm text-gray-500 mt-1">Set up districts, track each phase, and complete onboarding.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className={btnSecondary} disabled={!reportsCheck.allowed} title={reportsCheck.reason} onClick={() => navigate(onboardingPath.workload())}>
            <Users size={16} /> Workload
          </button>
          <button className={btnSecondary} disabled={!reportsCheck.allowed} title={reportsCheck.reason} onClick={() => navigate(onboardingPath.reports())}>
            <BarChart3 size={16} /> Reports
          </button>
          <button className={btnSecondary} disabled={!settingsCheck.allowed} title={settingsCheck.reason} onClick={() => navigate(onboardingPath.questionSettings())} aria-label="Settings">
            <Settings size={16} /> Settings
          </button>
          <button className={btnPrimary} disabled={!addCheck.allowed} title={addCheck.reason} onClick={() => setForm({ mode: 'add' })}>
            <Plus size={16} /> Add New
          </button>
        </div>
      </header>

      <OnboardingFilters
        filters={filters}
        onChange={(f) => {
          setFilters(f);
          setPage(1);
        }}
        isOpen={filtersOpen}
        onToggle={() => setFiltersOpen(!filtersOpen)}
        canReset={isFiltered}
        onReset={reset}
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Views">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.hint}
            aria-pressed={filters.preset === p.id}
            onClick={() => {
              setFilters({ ...filters, preset: p.id });
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${filters.preset === p.id ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}
          >
            {p.label} <span className={`ml-1 text-xs ${filters.preset === p.id ? 'text-white/80' : 'text-gray-400'}`}>{counts[p.id]}</span>
          </button>
        ))}
      </div>

      <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="relative overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-white border-b border-gray-200">
              <tr>
                <SortHead field="district">District</SortHead>
                <SortHead field="leadImplementer">Implementer</SortHead>
                <Head>Modules</Head>
                <SortHead field="status">Overall Status</SortHead>
                <Head>Checklist</Head>
                <Head>Data Exchange</Head>
                <SortHead field="dueDate">Due</SortHead>
                <SortHead field="updatedAt">Updated</SortHead>
                <th scope="col" className={`${thCls} text-right sticky right-0 bg-white`}>Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {pageRows.map((r) => {
                const p = phases(r);
                const editCheck = canEditRecord(persona, r);
                const cc = checklistCounts(r);
                const reasons = attentionReasons(r, now);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/80 transition-colors whitespace-nowrap">
                    <td className="px-2.5 py-4 text-sm font-semibold text-gray-900">
                      <button type="button" className="text-left text-primary hover:underline" onClick={() => setDetails(r)}>{r.districtName}</button>
                    </td>
                    <td className="px-2.5 py-4 text-sm text-gray-700">{r.leadImplementerName}</td>
                    <td className="px-2.5 py-4 text-sm text-gray-700">
                      <span title={moduleNames(r.moduleIds).join(', ')} className="cursor-default">
                        {r.moduleIds.length}
                      </span>
                      <span className="sr-only"> {r.moduleIds.length === 1 ? 'module' : 'modules'}: {moduleNames(r.moduleIds).join(', ')}</span>
                    </td>
                    <td className="px-2.5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <StatusChip status={r.status} />
                        {reasons.length > 0 && (
                          <span title={reasons.join('\n')} className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <AlertTriangle size={14} aria-hidden /> Needs attention
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-2.5 py-4">
                      {/* The Checklist and Data Exchange statuses open their screens (also in the row menu). */}
                      {canViewChecklist(persona, r).allowed ? (
                        <StatusChip status={p.checklist} label="Open checklist" onClick={() => navigate(onboardingPath.checklist(r.id))} />
                      ) : (
                        <StatusChip status={p.checklist} />
                      )}
                      <span className="mt-1 block text-[11px] text-gray-500">
                        {cc.approved}/{cc.total} approved{cc.pending > 0 && <span className="text-amber-700"> · {cc.pending} to review</span>}
                      </span>
                    </td>
                    <td className="px-2.5 py-4">
                      {canViewDataExchange(persona).allowed && p.dataExchange !== 'Not Applicable' ? (
                        <StatusChip status={p.dataExchange} label="Open Data Exchange" onClick={() => navigate(onboardingPath.dataExchange(r.id))} />
                      ) : (
                        <StatusChip status={p.dataExchange} />
                      )}
                    </td>
                    <td className={`px-4 py-3 text-sm ${reasons.some((x) => x.startsWith('Customer due')) ? 'font-semibold text-red-700' : 'text-gray-700'}`} title="Customer due date">{formatDate(r.dueDate)}</td>
                    <td className="px-2.5 py-4 text-sm text-gray-500" title={formatDate(r.updatedAt)}>{new Date(r.updatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</td>
                    <td className="px-2.5 py-4 text-right sticky right-0 bg-white">
                      <div className="flex items-center justify-end gap-0.5">
                        <IconButton label="Edit" icon={<Pencil size={18} />} onClick={() => setForm({ mode: 'edit', record: r })} disabled={!editCheck.allowed} disabledReason={editCheck.reason} />
                        <IconButton label="View Details" icon={<Eye size={18} />} onClick={() => setDetails(r)} />
                        <RowMenu label={r.districtName} actions={actionsFor(r)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          records.length === 0 ? (
            <EmptyState title="No onboarding configurations found" hint="Create the first one to generate a district checklist." action={addCheck.allowed ? <button className={btnPrimary} onClick={() => setForm({ mode: 'add' })}>Add New</button> : undefined} />
          ) : (
            <EmptyState title="No configurations match your filters" action={<button className={btnSecondary} onClick={reset}>Reset filters</button>} />
          )
        )}
        {filtered.length > 0 && (
          <ReportPaging currentPage={page} totalItems={filtered.length} itemsPerPage={perPage} onPageChange={setPage} onItemsPerPageChange={(n) => { setPerPage(n); setPage(1); }} showAllOption={true} />
        )}
      </section>

      {form && <RecordFormDrawer mode={form.mode} record={form.mode === 'edit' ? form.record : undefined} onClose={() => setForm(null)} />}
      {details && <DetailsDrawer record={records.find((x) => x.id === details.id) ?? details} onClose={() => setDetails(null)} onOpenAudit={() => { setAudit(details); }} onOpenChecklist={() => { const id = details.id; setDetails(null); navigate(onboardingPath.checklist(id)); }} />}
      {audit && <AuditHistoryDrawer recordId={audit.id} entityName={audit.districtName} onClose={() => setAudit(null)} />}

      {dialog?.kind === 'cancel' && (
        <ConfirmDialog
          title="Cancel Onboarding"
          confirmLabel="Cancel Onboarding"
          cancelLabel="Keep Onboarding"
          destructive
          reasonLabel="Cancellation reason"
          reasonRequired
          error={dialogError}
          onConfirm={runDialog}
          onClose={() => { setDialog(null); setDialogError(null); }}
        >
          <p><strong>{dialog.record.districtName}</strong> · current status <StatusChip status={dialog.record.status} /></p>
          <p>Cancelling ends this onboarding record but keeps its history. It does not undo any configuration that was already applied. A cancelled record cannot be reopened; a new one can be created for the district.</p>
        </ConfirmDialog>
      )}
      {dialog?.kind === 'complete' && (
        <ConfirmDialog title="Complete Onboarding" confirmLabel="Complete Onboarding" error={dialogError} onConfirm={runDialog} onClose={() => { setDialog(null); setDialogError(null); }}>
          <p>Mark <strong>{dialog.record.districtName}</strong> as Completed? All required phases are finished. This is not the district's go-live date.</p>
          {districts.find((d) => d.id === dialog.record.districtId)?.implementationComplete ? (
            <p className="text-sm text-gray-600">The district is already marked Implementation complete.</p>
          ) : (
            <label className="flex items-start gap-2 rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm">
              <input type="checkbox" className="mt-0.5" checked={markImplementation} onChange={(e) => setMarkImplementation(e.target.checked)} />
              <span>
                <span className="font-semibold text-gray-900">Also mark implementation complete for {dialog.record.districtName}</span>
                <span className="block text-xs text-gray-500">Leave unchecked if implementation continues on other products.</span>
              </span>
            </label>
          )}
        </ConfirmDialog>
      )}
      {dialog?.kind === 'close' && (
        <ConfirmDialog title="Close Onboarding" confirmLabel="Close" error={dialogError} onConfirm={runDialog} onClose={() => { setDialog(null); setDialogError(null); }}>
          <p>Close <strong>{dialog.record.districtName}</strong>? The record becomes read-only history and stays available for reporting.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
