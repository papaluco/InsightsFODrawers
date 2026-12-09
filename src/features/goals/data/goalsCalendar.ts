/**
 * Goals demo calendar (NXT-78508, goals spec §0).
 *
 * Every day count in the mock data and the timing labels ("Starts in 26 days",
 * "9 days remaining") is written against DEMO_TODAY. Production uses the real date
 * and the district's school calendar.
 */

import type { IsoDate } from '../../../utils/dateOnly';
import type { SchoolYear } from '../types';

/** Wednesday, December 9, 2026. Separate from Performance Comparison's DEMO_AS_OF_DATE. */
export const DEMO_TODAY: IsoDate = '2026-12-09';

export interface GoalsSchoolYear {
  schoolYear: SchoolYear;
  label: string;
  start: IsoDate;
  end: IsoDate;
  /** Semester boundaries, for the First / Second semester date presets (NXT-78516 §6.1). */
  firstSemesterEnd: IsoDate;
  secondSemesterStart: IsoDate;
}

/** The three school years the prototype shows. SY 2026–27 is current. */
export const GOALS_SCHOOL_YEARS: readonly GoalsSchoolYear[] = [
  { schoolYear: 2025, label: 'SY 2025–26', start: '2025-08-18', end: '2026-05-29', firstSemesterEnd: '2025-12-19', secondSemesterStart: '2026-01-05' },
  // First semester Aug 17 – Dec 18 and second Jan 4 – May 28 match the mock goals' "First/Second semester" dates.
  { schoolYear: 2026, label: 'SY 2026–27', start: '2026-08-17', end: '2027-05-28', firstSemesterEnd: '2026-12-18', secondSemesterStart: '2027-01-04' },
  // Dates not given in the spec; assumed to follow the same Monday–Friday pattern.
  { schoolYear: 2027, label: 'SY 2027–28', start: '2027-08-16', end: '2028-05-26', firstSemesterEnd: '2027-12-17', secondSemesterStart: '2028-01-03' },
];

export const CURRENT_SCHOOL_YEAR: SchoolYear = 2026;

export function getGoalsSchoolYear(schoolYear: SchoolYear): GoalsSchoolYear | undefined {
  return GOALS_SCHOOL_YEARS.find(y => y.schoolYear === schoolYear);
}

/**
 * SY 2026–27 calendar facts the mock data is written against (spec §0). Goal results never calculate
 * from them; the guided setup uses them only to preview how many intervals the chosen dates produce.
 *  - Labor Day Mon Sep 7, 2026: 4-day week
 *  - Thanksgiving week Nov 23–27, 2026: operating Mon–Tue only
 *  - Winter break Dec 21, 2026 – Jan 1, 2027: no operating days
 *  - Spring break Mar 15–19, 2027: no operating days
 */
export const SY_2026_27_CLOSURES: ReadonlyArray<{ label: string; start: IsoDate; end: IsoDate }> = [
  { label: 'Labor Day', start: '2026-09-07', end: '2026-09-07' },
  { label: 'Thanksgiving break', start: '2026-11-25', end: '2026-11-27' },
  { label: 'Winter break', start: '2026-12-21', end: '2027-01-01' },
  { label: 'Spring break', start: '2027-03-15', end: '2027-03-19' },
];

/**
 * Closures by school year, for the setup's interval preview. PROTOTYPE: only SY 2026–27's are known;
 * production reads the district's calendar.
 */
export const GOALS_CLOSURES: Record<SchoolYear, ReadonlyArray<{ label: string; start: IsoDate; end: IsoDate }>> = {
  2025: [],
  2026: SY_2026_27_CLOSURES,
  2027: [],
};
