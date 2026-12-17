import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  isAfter,
  isBefore,
  startOfDay,
} from "date-fns";
import {
  CUSTOM,
  LASTYEAR,
  MONTH,
  PRIOR_YTD,
  PRIORYEAR2,
  PRIORYEAR3,
  PRIORYEAR4,
  PRIORYEAR5,
  WEEK,
  YEAR,
} from "../dashboard/constants";
import type { TimeframeValue } from "../dashboard/TimeframeSelector";
import type { DateFilterData, DateFilterOption } from "../../types";
import { parseDateFilterDate } from "../../utility/priorYearToDate";

/**
 * Timeframe resolution, labels and period-length rules for Performance Comparison (NXT-77202).
 * Dates come from the DateFilter API options (plus Prior Year to Date, resolved from them), so a
 * comparison side always uses exactly the dates the dashboard would use for the same option.
 */

export interface ResolvedComparisonTimeframe {
  /** DateFilter option id (or PRIOR_YTD / CUSTOM). */
  optionId: number;
  /** First and last day requested from the KPI APIs. */
  start: Date;
  end: Date;
  /** True when the period's natural end is after today (e.g. Year to Date, This Month). */
  isPartial: boolean;
  /** Last day with data: the earlier of `end` and today; null when the period hasn't started. */
  throughDate: Date | null;
  /** Timeframe part of the generated label, e.g. "SY 2025–26", "This Month". */
  label: string;
  /** dateRangeId sent to APIs that take one (inventory); client-side options go as CUSTOM. */
  apiTimeframeId: number;
}

const SCHOOL_YEAR_OPTION_IDS = new Set([YEAR, LASTYEAR, PRIORYEAR2, PRIORYEAR3, PRIORYEAR4, PRIORYEAR5]);

/** "SY 2025–26" for a school year starting in 2025 (en dash). */
export const formatSchoolYearLabel = (schoolYearStart: Date): string => {
  const startYear = schoolYearStart.getFullYear();
  return `SY ${startYear}–${String((startYear + 1) % 100).padStart(2, "0")}`;
};

/** "Aug 1 – Sep 30, 2025", "Dec 15, 2025 – Jan 10, 2026", or "Aug 1, 2025" for one day. */
export const formatDateRangeLabel = (start: Date, end: Date): string => {
  if (differenceInCalendarDays(end, start) === 0) return format(start, "MMM d, yyyy");
  if (start.getFullYear() === end.getFullYear()) {
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }
  return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
};

/** The natural last day of the period, used only to decide whether it is partial. */
const getPeriodEnd = (
  optionId: number,
  start: Date,
  end: Date,
  dateFilterData: DateFilterData | null | undefined,
): Date => {
  switch (optionId) {
    case WEEK:
      return addDays(start, 6);
    case MONTH:
      return startOfDay(endOfMonth(start));
    case YEAR:
      return parseDateFilterDate(dateFilterData?.currentAcademicYearEndDate) ?? end;
    default:
      return end;
  }
};

/**
 * Resolves a side's timeframe selection to dates, partial-period info and its label.
 * Returns null when the option isn't available (e.g. DateFilter options not loaded yet).
 */
export const resolveComparisonTimeframe = (
  value: TimeframeValue,
  options: DateFilterOption[],
  dateFilterData: DateFilterData | null | undefined,
  today: Date = new Date(),
): ResolvedComparisonTimeframe | null => {
  let start: Date | null;
  let end: Date | null;
  let optionLabel = "";

  if (value.id === CUSTOM) {
    start = value.customRange ? startOfDay(value.customRange.start) : null;
    end = value.customRange ? startOfDay(value.customRange.end) : null;
  } else {
    const option = options.find((o) => o.id === value.id);
    start = parseDateFilterDate(option?.startDate);
    end = parseDateFilterDate(option?.endDate);
    optionLabel = option?.label ?? "";
  }
  if (!start || !end || isAfter(start, end)) return null;

  const todayStart = startOfDay(today);
  const periodEnd = getPeriodEnd(value.id, start, end, dateFilterData);
  const isPartial = isAfter(periodEnd, todayStart);
  const throughDate = isBefore(todayStart, start) ? null : isAfter(end, todayStart) ? todayStart : end;

  let label: string;
  if (value.id === PRIOR_YTD) {
    label = `${formatSchoolYearLabel(start)} through ${format(end, "MMM d")}`;
  } else if (SCHOOL_YEAR_OPTION_IDS.has(value.id)) {
    label = formatSchoolYearLabel(start);
  } else if (value.id === CUSTOM) {
    label = formatDateRangeLabel(start, end);
  } else {
    label = optionLabel || formatDateRangeLabel(start, end);
  }

  return {
    optionId: value.id,
    start,
    end,
    isPartial,
    throughDate,
    label,
    apiTimeframeId: value.id === PRIOR_YTD ? CUSTOM : value.id,
  };
};

/** Partial badge text, e.g. "Partial · through Apr 16, 2026". Null when the period is complete. */
export const getPartialPeriodLabel = (timeframe: ResolvedComparisonTimeframe): string | null => {
  if (!timeframe.isPartial) return null;
  if (!timeframe.throughDate) return "Partial · no data yet";
  return `Partial · through ${format(timeframe.throughDate, "MMM d, yyyy")}`;
};

// ─── Period-length notice (NXT-77202) ────────────────────────────────────────

export const PERIOD_LENGTH_NOTICE =
  "These timeframes cover different lengths of time and cumulative totals may be difficult to compare directly.";

export const PERIOD_LENGTH_NOTICE_YTD_VS_PRIOR_YEAR =
  "These timeframes cover different lengths of time. For a like-for-like comparison, consider Prior Year to Date.";

/** The other side must cover at least this much more time than the partial side. */
const PERIOD_LENGTH_NOTICE_THRESHOLD = 0.1;

/** Calendar days a side covers: through its through date when partial, otherwise the full period. */
const coveredDays = (timeframe: ResolvedComparisonTimeframe): number => {
  if (!timeframe.isPartial) return differenceInCalendarDays(timeframe.end, timeframe.start) + 1;
  return timeframe.throughDate ? differenceInCalendarDays(timeframe.throughDate, timeframe.start) + 1 : 0;
};

/**
 * Informational notice when the sides cover different lengths of time: exactly one side is
 * partial and the other covers at least 10% more calendar days. Year to Date vs Prior Year
 * (either order) suggests Prior Year to Date instead. Never changes either selection.
 */
export const getPeriodLengthNotice = (
  left: ResolvedComparisonTimeframe,
  right: ResolvedComparisonTimeframe,
): string | null => {
  if (left.isPartial === right.isPartial) return null;

  const [partial, complete] = left.isPartial ? [left, right] : [right, left];
  const partialDays = coveredDays(partial);
  // Rounded so exact boundaries aren't lost to floating-point error.
  const extraFraction = partialDays === 0 ? Infinity : coveredDays(complete) / partialDays - 1;
  if (Number(extraFraction.toFixed(6)) < PERIOD_LENGTH_NOTICE_THRESHOLD) return null;

  const pair = new Set([left.optionId, right.optionId]);
  return pair.has(YEAR) && pair.has(LASTYEAR)
    ? PERIOD_LENGTH_NOTICE_YTD_VS_PRIOR_YEAR
    : PERIOD_LENGTH_NOTICE;
};
