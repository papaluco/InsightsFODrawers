// "Run due schedules now": the prototype's stand-in for the background job (plan 9.2). It finds the schedules that are due on
// the demo clock, delivers each one as System, and moves each schedule to its next run. Pure orchestration; the caller passes
// the services in.

import { piiAccessFor, type Viewer } from '../access/access';
import { BACKGROUND_REGION_IDS, DEMO_DISTRICTS } from '../access/personas';
import type { Dictionary } from '../engine/dictionary';
import { nextOccurrence, isDue } from '../engine/schedule';
import type { DistrictCalendar } from '../engine/smartParameters';
import type { DeliveryDeps, DeliveryOutcome } from './deliver';
import { performDelivery } from './deliver';
import { draftFromReport } from './draft';
import type { Directory } from './recipients';
import type { DueSchedule } from '../service/distributionService';
import type { SavedReport } from '../service/reportsService';

export interface DueRunDeps {
  list: () => Promise<DueSchedule[]>;
  getReport: (id: string) => Promise<SavedReport>;
  directory: (regionId: number) => Promise<Directory>;
  delivery: DeliveryDeps;
  dict: Dictionary;
  calendars: DistrictCalendar[];
  now: Date;
}

export interface DueRunResult {
  checked: number;
  ran: Array<{ reportId: string; name: string; outcome: DeliveryOutcome }>;
}

const tzFor = (regionId: number) => DEMO_DISTRICTS.find((d) => d.regionId === regionId)?.timeZone ?? 'America/Chicago';

/** The districts a report runs for: its own, or every district for an all-districts report. */
export const reportRegionIds = (r: Pick<SavedReport, 'regionIds' | 'scopeLevel'>, fallback: number): number[] =>
  r.regionIds.length ? r.regionIds : r.scopeLevel === 'Global' ? [...DEMO_DISTRICTS.map((d) => d.regionId), ...BACKGROUND_REGION_IDS] : [fallback];

export async function runDueSchedules(viewer: Viewer, deps: DueRunDeps): Promise<DueRunResult> {
  const all = await deps.list();
  const result: DueRunResult = { checked: all.length, ran: [] };
  for (const s of all) {
    if (!s.schedule || !s.distribution?.enabled) continue;
    const region = s.regionIds[0] ?? viewer.regionId;
    const tz = tzFor(region);
    if (!isDue(s.schedule, deps.now, tz)) continue;
    const report = await deps.getReport(s.reportId);
    const calendar = deps.calendars.find((c) => c.regionId === region) ?? { regionId: region, timeZone: tz, schoolYears: [] };
    const next = s.schedule.kind === 'Once' ? null : nextOccurrence(s.schedule, deps.now, tz);
    const d = s.distribution;
    const outcome = await performDelivery(
      viewer,
      {
        source: { reportId: report.id, name: report.name, draft: draftFromReport(report, region), regionIds: reportRegionIds(report, region) },
        dict: deps.dict, calendar, timeZone: tz, now: deps.now,
        districtName: DEMO_DISTRICTS.find((x) => x.regionId === region)?.name ?? `District ${region}`,
        trigger: 'Scheduled', format: d.format, includeHeaders: d.includeHeaders, customFileName: d.customFileName, threshold: d.threshold,
        email: d.email, inbox: d.inbox, ftp: d.ftp, directory: await deps.directory(region), piiAccess: piiAccessFor(viewer),
        schedule: { reportId: report.id, nextRun: next ? next.toISOString() : null, keepEnabled: next !== null },
      },
      deps.delivery,
    );
    result.ran.push({ reportId: report.id, name: report.name, outcome });
  }
  return result;
}
