/**
 * Calendar facts for the guided setup (NXT-78516, BRD §6.1, §7.1–7.2): date presets, the cadences that fit a
 * goal period, and a preview of the intervals a cadence produces ("18 weeks · 2 short weeks will have
 * prorated targets"). These describe the calendar the user is choosing; they never calculate goal results.
 * PROTOTYPE: closures come from goalsCalendar (only SY 2026–27 is known); production uses the district calendar.
 */

import { addDays, diffDays, getDateParts, getWeekday, startOfWeek, toIsoDate, type IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY, GOALS_CLOSURES, getGoalsSchoolYear } from '../data/goalsCalendar';
import type { Cadence, SchoolYear } from '../types';
import { cadenceNoun, formatGoalDateRange } from '../ui/goalFormat';

// ─── Date presets (§6.1) ──────────────────────────────────────────────────────

export type DatePresetId = 'fullYear' | 'firstSemester' | 'secondSemester' | 'restOfYear' | 'nextMonth' | 'custom';

export interface DatePreset {
  id: Exclude<DatePresetId, 'custom'>;
  /** Saved as the goal's smartDateLabel. */
  label: string;
  start: IsoDate;
  end: IsoDate;
}

export const DATE_PRESET_LABELS: Record<DatePresetId, string> = {
  fullYear: 'Full school year',
  firstSemester: 'First semester',
  secondSemester: 'Second semester',
  restOfYear: 'Rest of this school year',
  nextMonth: 'Next month',
  custom: 'Custom',
};

function lastDayOfMonth(year: number, month: number): IsoDate {
  return toIsoDate(year, month + 1, 0);
}

/**
 * The presets that apply to a school year, with their resolved dates. "Rest of this school year" and
 * "Next month" are relative to today, so they only appear when they fall inside the year.
 */
export function getDatePresets(schoolYear: SchoolYear, today: IsoDate = DEMO_TODAY): DatePreset[] {
  const sy = getGoalsSchoolYear(schoolYear);
  if (!sy) return [];
  const presets: DatePreset[] = [
    { id: 'fullYear', label: DATE_PRESET_LABELS.fullYear, start: sy.start, end: sy.end },
    { id: 'firstSemester', label: DATE_PRESET_LABELS.firstSemester, start: sy.start, end: sy.firstSemesterEnd },
    { id: 'secondSemester', label: DATE_PRESET_LABELS.secondSemester, start: sy.secondSemesterStart, end: sy.end },
  ];
  if (today >= sy.start && today < sy.end) presets.push({ id: 'restOfYear', label: DATE_PRESET_LABELS.restOfYear, start: today, end: sy.end });
  const { year, month } = getDateParts(today);
  const nextStart = toIsoDate(year, month + 1, 1);
  const nextEnd = lastDayOfMonth(getDateParts(nextStart).year, getDateParts(nextStart).month);
  if (nextStart >= sy.start && nextStart <= sy.end) {
    presets.push({ id: 'nextMonth', label: DATE_PRESET_LABELS.nextMonth, start: nextStart, end: nextEnd > sy.end ? sy.end : nextEnd });
  }
  return presets;
}

// ─── Operating days and intervals ─────────────────────────────────────────────

export interface CalendarInterval {
  start: IsoDate;
  end: IsoDate;
}

function isClosed(date: IsoDate, schoolYear: SchoolYear): boolean {
  return (GOALS_CLOSURES[schoolYear] ?? []).some(c => date >= c.start && date <= c.end);
}

/** Weekdays in [start, end] that aren't closures. */
export function countOperatingDays(start: IsoDate, end: IsoDate, schoolYear: SchoolYear): number {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = getWeekday(d);
    if (wd !== 0 && wd !== 6 && !isClosed(d, schoolYear)) n += 1;
  }
  return n;
}

function countWeekdays(start: IsoDate, end: IsoDate): number {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (getWeekday(d) !== 0 && getWeekday(d) !== 6) n += 1;
  return n;
}

const clip = (i: CalendarInterval, start: IsoDate, end: IsoDate): CalendarInterval => ({ start: i.start < start ? start : i.start, end: i.end > end ? end : i.end });

