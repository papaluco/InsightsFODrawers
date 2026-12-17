import { format, isAfter, startOfDay } from "date-fns";
import { LASTYEAR, PRIOR_YTD, YEAR } from "../components/dashboard/constants";
import type { DateFilterData, DateFilterOption } from "../types";

/** DateFilter API dates are MM/DD/YYYY; returns null for anything unparseable. */
export const parseDateFilterDate = (value?: string | null): Date | null => {
  if (!value) return null;
  const [mm, dd, yyyy] = value.split("/");
  if (!mm || !dd || !yyyy) return null;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  return Number.isNaN(date.getTime()) ? null : date;
};

/** The same month and day one year earlier; Feb 29 maps to Feb 28. */
export const sameDayOneYearEarlier = (date: Date): Date => {
  const month = date.getMonth();
  const day = month === 1 && date.getDate() === 29 ? 28 : date.getDate();
  return new Date(date.getFullYear() - 1, month, day);
};

/**
 * NXT-77202 Prior Year to Date: the elapsed portion of the prior school year that
 * matches the current Year to Date selection, e.g. Year to Date Jul 1, 2025 – Apr 16, 2026
 * → Prior Year to Date Jul 1, 2024 – Apr 16, 2025.
 *
 * Resolved from the DateFilter API's own options so it follows the district's school-year
 * boundaries exactly like Year to Date does:
 * - start = the Prior Year option's start (falls back to priorAcademicYearStartDate)
 * - end   = Year to Date's elapsed end (its end date, capped at today) moved back one year
 *
 * Returns null when the API data needed to resolve it is missing.
 */
export const resolvePriorYearToDate = (
  dateFilterOptions: DateFilterData | null | undefined,
  today: Date = new Date(),
): { start: Date; end: Date } | null => {
  const filters = dateFilterOptions?.dateFilters ?? [];
  const yearToDate = filters.find((option) => option.id === YEAR);
  const priorYear = filters.find((option) => option.id === LASTYEAR);

  const ytdEnd = parseDateFilterDate(yearToDate?.endDate);
  const start =
    parseDateFilterDate(priorYear?.startDate) ??
    parseDateFilterDate(dateFilterOptions?.priorAcademicYearStartDate);
  if (!ytdEnd || !start) return null;

  // "To date" means through today, even if the API returns the school year's last day.
  const elapsedEnd = isAfter(ytdEnd, startOfDay(today)) ? startOfDay(today) : ytdEnd;
  const end = sameDayOneYearEarlier(elapsedEnd);
  return isAfter(start, end) ? null : { start, end };
};

/**
 * Prior Year to Date as a DateFilter option, so it can be listed by TimeframeSelector
 * like any API option. Null when it can't be resolved.
 */
export const buildPriorYearToDateOption = (
  dateFilterOptions: DateFilterData | null | undefined,
  today: Date = new Date(),
): DateFilterOption | null => {
  const range = resolvePriorYearToDate(dateFilterOptions, today);
  if (!range) return null;
  return {
    id: PRIOR_YTD,
    label: "Prior Year to Date",
    icon: "History",
    description: `${format(range.start, "MMM d, yyyy")} - ${format(range.end, "MMM d, yyyy")}`,
    startDate: format(range.start, "MM/dd/yyyy"),
    endDate: format(range.end, "MM/dd/yyyy"),
  };
};

/**
 * The DateFilter options plus Prior Year to Date, listed directly after Prior Year.
 */
export const withPriorYearToDate = (
  dateFilterOptions: DateFilterData | null | undefined,
  today: Date = new Date(),
): DateFilterOption[] => {
  const options = [...(dateFilterOptions?.dateFilters ?? [])];
  const priorYtd = buildPriorYearToDateOption(dateFilterOptions, today);
  if (!priorYtd) return options;

  const priorYearIndex = options.findIndex((option) => option.id === LASTYEAR);
  options.splice(priorYearIndex >= 0 ? priorYearIndex + 1 : options.length, 0, priorYtd);
  return options;
};
