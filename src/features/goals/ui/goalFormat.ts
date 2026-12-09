/**
 * Value and date formatting for Goals (NXT-78511). Pure functions: they format
 * precomputed values and never decide outcomes.
 */

import { getDateParts, type IsoDate } from '../../../utils/dateOnly';
import type { MeasureUnit } from '../types';

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Up to one decimal, trailing ".0" dropped: 30 → "30", 29.4 → "29.4". */
function oneDecimalTrimmed(value: number): string {
  return Number(value.toFixed(1)).toLocaleString('en-US', { maximumFractionDigits: 1 });
}

function dollars(value: number): string {
  const sign = value < 0 ? '−' : '';
  const hasCents = !Number.isInteger(value);
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })}`;
}

/** A value in the measure's units: "29.4%", "$1,000", "1,236,410", "16.0", "12.1 days". */
export function formatGoalValue(value: number, unit: MeasureUnit): string {
  switch (unit) {
    case 'percent':
      return `${oneDecimalTrimmed(value)}%`;
    case 'dollars':
      return dollars(value);
    case 'count':
      return Math.round(value).toLocaleString('en-US');
    case 'mplh':
      return value.toFixed(1);
    case 'days':
      return `${oneDecimalTrimmed(value)} days`;
  }
}

/** A target band: "10–14 days", "28–32%", "$900–$1,100". */
export function formatGoalRange(min: number, max: number, unit: MeasureUnit): string {
  switch (unit) {
    case 'percent':
      return `${oneDecimalTrimmed(min)}–${oneDecimalTrimmed(max)}%`;
    case 'days':
      return `${oneDecimalTrimmed(min)}–${oneDecimalTrimmed(max)} days`;
    case 'dollars':
      return `${dollars(min)}–${dollars(max)}`;
    case 'count':
      return `${Math.round(min).toLocaleString('en-US')}–${Math.round(max).toLocaleString('en-US')}`;
    case 'mplh':
      return `${min.toFixed(1)}–${max.toFixed(1)}`;
  }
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
