/**
 * Step 6 (baseline and target) and step 7 (success requirement) rules for the guided setup (NXT-78516, BRD §5.5,
 * §6.2, §7.2). Pure: parsing, validation, explicit helper wording, and the baseline period the user chose.
 */

import { getKpiDefinition } from '../../../constants/kpiDefinitions';
import { addDays, diffDays, type IsoDate } from '../../../utils/dateOnly';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import { DEMO_TODAY } from '../data/goalsCalendar';
import { getHistoricalValue, getSchoolYearRange, isRecorded, monthsOfSchoolYear } from '../data/goalHistory';
import type { BaselineValue, Cadence, GoalBaseline, GoalMeasure, GoalScope, MeasureUnit, SchoolYear, TargetCondition } from '../types';
import { formatGoalAmount, formatGoalDateRange, formatGoalMonthDay, formatGoalTarget, formatGoalValue } from '../ui/goalFormat';
import { getCalendarIntervals, countOperatingDays } from './setupCalendar';

// ─── Target ───────────────────────────────────────────────────────────────────

export type TargetKind = 'atLeast' | 'atMost' | 'range';

/** Default condition from the KPI's direction (higher → At least, lower → At most, none → nothing). */
export function defaultTargetKind(kpi: ComparisonKpiKey | null): TargetKind | null {
  if (!kpi) return null;
  const dir = getKpiDefinition(kpi).favorableDirection;
  if (kpi === 'Waste') return 'atMost';
  return dir === 'higher' ? 'atLeast' : dir === 'lower' ? 'atMost' : null;
}