/** The intervals a cadence divides the goal period into, clipped to the goal dates. */
export function getCalendarIntervals(cadence: Cadence, start: IsoDate, end: IsoDate, schoolYear: SchoolYear): CalendarInterval[] {
  const out: CalendarInterval[] = [];
  if (cadence === 'daily') {
    for (let d = start; d <= end; d = addDays(d, 1)) if (getWeekday(d) !== 0 && getWeekday(d) !== 6) out.push({ start: d, end: d });
    return out;
  }
  if (cadence === 'weekly') {
    for (let w = startOfWeek(start); w <= end; w = addDays(w, 7)) out.push(clip({ start: w, end: addDays(w, 6) }, start, end));
    return out;
  }
  if (cadence === 'semester') {
    const sy = getGoalsSchoolYear(schoolYear);
    if (!sy) return [{ start, end }];
    return [
      { start: sy.start, end: sy.firstSemesterEnd },
      { start: sy.secondSemesterStart, end: sy.end },
    ]
      .filter(i => i.end >= start && i.start <= end)
      .map(i => clip(i, start, end));
  }
  // Monthly and quarterly: calendar months, or quarters Jul–Sep, Oct–Dec, Jan–Mar, Apr–Jun.
  const months = cadence === 'monthly' ? 1 : 3;
  let { year, month } = getDateParts(start);
  if (cadence === 'quarterly') month = Math.floor((month - 1) / 3) * 3 + 1;
  for (let s = toIsoDate(year, month, 1); s <= end; ) {
    const e = lastDayOfMonth(getDateParts(s).year, getDateParts(s).month + months - 1);
    out.push(clip({ start: s, end: e }, start, end));
    ({ year, month } = getDateParts(s));
    s = toIsoDate(year, month + months, 1);
  }
  return out;
}

// ─── Cadences that fit (§7.1) ─────────────────────────────────────────────────

export const CADENCE_OPTIONS: ReadonlyArray<{ cadence: Cadence; label: string; minDays: number }> = [
  { cadence: 'daily', label: 'Daily', minDays: 1 },
  { cadence: 'weekly', label: 'Weekly', minDays: 7 },
  { cadence: 'monthly', label: 'Monthly', minDays: 28 },
  { cadence: 'quarterly', label: 'Quarterly', minDays: 84 },
  { cadence: 'semester', label: 'Each semester', minDays: 120 },
];

/** Cadences no longer than the goal period (§7.1: hide cadences longer than the goal). */
export function getFittingCadences(start: IsoDate, end: IsoDate): Cadence[] {
  const days = diffDays(start, end) + 1;
  return CADENCE_OPTIONS.filter(o => days >= o.minDays).map(o => o.cadence);
}

export function cadenceFits(cadence: Cadence, start: IsoDate, end: IsoDate): boolean {
  return getFittingCadences(start, end).includes(cadence);
}

export interface CadencePreview {
  count: number;
  /** Intervals with no operating days; they don't count. */
  excluded: number;
  /** Intervals shortened by closures; totals get prorated targets for them. */
  short: number;
  /** "18 weeks · 2 short weeks will have prorated targets". */
  text: string;
}

/** What a cadence produces from the calendar (§7.2). The prorated note is for totals only. */
export function previewCadence(cadence: Cadence, start: IsoDate, end: IsoDate, schoolYear: SchoolYear, isTotal: boolean): CadencePreview {
  const intervals = getCalendarIntervals(cadence, start, end, schoolYear);
  let excluded = 0;
  let short = 0;
  for (const i of intervals) {
    const open = countOperatingDays(i.start, i.end, schoolYear);
    if (open === 0) excluded += 1;
    else if (open < countWeekdays(i.start, i.end)) short += 1;
  }
  const noun = cadenceNoun(cadence);
  const many = (n: number) => (n === 1 ? noun : `${noun}s`);
  const parts = [`${intervals.length} ${many(intervals.length)}`];
  if (excluded) parts.push(`${excluded} with no operating days won't count`);
  if (isTotal && short && cadence !== 'daily') parts.push(`${short} short ${many(short)} will have prorated targets`);
  return { count: intervals.length, excluded, short, text: parts.join(' · ') };
}

// ─── Final-result windows (§7.1) ──────────────────────────────────────────────

export type FinalWindowOption = 'goal' | 'lastMonth' | 'custom' | 'endpoint';

/** The last calendar month of the goal, clipped to its start. */
export function getLastMonthWindow(start: IsoDate, end: IsoDate): CalendarInterval {
  const { year, month } = getDateParts(end);
  const first = toIsoDate(year, month, 1);
  return { start: first < start ? start : first, end };
}

export const describeRange = (i: CalendarInterval) => formatGoalDateRange(i.start, i.end);
