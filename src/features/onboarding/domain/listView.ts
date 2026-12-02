// Filtering, preset views and sorting for the merged Onboarding list (UI-01 + UI-14, NXT-78504 §3, NXT-78534).
import { checklistCounts } from './checklist';
import { attentionReasons } from './lifecycle';
import type { OnboardingRecord, RecordStatus } from './types';

export type PresetId = 'open' | 'inProgress' | 'attention' | 'awaitingReview' | 'completed' | 'archived' | 'all';

export const PRESETS: Array<{ id: PresetId; label: string; hint: string }> = [
  { id: 'open', label: 'All open', hint: 'Everything not Closed or Cancelled' },
  { id: 'inProgress', label: 'In progress', hint: 'Active records' },
  { id: 'attention', label: 'Needs attention', hint: 'Past due, failures, stale or re-review needed' },
  { id: 'awaitingReview', label: 'Awaiting review', hint: 'Checklist submitted, waiting for Customer Support' },
  { id: 'completed', label: 'Completed', hint: 'Completed, not yet closed' },
  { id: 'archived', label: 'Closed / Cancelled', hint: 'Read-only history' },
  { id: 'all', label: 'All records', hint: 'Including history' },
];

export interface ListFilters {
  preset: PresetId;
  search: string;
  status: RecordStatus | 'All';
  implementerId: string | 'All';
}

export const DEFAULT_FILTERS: ListFilters = { preset: 'open', search: '', status: 'All', implementerId: 'All' };

export type SortField = 'district' | 'leadImplementer' | 'status' | 'dueDate' | 'updatedAt';
export interface Sort {
  field: SortField;
  direction: 'asc' | 'desc';
}
/** Default: most recently updated first (NXT-78504 §2). */
export const DEFAULT_SORT: Sort = { field: 'updatedAt', direction: 'desc' };

export function matchesPreset(r: OnboardingRecord, preset: PresetId, now: string): boolean {
  switch (preset) {
    case 'open':
      return r.status !== 'Closed' && r.status !== 'Cancelled';
    case 'inProgress':
      return r.status === 'Active';
    case 'attention':
      return attentionReasons(r, now).length > 0;
    case 'awaitingReview':
      return (r.status === 'Draft' || r.status === 'Active') && checklistCounts(r).pending > 0;
    case 'completed':
      return r.status === 'Completed';
    case 'archived':
      return r.status === 'Closed' || r.status === 'Cancelled';
    default:
      return true;
  }
}

export function filterRecords(records: OnboardingRecord[], f: ListFilters, now: string): OnboardingRecord[] {
  const q = f.search.trim().toLowerCase();
  return records.filter(
    (r) =>
      matchesPreset(r, f.preset, now) &&
      (f.status === 'All' || r.status === f.status) &&
      (f.implementerId === 'All' || r.leadImplementerId === f.implementerId) &&
      (!q || r.districtName.toLowerCase().includes(q)),
  );
}

export function sortRecords(records: OnboardingRecord[], s: Sort): OnboardingRecord[] {
  const key = (r: OnboardingRecord): string =>
    s.field === 'district' ? r.districtName.toLowerCase()
    : s.field === 'leadImplementer' ? r.leadImplementerName.toLowerCase()
    : s.field === 'status' ? r.status
    : s.field === 'dueDate' ? r.dueDate
    : r.updatedAt;
  const dir = s.direction === 'asc' ? 1 : -1;
  return [...records].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) * dir);
}

export function presetCounts(records: OnboardingRecord[], now: string): Record<PresetId, number> {
  return Object.fromEntries(PRESETS.map((p) => [p.id, records.filter((r) => matchesPreset(r, p.id, now)).length])) as Record<PresetId, number>;
}
