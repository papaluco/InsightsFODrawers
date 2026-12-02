// Data Exchange onboarding rules (NXT-78530..78533, UI-12/13). MOCK DATA ONLY.
// The real Data Exchange process (including File/API/Export cloning) is built in production and is not prototyped.
// Statuses use the original Data Exchange vocabulary (product owner decision).

import type { DxItem, DxPhase, DxRun, ModuleId, OnboardingRecord } from './types';

interface DxTemplate {
  name: string;
  type: DxItem['type'];
  modules: ModuleId[] | 'all';
}

/** Representative requirements by module. Names follow the real import names seen in Data Exchange. Not a universal list. */
const DX_TEMPLATES: DxTemplate[] = [
  { name: 'Student Import', type: 'File', modules: 'all' },
  { name: 'Adult Import', type: 'File', modules: 'all' },
  { name: 'DC Import-Direct Certification', type: 'File', modules: ['eligibility'] },
  { name: 'DC Import-SNAP', type: 'File', modules: ['eligibility'] },
  { name: 'Payments Export', type: 'Export', modules: ['familyhub'] },
];

export function buildDxRequirements(moduleIds: ModuleId[]): DxItem[] {
  return DX_TEMPLATES.filter((t) => t.modules === 'all' || t.modules.some((m) => moduleIds.includes(m))).map((t, i) => ({
    id: `dx-${i + 1}`,
    name: t.name,
    type: t.type,
    required: true,
    configStatus: 'Pending',
    configRevision: 0,
    verifyStatus: 'Not Verified',
    verifiedRevision: null,
    verifiedBy: null,
    verifiedAt: null,
    runs: [],
    lastActivityAt: null,
  }));
}

export function latestRun(item: DxItem): DxRun | null {
  return item.runs.length ? [...item.runs].sort((a, b) => b.at.localeCompare(a.at))[0] : null;
}

/** Verified status is only honest if no config change or failed run came after it (UI-13 Reverification). */
export function effectiveVerifyStatus(item: DxItem): { status: DxItem['verifyStatus']; reason: string | null } {
  if (item.verifyStatus !== 'Verified') return { status: 'Not Verified', reason: null };
  if (item.verifiedRevision !== item.configRevision) {
    return { status: 'Not Verified', reason: 'The configuration changed after it was verified. Verify again.' };
  }
  const run = latestRun(item);
  if (run && run.outcome === 'Failed') {
    return { status: 'Not Verified', reason: 'A later import run failed. Verify again once it succeeds.' };
  }
  return { status: 'Verified', reason: null };
}

/** Why Verify is unavailable, or null when it is allowed. Created/enabled/configured alone is never enough. */
export function verifyBlocker(item: DxItem): string | null {
  if (item.configStatus !== 'Configured') return 'The import must be Configured (saved and valid) first.';
  const run = latestRun(item);
  if (!run) return 'No import run found. Run the import and review the result first.';
  if (run.outcome !== 'Success') return 'The latest run failed. A successful run is required as evidence.';
  return null;
}

export function dxPhase(r: OnboardingRecord): DxPhase {
  const required = r.dataExchange.items.filter((i) => i.required);
  if (required.length === 0) return 'Not Applicable';
  if (r.dataExchange.completedAt) return 'Complete';
  const started = required.some((i) => i.configStatus !== 'Pending' || i.verifyStatus === 'Verified');
  return started ? 'In Progress' : 'Not Started';
}

export function dxCompletionBlockers(r: OnboardingRecord): string[] {
  const blockers: string[] = [];
  for (const i of r.dataExchange.items.filter((x) => x.required)) {
    if (i.configStatus !== 'Configured') blockers.push(`${i.name}: not configured`);
    else if (effectiveVerifyStatus(i).status !== 'Verified') blockers.push(`${i.name}: not verified`);
  }
  return blockers;
}

export function dxCounts(r: OnboardingRecord) {
  const required = r.dataExchange.items.filter((i) => i.required);
  return {
    required: required.length,
    configured: required.filter((i) => i.configStatus === 'Configured').length,
    verified: required.filter((i) => effectiveVerifyStatus(i).status === 'Verified').length,
    failed: required.filter((i) => latestRun(i)?.outcome === 'Failed').length,
  };
}

/** True once the import has been run successfully at least once (the "has it ever worked" check). */
export function hasSuccessfulRun(item: DxItem): boolean {
  return item.runs.some((r) => r.outcome === 'Success');
}

export type ImportStage = 'Not configured' | 'Configured' | 'Ran successfully';

/**
 * Where one import is in the real flow: created but not configured -> configured (cloned, or built by hand) ->
 * ran successfully. "Verified" is a separate sign-off and is not part of this.
 */
export function importStage(item: DxItem): ImportStage {
  if (item.configStatus !== 'Configured') return 'Not configured';
  return hasSuccessfulRun(item) ? 'Ran successfully' : 'Configured';
}
