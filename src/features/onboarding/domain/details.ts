// View Details content (UI-04, NXT-78509): a read-only summary shared by the drawer and the PDF.
// By design it shows configuration, progress and applied settings, not the checklist questions or answers.
// Layout (SME review, 2026-12-09): the Checklist and Data Exchange phases and the modules are part of Configuration.
import { checklistCounts, type ChecklistCounts } from './checklist';
import { dxCounts } from './dataExchange';
import { phases, licenseWarnings } from './lifecycle';
import type { District, ModuleId, OnboardingRecord } from './types';

/** Where the implementation stands, task by task. */
export interface DetailsProgress {
  checklist: ChecklistCounts;
  settings: { total: number; completed: number; failed: number; pending: number };
  manual: { total: number; completed: number };
  imports: { required: number; configured: number; verified: number; failed: number };
}

/** Labels whose value is a status, shown as a status chip in the drawer. */
export const STATUS_LABELS = ['Status', 'Checklist', 'Data Exchange'];

export interface DetailsModel {
  /** Configuration fields in display order, including the Checklist and Data Exchange phase statuses. */
  summary: Array<[label: string, value: string]>;
  progress: DetailsProgress;
  /** Module names, shown on one line ("Eligibility, FamilyHub, Accountability / POS"). */
  modules: string[];
  warnings: string[];
  appliedSettings: Array<{ system: string; target: string; site: string; value: string; status: string }>;
  manualTasks: Array<{ title: string; status: string }>;
  cancellation: { at: string; by: string; reason: string } | null;
}

const dash = '—';

export function buildDetails(
  r: OnboardingRecord,
  district: District | undefined,
  moduleName: (id: ModuleId) => string,
  /** Standard SchoolCafé date formatting, supplied by the UI. */
  formatDate: (iso: string) => string,
): DetailsModel {
  const p = phases(r);
  const warnings = licenseWarnings(district, r.moduleIds).map((w) =>
    w.kind === 'unavailable' ? 'License information is unavailable for this district.' : `No ${moduleName(w.moduleId)} license found for this district.`,
  );
  const ops = r.fulfillment.ops;
  return {
    progress: {
      checklist: checklistCounts(r),
      settings: {
        total: ops.length,
        completed: ops.filter((o) => o.status === 'Completed').length,
        failed: ops.filter((o) => o.status === 'Failed').length,
        pending: ops.filter((o) => o.status === 'Pending').length,
      },
      manual: { total: r.fulfillment.manualTasks.length, completed: r.fulfillment.manualTasks.filter((t) => t.status === 'Completed').length },
      imports: dxCounts(r),
    },
    summary: [
      ['District', r.districtName],
      ['Lead Implementer', r.leadImplementerName],
      ['Status', r.status],
      ['Customer due date', formatDate(r.dueDate)],
      ['Checklist', p.checklist],
      ['Data Exchange', p.dataExchange],
      ['Created', `${formatDate(r.createdAt)} by ${r.createdBy}`],
      ['Last updated', `${formatDate(r.updatedAt)} by ${r.updatedBy}`],
      // "Onboarding", not "Implementation": Implementation complete is a separate district field.
      ['Onboarding completed', r.completedAt ? `${formatDate(r.completedAt)} by ${r.completedBy}` : dash],
      ['Closed', r.closedAt ? `${formatDate(r.closedAt)} by ${r.closedBy}` : dash],
    ],
    modules: r.moduleIds.map(moduleName),
    warnings,
    appliedSettings: r.fulfillment.ops.map((o) => ({ system: o.system, target: o.target, site: o.siteName ?? dash, value: o.displayValue, status: o.status })),
    manualTasks: r.fulfillment.manualTasks.map((t) => ({ title: t.title, status: t.status })),
    cancellation: r.cancelledAt ? { at: formatDate(r.cancelledAt), by: r.cancelledBy ?? dash, reason: r.cancelReason ?? dash } : null,
  };
}
