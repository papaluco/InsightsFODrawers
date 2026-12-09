// "What do I have to do": an implementer's open work, per district. Pure functions.
// Review is per answer, so a district can have several answers waiting on the reviewer, others waiting on the
// customer, and settings or imports in flight, all at the same time.
import { checklistCounts } from './checklist';
import { dxCounts } from './dataExchange';
import { attentionReasons } from './lifecycle';
import type { OnboardingRecord } from './types';

const DAY = 86_400_000;

export interface WorkRow {
  record: OnboardingRecord;
  /** Answers waiting for this implementer to approve or return. */
  toReview: number;
  /** Answers still missing, in draft, or returned (waiting on the customer, or on a phone call). */
  waitingOnCustomer: number;
  /** Of those, how many were returned for correction. */
  returned: number;
  /** Questions the district asked for help with (to answer, or to discuss on the next call). */
  helpRequested: number;
  /** Approved answers whose settings have not been applied yet. */
  toApply: number;
  failedSettings: number;
  manualTasks: number;
  /** Required imports not yet verified. */
  importsOpen: number;
  failedImports: number;
  overdue: boolean;
  idleDays: number;
  /** Everything that needs the implementer's action right now (review, apply, fix, tasks, imports). */
  actionCount: number;
  attention: string[];
}

export interface Workload {
  rows: WorkRow[];
  totals: {
    districts: number;
    toReview: number;
    helpRequested: number;
    waitingOnCustomer: number;
    toApply: number;
    failedSettings: number;
    manualTasks: number;
    importsOpen: number;
    overdue: number;
  };
}

export function workRow(r: OnboardingRecord, now: string): WorkRow {
  const c = checklistCounts(r);
  const dx = dxCounts(r);
  const attention = attentionReasons(r, now);
  const toApply = r.fulfillment.ops.filter((o) => o.status === 'Pending').length;
  const failedSettings = r.fulfillment.ops.filter((o) => o.status === 'Failed').length;
  const manualTasks = r.fulfillment.manualTasks.filter((t) => t.status !== 'Completed').length;
  const importsOpen = Math.max(0, dx.required - dx.verified);
  return {
    record: r,
    toReview: c.pending,
    waitingOnCustomer: c.waitingOnCustomer,
    returned: c.returned,
    helpRequested: c.help,
    toApply,
    failedSettings,
    manualTasks,
    importsOpen,
    failedImports: dx.failed,
    overdue: attention.some((a) => a.startsWith('Customer due date')),
    // Never negative: activity stamped slightly ahead of the clock still reads as today.
    idleDays: Math.max(0, Math.floor((Date.parse(now) - Date.parse(r.lastActivityAt)) / DAY)),
    actionCount: c.pending + c.help + toApply + failedSettings + manualTasks + importsOpen,
    attention,
  };
}

/**
 * The "Settings and imports" focus: settings to apply or fix, manual tasks, and imports not yet verified or failed
 * (NXT-79559 AC5). Imports not yet verified count too, to match the Imports open column (product owner, 2026-12-09).
 */
export function hasSettingsOrImportsWork(w: WorkRow): boolean {
  return w.toApply > 0 || w.failedSettings > 0 || w.manualTasks > 0 || w.importsOpen > 0 || w.failedImports > 0;
}

/** Open (Draft or Active) records led by the given implementer, most urgent first. */
export function workloadFor(records: OnboardingRecord[], implementerId: string, now: string): Workload {
  const rows = records
    .filter((r) => (r.status === 'Draft' || r.status === 'Active') && r.leadImplementerId === implementerId)
    .map((r) => workRow(r, now))
    .sort(
      (a, b) =>
        b.toReview - a.toReview ||
        b.helpRequested - a.helpRequested ||
        b.failedSettings - a.failedSettings ||
        Number(b.overdue) - Number(a.overdue) ||
        b.idleDays - a.idleDays ||
        a.record.districtName.localeCompare(b.record.districtName),
    );
  const sum = (f: (w: WorkRow) => number) => rows.reduce((n, w) => n + f(w), 0);
  return {
    rows,
    totals: {
      districts: rows.length,
      toReview: sum((w) => w.toReview),
      helpRequested: sum((w) => w.helpRequested),
      waitingOnCustomer: sum((w) => w.waitingOnCustomer),
      toApply: sum((w) => w.toApply),
      failedSettings: sum((w) => w.failedSettings),
      manualTasks: sum((w) => w.manualTasks),
      importsOpen: sum((w) => w.importsOpen),
      overdue: rows.filter((w) => w.overdue).length,
    },
  };
}
