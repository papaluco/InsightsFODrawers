// Run log (Prompt 4): every run with who, when, report, rows, duration, outcome and refusal reason, filterable. Customer Support and
// Platform admin only (checked in the database). Reads qr_app.run_log, which every run writes (decision 79 and Query safety layer 5).

import { useState } from 'react';
import { DEMO_DISTRICTS } from '../../access/personas';
import { getRunLog, type RunLogFilters } from '../../service/adminService';
import { useViewer } from '../../store/prototypeStore';
import { ScSelect, ScTextField } from '../ui/ScForm';
import { ScBadge, ScTh, scTd } from '../ui/ScGrid';
import { ScButton } from '../ui/ScUi';
import { ErrorNote, Loading, Panel, useLoad, when } from './adminUi';

/** "Cedar Valley Unified", "2 districts" or "District 214". */
const districtText = (ids: number[]): string => (ids.length === 0 ? 'All districts' : ids.length === 1 ? DEMO_DISTRICTS.find((d) => d.regionId === ids[0])?.name ?? `District ${ids[0]}` : `${ids.length} districts`);

const STATUS_TONE: Record<string, 'yes' | 'danger' | 'warn' | 'info'> = { Success: 'yes', Failed: 'danger', Blocked: 'warn' };
const BLANK = { status: '', trigger: '', regionId: '', report: '', from: '', to: '' };

export function RunLogTab() {
  const viewer = useViewer();
  const [draft, setDraft] = useState(BLANK);
  const [applied, setApplied] = useState(BLANK);
  const filters: RunLogFilters = {
    ...(applied.status ? { status: applied.status } : {}), ...(applied.trigger ? { trigger: applied.trigger } : {}), ...(applied.regionId ? { regionId: Number(applied.regionId) } : {}),
    ...(applied.report ? { report: applied.report } : {}), ...(applied.from ? { from: applied.from } : {}), ...(applied.to ? { to: applied.to } : {}), limit: 200,
  };
  const log = useLoad(() => getRunLog(viewer, filters), [viewer.persona.id, JSON.stringify(applied)]);
  const set = (k: keyof typeof BLANK, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <div className="space-y-4">
      <Panel title="Filters">
        <form className="grid grid-cols-1 gap-4 px-4 py-5 md:grid-cols-3 lg:grid-cols-6" onSubmit={(e) => { e.preventDefault(); setApplied(draft); }}>
          <ScSelect label="Outcome" value={draft.status} onChange={(e) => set('status', e.target.value)}><option value="">All</option><option>Success</option><option>Failed</option><option>Blocked</option></ScSelect>
          <ScSelect label="Trigger" value={draft.trigger} onChange={(e) => set('trigger', e.target.value)}><option value="">All</option>{['Manual', 'Scheduled', 'Distribute Now', 'Email Now', 'Full download'].map((t) => <option key={t}>{t}</option>)}</ScSelect>
          <ScSelect label="District" value={draft.regionId} onChange={(e) => set('regionId', e.target.value)}><option value="">All</option>{DEMO_DISTRICTS.map((d) => <option key={d.regionId} value={d.regionId}>{d.name}</option>)}</ScSelect>
          <ScTextField label="Report" value={draft.report} onChange={(e) => set('report', e.target.value)} />
          <ScTextField label="From" type="date" value={draft.from} onChange={(e) => set('from', e.target.value)} />
          <ScTextField label="To" type="date" value={draft.to} onChange={(e) => set('to', e.target.value)} />
          <div className="flex gap-2 md:col-span-6">
            <ScButton type="submit">Apply</ScButton>
            <ScButton variant="outline" onClick={() => { setDraft(BLANK); setApplied(BLANK); }}>Reset</ScButton>
          </div>
        </form>
      </Panel>
      <Panel title={log.data ? `${log.data.total.toLocaleString()} ${log.data.total === 1 ? 'run' : 'runs'}${log.data.total > log.data.rows.length ? ` (showing the latest ${log.data.rows.length})` : ''}` : 'Runs'}>
        {log.error ? <ErrorNote message={log.error} /> : log.loading && !log.data ? <Loading /> : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead><tr><ScTh className="min-w-[160px]">When</ScTh><ScTh className="min-w-[170px]">Who</ScTh><ScTh>District</ScTh><ScTh>Report</ScTh><ScTh>Trigger</ScTh><ScTh className="text-right">Rows</ScTh><ScTh className="text-right">Duration</ScTh><ScTh>Outcome</ScTh><ScTh>Reason</ScTh></tr></thead>
              <tbody>
                {log.data!.rows.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-gray-600">No runs match.</td></tr>}
                {log.data!.rows.map((r) => (
                  <tr key={r.id}>
                    <td className={`${scTd} whitespace-nowrap`}>{when(r.startedOn)}</td>
                    <td className={`${scTd} whitespace-nowrap`}>{r.userName}</td>
                    <td className={scTd}>{districtText(r.regionIds)}</td>
                    <td className={scTd}>{r.reportName ?? <span className="text-gray-600">Unsaved query</span>}{r.containsPii && <span title="This run contained PII" className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">PII</span>}</td>
                    <td className={scTd}>{r.trigger}</td>
                    <td className={`${scTd} text-right tabular-nums`}>{r.rowCount === null ? '—' : r.rowCount.toLocaleString()}{r.truncated && <span title="Stopped at the row limit"> +</span>}</td>
                    <td className={`${scTd} text-right tabular-nums`}>{r.durationMs === null ? '—' : `${(r.durationMs / 1000).toFixed(1)} s`}</td>
                    <td className={scTd}><ScBadge tone={STATUS_TONE[r.status] ?? 'info'}>{r.status}</ScBadge></td>
                    <td className={`${scTd} max-w-[360px] text-[13px]`}>{r.reason ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
