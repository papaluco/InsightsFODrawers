/**
 * Value and date formatting for Goals (NXT-78511). Pure functions: they format
 * precomputed values and never decide outcomes.
 *
 * Precision follows the app's KPI formatters (src/utils/kpiFormatters.ts) so Goals matches the
 * rest of Insights: values show percent to 1 dp ("29.4%", "30.0%"), MPLH to 2 dp ("16.40"),
 * days up to 1 dp; targets drop a trailing ".0" on percentages ("30%", "29.5%"), as formatKpiTarget does.
 * Formatting is by the goal's measure unit, not the KPI, because a goal's measure can differ from
 * the KPI's dashboard format (Waste as a percentage).
 */

import { getDateParts, type IsoDate } from '../../../utils/dateOnly';
import { formatCount, formatCurrency, formatDays, formatMplh, formatPercent } from '../../../utils/kpiFormatters';
import type { Cadence, MeasureUnit } from '../types';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** An actual or baseline in the measure's units: "29.4%", "$1,000", "1,236,410", "16.40", "12.1 days". */
export function formatGoalValue(value: number, unit: MeasureUnit): string {
  switch (unit) {
    case 'percent':
      return formatPercent(value);
    case 'dollars':
      return formatCurrency(value);
    case 'count':
      return formatCount(value);
    case 'mplh':
      return formatMplh(value);
    case 'days':
      return formatDays(value);
  }
}

/** A target value: like formatGoalValue, but percentages drop a trailing ".0" ("30%", "29.5%"). */
export function formatGoalTarget(value: number, unit: MeasureUnit): string {
  return unit === 'percent' ? formatPercent(value, { trimZeros: true }) : formatGoalValue(value, unit);
}

/** A target band: "10–14 days", "28–32%", "$900–$1,100". */
export function formatGoalRange(min: number, max: number, unit: MeasureUnit): string {
  switch (unit) {
    case 'percent':
      return `${formatPercent(min, { trimZeros: true }).replace('%', '')}–${formatPercent(max, { trimZeros: true })}`;
    case 'days':
      return `${formatDays(min).replace(/ days?$/, '')}–${formatDays(max)}`;
    default:
      return `${formatGoalValue(min, unit)}–${formatGoalValue(max, unit)}`;
  }
}

/** A distance from target without a sign: "0.4 pts" for percentages (percentage points), "$1,850", "0.40", "1.2 days". */
export function formatGoalAmount(value: number, unit: MeasureUnit): string {
  const magnitude = Math.abs(value);
  return unit === 'percent' ? `${magnitude.toFixed(1)} pts` : formatGoalValue(magnitude, unit);
}

const CADENCE_NOUNS: Record<Cadence, string> = { daily: 'day', weekly: 'week', monthly: 'month', quarterly: 'quarter', semester: 'semester' };

/** "week" for weekly, "month" for monthly, … */
export function cadenceNoun(cadence: Cadence): string {
  return CADENCE_NOUNS[cadence];
}

/** "10 of 12 needed" (recurring goals, or one site of an individual goal). */
export function formatNeeded(requiredCount: number, eligibleCount: number): string {
  return `${requiredCount} of ${eligibleCount} needed`;
}

/** "Nov 6, 2026". */
export function formatGoalDate(date: IsoDate): string {
  const { year, month, day } = getDateParts(date);
  return `${MONTH_SHORT[month - 1]} ${day}, ${year}`;
}

/** "Dec 8". */
export function formatGoalMonthDay(date: IsoDate): string {
  const { month, day } = getDateParts(date);
  return `${MONTH_SHORT[month - 1]} ${day}`;
}

/**
 * Compact date range: "May 3–28, 2027" (same month), "Aug 17 – Dec 18, 2026" (same year),
 * "Aug 17, 2026 – May 28, 2027" (across years), "Dec 18, 2026" (one day).
 */
export function formatGoalDateRange(start: IsoDate, end: IsoDate): string {
  if (start === end) return formatGoalDate(start);
  const s = getDateParts(start);
  const e = getDateParts(end);
  if (s.year === e.year && s.month === e.month) return `${MONTH_SHORT[s.month - 1]} ${s.day}–${e.day}, ${e.year}`;
  if (s.year === e.year) return `${MONTH_SHORT[s.month - 1]} ${s.day} – ${formatGoalDate(end)}`;
  return `${formatGoalDate(start)} – ${formatGoalDate(end)}`;
}
