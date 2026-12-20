// Nightly validation (brief "Report health" item 4): compile every saved report and template without running it, store its health
// status and dependency index, and tell the owner of a report that has just turned Broken. A system job in production; in the prototype
// SC Admin's "Validate now" and "Run due schedules now" run it. Pure orchestration; the caller passes the services in.

import type { Dictionary } from '../engine/dictionary';
import { assessAll, type HealthResult, type ValidationInput } from '../engine/health';
import type { DistrictCalendar } from '../engine/smartParameters';

export interface ValidationDeps {
  list: () => Promise<ValidationInput[]>;
  save: (results: HealthResult[]) => Promise<{ changed: Array<{ id: string; name: string; before: string; after: string }>; checkedOn: string }>;
}

export interface ValidationSummary {
  checked: number;
  counts: Record<'Healthy' | 'Needs attention' | 'Broken', number>;
  changed: Array<{ id: string; name: string; before: string; after: string }>;
}

export async function runValidation(deps: ValidationDeps, dict: Dictionary, calendars: DistrictCalendar[], now: Date): Promise<ValidationSummary> {
  const inputs = await deps.list();
  const results = assessAll(inputs, dict, calendars, now);
  const saved = await deps.save(results);
  const counts = { Healthy: 0, 'Needs attention': 0, Broken: 0 };
  for (const r of results) counts[r.status] += 1;
  return { checked: results.length, counts, changed: saved.changed };
}

export const summaryText = (s: ValidationSummary): string =>
  `Checked ${s.checked} reports and templates: ${s.counts.Healthy} healthy, ${s.counts['Needs attention']} need attention, ${s.counts.Broken} broken` +
  (s.changed.length ? `. ${s.changed.length} changed status.` : '.');
