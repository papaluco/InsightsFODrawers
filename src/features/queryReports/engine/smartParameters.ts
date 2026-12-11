// Smart parameters (brief: Smart parameters and cascading filters; decision 60; plan section 7).
// Date parameters resolve in the district's time zone and school-year calendar, against the demo clock.
// A date range is [start, end): UTC instants of local midnights, end exclusive, so it matches stored UTC timestamps.
// Weeks start on Monday (plan 9.2 default).

import smartFile from '../data/smartParameters.json';
import {
  addDays,
  calendarDateIso,
  compareDates,
  localDate,
  startOfLocalDay,
  toCalendarDate,
  type CalendarDate,
} from './demoClock';
import type { Meaning } from './dictionary';

export interface SchoolYear {
  label: string;
  start: string; // first day, YYYY-MM-DD
  end: string; // last day, YYYY-MM-DD
}

export interface DistrictCalendar {
  regionId: number;
  timeZone: string;
  schoolYears: SchoolYear[];
}

export interface SmartParameterDef {
  id: string;
  name: string;
  meaning: Meaning;
  resolvesTo: string;
}

export const SMART_PARAMETERS: SmartParameterDef[] = smartFile.parameters as SmartParameterDef[];

export type DateSmartId =
  | 'Today' | 'Yesterday' | 'ThisWeek' | 'LastWeek' | 'Last7Days' | 'Last30Days'
  | 'ThisMonth' | 'LastMonth' | 'ThisSchoolYear' | 'LastSchoolYear';

export interface ResolvedDateRange {
  id: DateSmartId;
  /** e.g. "Last week (Nov 30 – Dec 6, 2026)" */
  label: string;
  firstDay: string; // local calendar day, inclusive
  lastDay: string; // local calendar day, inclusive
  /** UTC instants, end exclusive */
  start: string;
  end: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (d: CalendarDate) => `${MONTHS[d.month - 1]} ${d.day}, ${d.year}`;

function range(id: DateSmartId, name: string, first: CalendarDate, last: CalendarDate, tz: string): ResolvedDateRange {
  return {
    id,
    label: compareDates(first, last) === 0 ? `${name} (${fmt(first)})` : `${name} (${fmt(first)} – ${fmt(last)})`,
    firstDay: calendarDateIso(first),
    lastDay: calendarDateIso(last),
    start: startOfLocalDay(first, tz).toISOString(),
    end: startOfLocalDay(addDays(last, 1), tz).toISOString(),
  };
}

/** The latest school year that has started by `today` (summer belongs to the year that just ended). */
export function currentSchoolYear(cal: DistrictCalendar, today: CalendarDate): SchoolYear | null {
  const started = [...cal.schoolYears]
    .filter((y) => compareDates(toCalendarDate(y.start), today) <= 0)
    .sort((a, b) => a.start.localeCompare(b.start));
  return started[started.length - 1] ?? null;
}

export function resolveDateParameter(id: DateSmartId, now: Date, cal: DistrictCalendar): ResolvedDateRange | null {
  const tz = cal.timeZone;
  const today = localDate(now, tz);
  const name = SMART_PARAMETERS.find((p) => p.id === id)?.name ?? id;
  // ISO weekday of today: Monday = 1. Computed from the calendar date so it is independent of the zone.
  const weekday = ((new Date(Date.UTC(today.year, today.month - 1, today.day)).getUTCDay() + 6) % 7) + 1;
  const monday = addDays(today, 1 - weekday);

  switch (id) {
    case 'Today':
      return range(id, name, today, today, tz);
    case 'Yesterday': {
      const y = addDays(today, -1);
      return range(id, name, y, y, tz);
    }
    case 'ThisWeek':
      return range(id, name, monday, today, tz);
    case 'LastWeek':
      return range(id, name, addDays(monday, -7), addDays(monday, -1), tz);
    case 'Last7Days':
      return range(id, name, addDays(today, -6), today, tz);
    case 'Last30Days':
      return range(id, name, addDays(today, -29), today, tz);
    case 'ThisMonth':
      return range(id, name, { ...today, day: 1 }, today, tz);
    case 'LastMonth': {
      const firstThis = { ...today, day: 1 };
      const lastPrev = addDays(firstThis, -1);
      return range(id, name, { ...lastPrev, day: 1 }, lastPrev, tz);
    }
    case 'ThisSchoolYear':
    case 'LastSchoolYear': {
      const sorted = [...cal.schoolYears].sort((a, b) => a.start.localeCompare(b.start));
      const current = currentSchoolYear(cal, today);
      if (!current) return null;
      const year = id === 'ThisSchoolYear' ? current : sorted[sorted.indexOf(current) - 1];
      if (!year) return null;
      return { ...range(id, `${name}: ${year.label}`, toCalendarDate(year.start), toCalendarDate(year.end), tz) };
    }
    default:
      return null;
  }
}

export const isDateSmartId = (id: string): id is DateSmartId =>
  ['Today', 'Yesterday', 'ThisWeek', 'LastWeek', 'Last7Days', 'Last30Days', 'ThisMonth', 'LastMonth', 'ThisSchoolYear', 'LastSchoolYear'].includes(id);

/** Site and Site type smart parameters resolve to a filter on the standard Site type category. */
export function siteTypeCategoryFor(id: string): 'ELEM' | 'MID' | 'HIGH' | null {
  if (id === 'AllElementarySites') return 'ELEM';
  if (id === 'AllMiddleSites') return 'MID';
  if (id === 'AllHighSites') return 'HIGH';
  return null;
}