/** "1,000", "$1,000", "30%", " 29.5 " → number; anything else → null. */
export function parseTargetNumber(text: string): number | null {
  const cleaned = text.replace(/[$,%\s]/g, '');
  if (cleaned === '' || !/^-?\d*\.?\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Limits by unit (§5.5): 0–100 for %, ≥ 0 for $, counts and days, > 0 for MPLH. */
export function checkUnitLimits(value: number, unit: MeasureUnit): string | null {
  if (unit === 'percent' && (value < 0 || value > 100)) return 'Enter a percentage from 0 to 100.';
  if (unit === 'mplh' && value <= 0) return 'Enter a number greater than 0.';
  if (value < 0) return 'Enter a number of 0 or more.';
  return null;
}

export interface TargetInputs {
  targetKind: TargetKind | null;
  targetValue: string;
  targetMin: string;
  targetMax: string;
}

export type TargetErrors = Partial<Record<'targetKind' | 'targetValue' | 'targetMin' | 'targetMax', string>>;

export function validateTarget(t: TargetInputs, unit: MeasureUnit): TargetErrors {
  const e: TargetErrors = {};
  if (!t.targetKind) {
    e.targetKind = 'Choose At least, At most or Within a range.';
    return e;
  }
  const check = (text: string, field: 'targetValue' | 'targetMin' | 'targetMax') => {
    if (text.trim() === '') e[field] = 'Enter a target.';
    else {
      const n = parseTargetNumber(text);
      if (n === null) e[field] = 'Enter a number.';
      else {
        const limit = checkUnitLimits(n, unit);
        if (limit) e[field] = limit;
      }
    }
  };
  if (t.targetKind === 'range') {
    check(t.targetMin, 'targetMin');
    check(t.targetMax, 'targetMax');
    const lo = parseTargetNumber(t.targetMin);
    const hi = parseTargetNumber(t.targetMax);
    if (!e.targetMin && !e.targetMax && lo !== null && hi !== null && lo > hi) e.targetMax = 'The lower bound must be at or below the upper bound.';
  } else check(t.targetValue, 'targetValue');
  return e;
}

/** The target condition the inputs describe (values null while unentered or invalid). */
export function getTargetCondition(t: TargetInputs): TargetCondition | null {
  if (!t.targetKind) return null;
  if (t.targetKind === 'range') return { kind: 'range', min: parseTargetNumber(t.targetMin), max: parseTargetNumber(t.targetMax) };
  return { kind: t.targetKind, value: parseTargetNumber(t.targetValue) };
}

const MINUS = '−';
const signed = (n: number, text: string) => `${n > 0 ? '+' : n < 0 ? MINUS : ''}${text}`;

/**
 * Explicit comparison to the baseline (§5.5): percentage points for %, amounts and relative % for $ and counts.
 * "+0.6 pts from 29.4% to 30%", "+$60 per week (+6.4%)", "+0.20 from 15.80 to 16.00". Never an ambiguous "increase by 2%".
 */
export function getTargetHelper(baseline: number | null, target: TargetCondition | null, unit: MeasureUnit, perInterval = ''): string | null {
  if (baseline === null || !target) return null;
  if (target.kind === 'range') {
    if (target.min === null || target.max === null) return null;
    const start = `Your starting point (${formatGoalValue(baseline, unit)})`;
    if (baseline > target.max) return `${start} is ${formatGoalAmount(baseline - target.max, unit)} above the band.`;
    if (baseline < target.min) return `${start} is ${formatGoalAmount(target.min - baseline, unit)} below the band.`;
    return `${start} is inside the band.`;
  }
  if (target.value === null) return null;
  const diff = Number((target.value - baseline).toFixed(4));
  if (diff === 0) return 'Same as your starting point.';
  if (unit === 'dollars' || unit === 'count') {
    const pct = baseline === 0 ? null : (diff / baseline) * 100;
    return `${signed(diff, formatGoalAmount(diff, unit))}${perInterval}${pct === null ? '' : ` (${signed(pct, `${Math.abs(pct).toFixed(1)}%`)})`}`;
  }
  return `${signed(diff, formatGoalAmount(diff, unit))} from ${formatGoalValue(baseline, unit)} to ${formatGoalTarget(target.value, unit)}`;
}

/**
 * Individual goals (Phase 9 review): where the sites start against the target, under the value input.
 * "Sites start between 57.2% and 63.1%; 2 sites start below 60%."
 */
export function getSiteStartHelper(values: ReadonlyArray<number | null>, target: TargetCondition | null, unit: MeasureUnit): string | null {
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return null;
  const lo = Math.min(...known);
  const hi = Math.max(...known);
  const start = `Sites start between ${formatGoalValue(lo, unit)} and ${formatGoalValue(hi, unit)}`;
  const sites = (n: number) => `${n} ${n === 1 ? 'site starts' : 'sites start'}`;
  if (!target) return `${start}.`;
  if (target.kind === 'range') {
    if (target.min === null || target.max === null) return `${start}.`;
    const outside = known.filter(v => v < (target.min as number) || v > (target.max as number)).length;
    return outside ? `${start}; ${sites(outside)} outside the band.` : `${start}; all start inside the band.`;
  }
  if (target.value === null) return `${start}.`;
  const t = formatGoalTarget(target.value, unit);
  const short = target.kind === 'atLeast' ? known.filter(v => v < (target.value as number)).length : known.filter(v => v > (target.value as number)).length;
  const side = target.kind === 'atLeast' ? 'below' : 'above';
  return short ? `${start}; ${sites(short)} ${side} ${t}.` : `${start}; none start ${side} ${t}.`;
}

/**
 * Compact change from a site's baseline to its own target, for the per-site target table (Phase 10 review):
 * "+1.2 pts" for percentages, "+$60 (+6.4%)" for dollars and counts, "+0.20" otherwise. null without both values.
 */
export function getTargetDelta(baseline: number | null, target: number | null, unit: MeasureUnit): string | null {
  if (baseline === null || target === null) return null;
  const diff = Number((target - baseline).toFixed(4));
  if (diff === 0) return 'Same as baseline';
  const sign = (n: number, t: string) => `${n > 0 ? '+' : MINUS}${t}`;
  if (unit === 'percent') return sign(diff, `${Math.abs(diff).toFixed(1)} pts`);
  if ((unit === 'dollars' || unit === 'count') && baseline !== 0) {
    const pct = (diff / baseline) * 100;
    return `${sign(diff, formatGoalAmount(diff, unit))} (${sign(pct, `${Math.abs(pct).toFixed(1)}%`)})`;
  }
  return sign(diff, formatGoalAmount(diff, unit));
}

/**
 * Per-site targets (Phase 10 review): where the sites start against their own targets.
 * "Sites start between 57.2% and 63.1%; 2 sites start below their targets."
 */
export function getSiteTargetsStartHelper(rows: ReadonlyArray<{ baseline: number | null; target: TargetCondition | null }>, unit: MeasureUnit): string | null {
  const known = rows.filter((r): r is { baseline: number; target: TargetCondition | null } => r.baseline !== null);
  if (known.length < 2) return null;
  const vals = known.map(r => r.baseline);
  const start = `Sites start between ${formatGoalValue(Math.min(...vals), unit)} and ${formatGoalValue(Math.max(...vals), unit)}`;
  const judged = known.filter(r => r.target && (r.target.kind === 'range' ? r.target.min !== null && r.target.max !== null : r.target.value !== null));
  if (judged.length === 0) return `${start}.`;
  const short = judged.filter(r => {
    const t = r.target as TargetCondition;
    if (t.kind === 'atLeast') return r.baseline < (t.value as number);
    if (t.kind === 'atMost') return r.baseline > (t.value as number);
    return r.baseline < (t.min as number) || r.baseline > (t.max as number);
  }).length;
  const t0 = judged[0].target as TargetCondition;
  const where = t0.kind === 'atLeast' ? 'below' : t0.kind === 'atMost' ? 'above' : 'outside';
  if (!short) return `${start}; every site already starts ${t0.kind === 'range' ? 'inside its band' : `at or ${t0.kind === 'atLeast' ? 'above' : 'below'} its target`}.`;
  return `${start}; ${short} ${short === 1 ? 'site starts' : 'sites start'} ${where} ${t0.kind === 'range' ? (short === 1 ? 'its band' : 'their bands') : short === 1 ? 'its target' : 'their targets'}.`;
}

/** Soft note (not an error) when the target is worse than the baseline in the KPI's direction. */
export function getTargetDirectionNote(kpi: ComparisonKpiKey | null, baseline: number | null, target: TargetCondition | null): string | null {
  if (!kpi || baseline === null || !target || target.kind === 'range' || target.value === null) return null;
  const dir = kpi === 'Waste' ? 'lower' : getKpiDefinition(kpi).favorableDirection;
  if (dir === 'higher' && target.value < baseline) return 'This target is below your starting point.';
  if (dir === 'lower' && target.value > baseline) return 'This target is above your starting point.';
  return null;
}

// ─── Success requirement (step 7) ─────────────────────────────────────────────

/** The percentage must be a whole number from 1 to 100. */
export function validateRequirementPercent(text: string): string | null {
  if (!/^\d+$/.test(text.trim())) return 'Enter a whole number from 1 to 100.';
  const n = Number(text);
  return n >= 1 && n <= 100 ? null : 'Enter a whole number from 1 to 100.';
}

/** "= 15 of 18 eligible weeks": eligible intervals exclude those with no operating days; required rounds up. */
export function getRequirementCount(cadence: Cadence, start: IsoDate, end: IsoDate, schoolYear: SchoolYear, percent: number | null): { eligible: number; required: number } {
  const eligible = getCalendarIntervals(cadence, start, end, schoolYear).filter(i => countOperatingDays(i.start, i.end, schoolYear) > 0).length;
  return { eligible, required: percent === null ? eligible : Math.ceil((eligible * percent) / 100) };
}

/**
 * When a percentage rounds up to every eligible interval (80% of 4 quarters = 3.2 → all 4), it means the same as
 * "Every …"; say so and suggest the highest percentage that allows one miss (75% = 3 of 4). null otherwise.
 */
export function getRequirementRoundingNote(eligible: number, percent: number | null, noun: string): string | null {
  if (percent === null || percent >= 100 || eligible < 2) return null;
  if (Math.ceil((eligible * percent) / 100) < eligible) return null;
  const nouns = `${noun}s`;
  const allowOneMiss = Math.floor((100 * (eligible - 1)) / eligible);
  return `With ${eligible} eligible ${nouns}, ${percent}% rounds up to all ${eligible}, the same as Every ${noun}. To allow one miss, use ${allowOneMiss}% (${eligible - 1} of ${eligible}).`;
}

// ─── Baseline (step 6) ────────────────────────────────────────────────────────

export type BaselinePeriodKind = 'lastYear' | 'sameDates' | 'thisYearToDate' | 'custom';

export const BASELINE_PERIOD_LABELS: Record<BaselinePeriodKind, string> = {
  lastYear: 'Last school year',
  sameDates: 'Same dates last year',
  thisYearToDate: 'This school year to date',
  custom: 'Custom period',
};

export interface BaselineRequest {
  kpi: ComparisonKpiKey;
  measure: GoalMeasure;
  siteIds: number[];
  scope: GoalScope | null;
  goalYear: SchoolYear;
  goalDates: { start: IsoDate; end: IsoDate } | null;
  /** Recurring cadence: totals show a per-interval baseline ("$940 per week"). */
  cadence: Cadence | null;
  /** Final results over a window (not an endpoint): totals compare against a window of the same length. */
  measurementWindow?: { start: IsoDate; end: IsoDate } | null;
  period: BaselinePeriodKind;
  customStart: IsoDate | null;
  customEnd: IsoDate | null;
}

export interface BaselineResult {
  status: 'available' | 'unavailable';
  /** The period actually used (after any fallback). */
  period: BaselinePeriodKind;
  periodLabel: string;
  start: IsoDate | null;
  end: IsoDate | null;
  /** Combined or single site. null for individual goals (see siteValues) or when unavailable. */
  value: number | null;
  siteValues: BaselineValue[];
  /** "Last school year isn't available, so this year to date is used." */
  note: string | null;
  /** " per week" for recurring totals. */
  perInterval: string;
  reason: string | null;
}

/** The dates a baseline period covers, or null when there is nothing recorded for it yet. */
export function resolveBaselinePeriod(
  r: BaselineRequest,
  kind: BaselinePeriodKind,
  today: IsoDate = DEMO_TODAY,
): { start: IsoDate; end: IsoDate; label: string; note?: string } | null {
  if (kind === 'lastYear') {
    const sy = getSchoolYearRange(r.goalYear - 1);
    if (!sy || sy.start >= today) return null;
    if (sy.end < today) return { start: sy.start, end: sy.end, label: sy.label };
    // A future-year goal (Phase 9 review): last school year is still running, so it's used to date.
    const through = addDays(today, -1);
    return {
      start: sy.start,
      end: through,
      label: `${sy.label} to date`,
      note: `${sy.label} is still in progress; results through ${formatGoalMonthDay(through)} are used.`,
    };
  }
  if (kind === 'sameDates') {
    if (!r.goalDates) return null;
    // 364 days keeps the weekdays aligned (Aug 17, 2026 → Aug 18, 2025).
    const start = addDays(r.goalDates.start, -364);
    const end = addDays(r.goalDates.end, -364);
    if (end >= today) return null;
    const sy = getSchoolYearRange(r.goalYear - 1);
    return { start, end, label: `${r.cadence === 'weekly' ? 'same weeks' : 'same dates'}, ${sy?.label ?? 'last year'}` };
  }
  if (kind === 'thisYearToDate') {
    const recorded = monthsOfSchoolYear(r.goalYear).filter(m => isRecorded(m, today));
    if (recorded.length === 0) return null;
    const sy = getSchoolYearRange(r.goalYear);
    return { start: recorded[0].start, end: recorded[recorded.length - 1].end, label: `${sy?.label ?? ''} to date` };
  }
  if (!r.customStart || !r.customEnd || r.customStart > r.customEnd || r.customEnd >= today) return null;
  return { start: r.customStart, end: r.customEnd, label: formatGoalDateRange(r.customStart, r.customEnd) };
}

/** Totals checked every interval are shown per interval; everything else as one value for the period. */
function valueFor(r: BaselineRequest, siteIds: number[], start: IsoDate, end: IsoDate): number | null {
  const perInterval = r.cadence !== null && r.measure.aggregation === 'total';
  if (!perInterval || r.cadence === 'weekly') return getHistoricalValue(r.kpi, r.measure, siteIds, start, end, perInterval);
  const total = getHistoricalValue(r.kpi, r.measure, siteIds, start, end, false);
  const year = r.goalYear - 1;
  const n = getCalendarIntervals(r.cadence as Cadence, start, end, year).filter(i => countOperatingDays(i.start, i.end, year) > 0).length;
  return total === null || n === 0 ? null : Math.round(total / n);
}

/**
 * A final cumulative total (Revenue, A La Carte, Reimbursement, Meals, MEQs, Waste $) is only comparable with a total
 * over the same number of days (Phase 10 review): its baseline is the same window a year earlier (52 weeks, so the
 * weekdays line up), or a custom period of the same length. "This school year to date" never applies, and there's
 * no fallback to it: without a same-length window the baseline is Unavailable.
 */
export function isSameLengthBaseline(r: Pick<BaselineRequest, 'measure' | 'measurementWindow'>): boolean {
  return r.measure.aggregation === 'total' && !!r.measurementWindow;
}

function resolveSameLengthPeriod(r: BaselineRequest, kind: BaselinePeriodKind, today: IsoDate): { range: { start: IsoDate; end: IsoDate; label: string } | null; reason: string } {
  const w = r.measurementWindow as { start: IsoDate; end: IsoDate };
  const days = diffDays(w.start, w.end) + 1;
  if (kind === 'thisYearToDate') {
    return { range: null, reason: `A total needs a period as long as the measurement window (${days} days), so this year to date can't be used.` };
  }
  if (kind === 'custom') {
    if (!r.customStart || !r.customEnd || r.customStart > r.customEnd || r.customEnd >= today) return { range: null, reason: 'Choose a period that has already ended.' };
    if (diffDays(r.customStart, r.customEnd) + 1 !== days) return { range: null, reason: `Choose a period of ${days} days, the same length as the measurement window.` };
    return { range: { start: r.customStart, end: r.customEnd, label: formatGoalDateRange(r.customStart, r.customEnd) }, reason: '' };
  }
  // Last school year and Same dates last year: the same window, 52 weeks earlier.
  const start = addDays(w.start, -364);
  const end = addDays(w.end, -364);
  if (end >= today) return { range: null, reason: `The same ${days} days last year (${formatGoalDateRange(start, end)}) aren't recorded yet.` };
  const sy = getSchoolYearRange(r.goalYear - 1);
  const label = sy && sy.start === start && sy.end === end ? sy.label : `same dates, ${sy?.label ?? 'last year'}`;
  return { range: { start, end, label }, reason: '' };
}

/** The baseline for the chosen period, falling back from last school year to this year to date (§6.2). Never 0 for no data. */
export function computeBaseline(r: BaselineRequest, today: IsoDate = DEMO_TODAY): BaselineResult {
  const perInterval = r.cadence !== null && r.measure.aggregation === 'total' ? ` per ${r.cadence === 'weekly' ? 'week' : r.cadence === 'daily' ? 'day' : r.cadence === 'monthly' ? 'month' : r.cadence === 'quarterly' ? 'quarter' : 'semester'}` : '';
  let kind = r.period;
  const sameLength = isSameLengthBaseline(r) ? resolveSameLengthPeriod(r, kind, today) : null;
  let range: { start: IsoDate; end: IsoDate; label: string; note?: string } | null = sameLength ? sameLength.range : resolveBaselinePeriod(r, kind, today);
  let note: string | null = range?.note ?? null;
  // To date is a fallback for rates, ratios and per-interval averages only, never for a final total.
  if (!range && kind === 'lastYear' && !sameLength) {
    range = resolveBaselinePeriod(r, 'thisYearToDate', today);
    if (range) {
      kind = 'thisYearToDate';
      note = "Last school year isn't available, so this year to date is used.";
    }
  }
  const unavailable = (reason: string): BaselineResult => ({
    status: 'unavailable',
    period: kind,
    periodLabel: range?.label ?? BASELINE_PERIOD_LABELS[r.period],
    start: range?.start ?? null,
    end: range?.end ?? null,
    value: null,
    siteValues: [],
    note,
    perInterval,
    reason,
  });
  if (!range) {
    if (sameLength) return unavailable(sameLength.reason);
    return unavailable(r.period === 'custom' ? 'Choose a period that has already ended.' : 'No results are recorded for these sites in last school year or this year to date.');
  }
  if (r.scope === 'individual' && r.siteIds.length > 1) {
    const siteValues = r.siteIds.map(id => ({ siteId: id, value: valueFor(r, [id], range.start, range.end) }));
    if (siteValues.every(v => v.value === null)) return unavailable('No results are recorded for these sites in this period.');
    return { status: 'available', period: kind, periodLabel: range.label, start: range.start, end: range.end, value: null, siteValues, note, perInterval, reason: null };
  }
  const value = valueFor(r, r.siteIds, range.start, range.end);
  if (value === null) return unavailable('No results are recorded for these sites in this period.');
  return { status: 'available', period: kind, periodLabel: range.label, start: range.start, end: range.end, value, siteValues: [], note, perInterval, reason: null };
}

/** The baseline saved on the goal (captured when activated). */
export function toGoalBaseline(result: BaselineResult, capturedAt: string): GoalBaseline {
  if (result.status === 'unavailable') return { status: 'unavailable', periodLabel: result.periodLabel, reason: result.reason ?? 'No results are recorded yet.' };
  const values = result.siteValues.length ? result.siteValues : [{ siteId: null, value: result.value }];
  return { status: 'available', values, periodLabel: result.periodLabel, capturedAt };
}

