// Metrics & Reporting (UI-15, NXT-78535). Operational overview only, not an analytics framework.
// Date basis (labelled in the UI): onboarding creation date. Duration = creation -> completion.
import { awaitingAnswers, checklistCounts, checklistStatus } from './checklist';
import { dxCounts, dxPhase, importStage } from './dataExchange';
import { attentionReasons, configurationState, phases } from './lifecycle';
import type { OnboardingRecord, RecordStatus } from './types';

export interface MetricsFilter {
  from: string; // ISO date or ''
  to: string; // ISO date or ''
  status: RecordStatus | 'All';
  implementerId: string | 'All';
}
export const DEFAULT_METRICS_FILTER: MetricsFilter = { from: '', to: '', status: 'All', implementerId: 'All' };

export function filterForMetrics(records: OnboardingRecord[], f: MetricsFilter): OnboardingRecord[] {
  return records.filter((r) => {
    const created = r.createdAt.slice(0, 10);
    return (
      (!f.from || created >= f.from) &&
      (!f.to || created <= f.to) &&
      (f.status === 'All' || r.status === f.status) &&
      (f.implementerId === 'All' || r.leadImplementerId === f.implementerId)
    );
  });
}

const DAY = 86_400_000;
const round1 = (n: number) => Math.round(n * 10) / 10;
const isOpen = (r: OnboardingRecord) => r.status === 'Draft' || r.status === 'Active';

export function durationDays(r: OnboardingRecord): number | null {
  if (!r.completedAt) return null;
  return round1((Date.parse(r.completedAt) - Date.parse(r.createdAt)) / DAY);
}

/** Whole days an open onboarding has been running (creation to now). Null once it is completed, closed or cancelled. */
export function elapsedDays(r: OnboardingRecord, now: string = new Date().toISOString()): number | null {
  if (r.completedAt || !isOpen(r)) return null;
  return Math.max(0, Math.floor((Date.parse(now) - Date.parse(r.createdAt)) / DAY));
}

/** The date to show in the "Completed / Target" column: the completion date when there is one, else the customer due date. */
export function completedOrTarget(r: OnboardingRecord): { date: string; isTarget: boolean } {
  if (r.completedAt) return { date: r.completedAt.slice(0, 10), isTarget: false };
  if (isOpen(r)) return { date: r.dueDate, isTarget: true };
  return { date: '', isTarget: false };
}

export interface WorkloadRow {
  implementer: string;
  open: number;
  total: number;
  /** Open records that currently need attention (overdue, failures, stale, re-review). */
  attention: number;
}

export interface Summary {
  total: number;
  active: number;
  completed: number;
  cancelled: number;
  byStatus: Record<RecordStatus, number>;
  incompleteOrFailed: number;
  /** Null when there are no completed implementations (never show a misleading average). */
  averageDurationDays: number | null;
  workload: WorkloadRow[];
}

