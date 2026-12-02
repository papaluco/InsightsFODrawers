// Onboarding Metrics & Reporting (UI-15; NXT-78535). Operational overview, not an analytics framework.
// Date basis is the onboarding creation date (see the Created from / Created to labels). The grid's download
// exports the visible columns for every filtered record, not just one page.
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { canViewReports } from '../../domain/access';
import { DEFAULT_METRICS_FILTER, filterForMetrics, REPORT_COLUMNS, reportDuration, reportRow, summarize, type MetricsFilter } from '../../domain/metrics';
import type { OnboardingRecord, RecordStatus } from '../../domain/types';
import { onboardingPath } from '../../routes';
import { getImplementers } from '../../services/catalog';
import { useOnboardingStore, usePersona } from '../../services/onboardingStore';
import { DataGrid, type GridColumn } from '../ui/DataGrid';
import { FilterCard } from '../ui/FilterCard';
import { Notice, StatusChip } from '../ui/primitives';
import { filterFieldCls, filterLabelCls } from '../ui/styles';
import { MetricsBreakdowns } from './MetricsBreakdowns';
import { MetricsKpis } from './MetricsKpis';

const STATUSES: RecordStatus[] = ['Draft', 'Active', 'Completed', 'Closed', 'Cancelled'];
const STATUS_COLUMNS = new Set(['Overall Status', 'Checklist Status', 'Data Exchange Status']);
const HIDDEN_BY_DEFAULT = new Set(['Closed Date', 'Last Updated']);

/** All report columns, built from the domain's column list so the grid, the CSV and the tests agree. */
const COLUMNS: GridColumn<OnboardingRecord>[] = REPORT_COLUMNS.map((label, i) => ({
  key: label,
  label,
  text: (r) => reportRow(r)[i],
  sortValue: label === 'Duration (days)' ? (r) => reportDuration(r) ?? -1 : undefined,
  defaultVisible: !HIDDEN_BY_DEFAULT.has(label),
  render: STATUS_COLUMNS.has(label)
    ? (r) => <StatusChip status={reportRow(r)[i]} />
    : label === 'District'
      ? (r) => <span className="font-medium text-slate-700">{r.districtName}</span>
      : label.endsWith('Date') || label === 'Last Updated'
        ? (r) => {
            const v = reportRow(r)[i];
            return <span className={v.endsWith('(target)') ? 'italic text-slate-400' : 'text-slate-500'}>{v || '—'}</span>;
          }
        : undefined,
}));

export function MetricsPage() {
  const navigate = useNavigate();
  const persona = usePersona();
  const records = useOnboardingStore((s) => s.records);
  const [f, setF] = useState<MetricsFilter>(DEFAULT_METRICS_FILTER);
  const [filtersOpen, setFiltersOpen] = useState(true);

  const filtered = useMemo(() => filterForMetrics(records, f), [records, f]);
  const summary = useMemo(() => summarize(filtered), [filtered]);
  const allowed = canViewReports(persona);
  if (!allowed.allowed) return <Notice tone="red">{allowed.reason}</Notice>;

  const isFiltered = JSON.stringify(f) !== JSON.stringify(DEFAULT_METRICS_FILTER);

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => navigate(onboardingPath.home())} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} /> Back</button>
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Onboarding Metrics & Reporting</h1>
        <p className="mt-1 text-sm text-gray-500">Track onboarding volume, workload and time to completion across districts.</p>
      </header>

      <FilterCard isOpen={filtersOpen} onToggle={() => setFiltersOpen(!filtersOpen)} canReset={isFiltered} onReset={() => setF(DEFAULT_METRICS_FILTER)}>
        <div>
          <label htmlFor="m-from" className={filterLabelCls}>Created From</label>
          <input id="m-from" type="date" className={filterFieldCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        </div>
        <div>
          <label htmlFor="m-to" className={filterLabelCls}>Created To</label>
          <input id="m-to" type="date" className={filterFieldCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
        </div>
        <div>
          <label htmlFor="m-status" className={filterLabelCls}>Status</label>
          <select id="m-status" className={`${filterFieldCls} bg-white cursor-pointer`} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as RecordStatus | 'All' })}>
            <option value="All">All Statuses</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="m-impl" className={filterLabelCls}>Lead Implementer</label>
          <select id="m-impl" className={`${filterFieldCls} bg-white cursor-pointer`} value={f.implementerId} onChange={(e) => setF({ ...f, implementerId: e.target.value })}>
            <option value="All">All Implementers</option>
            {getImplementers().map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        </div>
      </FilterCard>

      <MetricsKpis summary={summary} />

      <DataGrid
        title="Detailed report"
        icon={<FileText size={16} className="text-indigo-500" />}
        rows={filtered}
        rowKey={(r) => r.id}
        columns={COLUMNS}
        defaultSort={{ key: 'Created Date', dir: 'desc' }}
        csvFileName="onboarding_report"
        csvTitle="Onboarding report (.csv)"
        searchPlaceholder="Search report..."
        emptyMessage="No onboarding records found"
      />

      <MetricsBreakdowns records={filtered} summary={summary} />
    </div>
  );
}