export function summarize(records: OnboardingRecord[], now: string = new Date().toISOString()): Summary {
  const byStatus: Record<RecordStatus, number> = { Draft: 0, Active: 0, Completed: 0, Closed: 0, Cancelled: 0 };
  for (const r of records) byStatus[r.status] += 1;
  const durations = records.map(durationDays).filter((d): d is number => d !== null);
  const work = new Map<string, { open: number; total: number; attention: number }>();
  for (const r of records) {
    const w = work.get(r.leadImplementerName) ?? { open: 0, total: 0, attention: 0 };
    w.total += 1;
    if (isOpen(r)) {
      w.open += 1;
      if (attentionReasons(r, now).length > 0) w.attention += 1;
    }
    work.set(r.leadImplementerName, w);
  }
  const failing = (r: OnboardingRecord) => isOpen(r) && (r.fulfillment.ops.some((o) => o.status === 'Failed') || dxCounts(r).failed > 0);
  return {
    total: records.length,
    active: byStatus.Draft + byStatus.Active,
    // Closed records that were completed still count as completed implementations (labelled in the UI).
    completed: records.filter((r) => r.completedAt !== null).length,
    cancelled: byStatus.Cancelled,
    byStatus,
    incompleteOrFailed: records.filter(failing).length,
    averageDurationDays: durations.length ? round1(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
    workload: [...work.entries()].map(([implementer, w]) => ({ implementer, ...w })).sort((a, b) => b.open - a.open || b.total - a.total),
  };
}

// ---- Pipeline: where open work is sitting ---------------------------------------------------------
export type PipelineStage = 'Awaiting district' | 'Awaiting review' | 'Configuring' | 'Data Exchange' | 'Ready to complete';
export const PIPELINE_STAGES: PipelineStage[] = ['Awaiting district', 'Awaiting review', 'Configuring', 'Data Exchange', 'Ready to complete'];

/** The step an open record is currently waiting on, in the main sequence. Null for Completed, Closed and Cancelled records. */
export function pipelineStage(r: OnboardingRecord): PipelineStage | null {
  if (!isOpen(r)) return null;
  // Review is per answer, so steps can overlap. A reviewer has work whenever any answer waits; otherwise the
  // district still has answers to give; only a fully approved checklist moves on to configuration.
  if (checklistCounts(r).pending > 0) return 'Awaiting review';
  if (awaitingAnswers(r) || checklistStatus(r) !== 'Completed') return 'Awaiting district';
  if (configurationState(r).phase !== 'Complete') return 'Configuring';
  const dx = dxPhase(r);
  if (dx !== 'Complete' && dx !== 'Not Applicable') return 'Data Exchange';
  return 'Ready to complete';
}

export function pipelineCounts(records: OnboardingRecord[]): Record<PipelineStage, number> {
  const out = Object.fromEntries(PIPELINE_STAGES.map((s) => [s, 0])) as Record<PipelineStage, number>;
  for (const r of records) {
    const s = pipelineStage(r);
    if (s) out[s] += 1;
  }
  return out;
}

// ---- Data Exchange and fulfillment health (open records) ------------------------------------------
export interface HealthSummary {
  openRecords: number;
  imports: { required: number; configured: number; verified: number; failedRuns: number };
  automated: { completed: number; failed: number; pending: number; total: number };
  manual: { completed: number; total: number };
}

export function healthSummary(records: OnboardingRecord[]): HealthSummary {
  const out: HealthSummary = {
    openRecords: 0,
    imports: { required: 0, configured: 0, verified: 0, failedRuns: 0 },
    automated: { completed: 0, failed: 0, pending: 0, total: 0 },
    manual: { completed: 0, total: 0 },
  };
  for (const r of records.filter(isOpen)) {
    out.openRecords += 1;
    const c = dxCounts(r);
    out.imports.required += c.required;
    out.imports.configured += c.configured;
    out.imports.verified += c.verified;
    out.imports.failedRuns += c.failed;
    for (const o of r.fulfillment.ops) {
      out.automated.total += 1;
      if (o.status === 'Completed') out.automated.completed += 1;
      else if (o.status === 'Failed') out.automated.failed += 1;
      else out.automated.pending += 1;
    }
    for (const t of r.fulfillment.manualTasks) {
      out.manual.total += 1;
      if (t.status === 'Completed') out.manual.completed += 1;
    }
  }
  return out;
}

// ---- Imports by name (open records) ----------------------------------------------------------------
export interface ImportBreakdown {
  name: string;
  notConfigured: number;
  configured: number;
  ran: number;
  total: number;
}

/** The imports nearly every district has; listed first. */
const COMMON_IMPORTS = ['Student Import', 'Adult Import', 'DC Import-Direct Certification'];

/** Per import name across open records: how many are not configured, configured, or have run successfully. */
export function importBreakdown(records: OnboardingRecord[]): ImportBreakdown[] {
  const by = new Map<string, ImportBreakdown>();
  for (const r of records.filter(isOpen)) {
    for (const i of r.dataExchange.items.filter((x) => x.required)) {
      const row = by.get(i.name) ?? { name: i.name, notConfigured: 0, configured: 0, ran: 0, total: 0 };
      const stage = importStage(i);
      if (stage === 'Not configured') row.notConfigured += 1;
      else if (stage === 'Configured') row.configured += 1;
      else row.ran += 1;
      row.total += 1;
      by.set(i.name, row);
    }
  }
  const rank = (n: string) => { const k = COMMON_IMPORTS.indexOf(n); return k === -1 ? COMMON_IMPORTS.length : k; };
  return [...by.values()].sort((a, b) => rank(a.name) - rank(b.name) || b.total - a.total || a.name.localeCompare(b.name));
}

// ---- Time to milestones --------------------------------------------------------------------------
export interface Milestone {
  label: string;
  /** Average days from creation. Null when no record has reached it. */
  days: number | null;
  /** Records that reached it. */
  count: number;
}

/**
 * Average days from creation to each milestone, over the records that reached it. Cumulative from creation
 * (not phase by phase) because phases such as Data Exchange can overlap the checklist.
 */
export function milestoneAverages(records: OnboardingRecord[]): Milestone[] {
  const defs: Array<[string, (r: OnboardingRecord) => string | null]> = [
    ['All answers submitted', (r) => r.checklist.submittedAt],
    ['All answers approved', (r) => r.checklist.approvedAt],
    ['Configuration complete', (r) => r.fulfillment.completedAt],
    ['Data Exchange complete', (r) => r.dataExchange.completedAt],
    ['Onboarding completed', (r) => r.completedAt],
  ];
  return defs.map(([label, get]) => {
    const days = records
      .map((r) => {
        const at = get(r);
        return at ? (Date.parse(at) - Date.parse(r.createdAt)) / DAY : null;
      })
      .filter((d): d is number => d !== null);
    return { label, count: days.length, days: days.length ? round1(days.reduce((a, b) => a + b, 0) / days.length) : null };
  });
}

export const REPORT_COLUMNS = [
  'District', 'Lead Implementer', 'Overall Status', 'Checklist Status', 'Data Exchange Status',
  'Created Date', 'Completed / Target Date', 'Closed Date', 'Last Updated', 'Duration (days)',
] as const;

/** Duration for the report: creation to completion when completed; otherwise days elapsed so far (open records). */
export function reportDuration(r: OnboardingRecord, now: string = new Date().toISOString()): number | null {
  return durationDays(r) ?? elapsedDays(r, now);
}

export function reportRow(r: OnboardingRecord, now: string = new Date().toISOString()): string[] {
  const p = phases(r);
  const d = reportDuration(r, now);
  const target = completedOrTarget(r);
  return [
    r.districtName, r.leadImplementerName, r.status, p.checklist, p.dataExchange,
    r.createdAt.slice(0, 10), target.date ? `${target.date}${target.isTarget ? ' (target)' : ''}` : '', r.closedAt?.slice(0, 10) ?? '', r.updatedAt.slice(0, 10),
    d === null ? '' : String(d),
  ];
}
