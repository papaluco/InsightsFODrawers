import { format } from "date-fns";
import type { ResolvedComparisonTimeframe } from "./comparisonTimeframes";
import type {
  PerformanceTrendInterval,
  PerformanceTrendPoint,
  PerformanceTrendResponse,
  PerformanceTrendSidePoint,
} from "./performanceTrendTypes";

/**
 * Performance Trend (NXT-77211) mapping: PayLoad → interval options and chart rows.
 *
 * The API owns bucketing, alignment (`position`), which intervals are offered, and the interval
 * actually used. This file only pairs what it returns into chart rows and wording; it never
 * buckets dates or decides compatibility.
 */

export const TREND_UNAVAILABLE_MESSAGE =
  "Trend comparison unavailable. Select comparable timeframes to view performance trends.";

export const getNoTrendDataMessage = (kpiName: string): string => `Neither timeframe has data for ${kpiName}.`;

// ─── Payload guard ─────────────────────────────────────────────────────────

/** Rejects a missing payload and turns null lists into empty ones; values pass through as returned. */
export const mapPerformanceTrend = (response: PerformanceTrendResponse, benchmarkId: number): PerformanceTrendResponse => {
  if (!response || typeof response !== "object") throw new Error("Performance Trend returned no data");
  return {
    ...response,
    benchmarkId: response.benchmarkId ?? benchmarkId,
    intervalList: response.intervalList ?? [],
    pointList: response.pointList ?? [],
  };
};

// ─── Interval options ──────────────────────────────────────────────────────

export interface TrendIntervalOption {
  /** Stable key for React. */
  key: string;
  /** "Day" | "Week" | "Month" | "Quarter", or the API name for an interval the UI doesn't know. */
  label: string;
  /** API id; null when the API didn't offer this interval. */
  intervalId: number | null;
  available: boolean;
}

export const TREND_INTERVAL_UNAVAILABLE_TOOLTIP = "Unavailable for the selected timeframes.";

/**
 * The four intervals the ticket shows. API intervals are matched by name ("Daily", "Weekly" seen;
 * "Monthly"/"Quarterly" assumed), never by an assumed id, because the ids for Month and Quarter
 * haven't been seen yet.
 */
const INTERVAL_SLOTS: ReadonlyArray<{ key: string; label: string; matches: RegExp }> = [
  { key: "day", label: "Day", matches: /^da(y|ily)/i },
  { key: "week", label: "Week", matches: /^week/i },
  { key: "month", label: "Month", matches: /^month/i },
  { key: "quarter", label: "Quarter", matches: /^quarter/i },
];

/**
 * Day | Week | Month | Quarter, each available only when the API offered it for both ranges.
 * Unoffered intervals stay visible (disabled). An API interval that matches none of the four is
 * added after them under its own name, so nothing the API offers is hidden.
 */
export const getTrendIntervalOptions = (intervalList: PerformanceTrendInterval[] | null): TrendIntervalOption[] => {
  const offered = intervalList ?? [];
  const used = new Set<number>();
  const options: TrendIntervalOption[] = INTERVAL_SLOTS.map((slot) => {
    const match = offered.find((i) => !used.has(i.intervalId) && slot.matches.test(i.intervalName?.trim() ?? ""));
    if (match) used.add(match.intervalId);
    return { key: slot.key, label: slot.label, intervalId: match?.intervalId ?? null, available: Boolean(match) };
  });
  offered
    .filter((i) => !used.has(i.intervalId))
    .forEach((i) => options.push({ key: `api-${i.intervalId}`, label: i.intervalName, intervalId: i.intervalId, available: true }));
  return options;
};

/** The option for the interval the API actually used, or null (e.g. inventory KPIs offer none). */
export const getSelectedIntervalOption = (
  options: TrendIntervalOption[],
  selectedIntervalId: number | null,
): TrendIntervalOption | null =>
  selectedIntervalId === null ? null : options.find((o) => o.intervalId === selectedIntervalId) ?? null;

// ─── Chart rows ────────────────────────────────────────────────────────────

export interface TrendChartRow {
  position: number;
  /** X-axis tick. */
  axisLabel: string;
  /** Each side's API bucket label (tooltip); null when that side has no bucket here. */
  leftPeriodLabel: string | null;
  rightPeriodLabel: string | null;
  /** null = No Data: drawn as a gap, never a zero bar. 0 from the API is a real 0. */
  leftActual: number | null;
  rightActual: number | null;
  /** Per-side target lines; null when the targets are merged or absent. */
  leftTarget: number | null;
  rightTarget: number | null;
  /** One line for both sides when their targets are identical. */
  sharedTarget: number | null;
}

export interface TrendChartModel {
  rows: TrendChartRow[];
  /** Both sides' targets are identical at every shared position: one line "Target · both comparisons". */
  targetsMerged: boolean;
  hasLeftTarget: boolean;
  hasRightTarget: boolean;
}

const valueOf = (n: number | null | undefined): number | null => (n === null || n === undefined || Number.isNaN(n) ? null : n);

/**
 * Side-neutral x-axis tick: the bucket name when both sides use the same one; otherwise their
 * shared first word ("Week-1" from "Week-1 11/01/26-11/07/26"); otherwise the position number.
 */
const getAxisLabel = (position: number, left: PerformanceTrendSidePoint | null, right: PerformanceTrendSidePoint | null): string => {
  const names = [left?.name, right?.name].map((n) => n?.trim()).filter((n): n is string => Boolean(n));
  if (names.length === 0) return String(position);
  if (names.every((n) => n === names[0])) return names[0];
  const firstWords = names.map((n) => n.split(/\s+/)[0]);
  return firstWords.every((w) => w === firstWords[0]) ? firstWords[0] : String(position);
};

const sameTarget = (a: number | null, b: number | null) => (a === null || b === null ? a === b : Math.abs(a - b) < 1e-9);

/**
 * Pairs the API's points into chart rows, in position order. A position where neither side has
 * data is dropped; where only one side lacks data the row stays, with a gap on that side.
 * `showTargets` is false for informational KPIs (no target lines).
 */
export const buildTrendChartModel = (points: PerformanceTrendPoint[] | null, showTargets: boolean): TrendChartModel => {
  const aligned = [...(points ?? [])]
    .filter((p) => p && typeof p.position === "number")
    .sort((a, b) => a.position - b.position)
    .filter((p) => valueOf(p.source?.actual) !== null || valueOf(p.target?.actual) !== null);

  const leftTargets = aligned.map((p) => (showTargets ? valueOf(p.source?.benchmark) : null));
  const rightTargets = aligned.map((p) => (showTargets ? valueOf(p.target?.benchmark) : null));
  const hasLeftTarget = leftTargets.some((t) => t !== null);
  const hasRightTarget = rightTargets.some((t) => t !== null);
  const targetsMerged =
    hasLeftTarget && hasRightTarget && aligned.every((p, i) => !p.source || !p.target || sameTarget(leftTargets[i], rightTargets[i]));

  const rows = aligned.map(
    (p, i): TrendChartRow => ({
      position: p.position,
      axisLabel: getAxisLabel(p.position, p.source, p.target),
      leftPeriodLabel: p.source?.name?.trim() || null,
      rightPeriodLabel: p.target?.name?.trim() || null,
      leftActual: valueOf(p.source?.actual),
      rightActual: valueOf(p.target?.actual),
      leftTarget: targetsMerged ? null : leftTargets[i],
      rightTarget: targetsMerged ? null : rightTargets[i],
      sharedTarget: targetsMerged ? leftTargets[i] ?? rightTargets[i] : null,
    }),
  );

  return { rows, targetsMerged, hasLeftTarget, hasRightTarget };
};

// ─── Panel view ────────────────────────────────────────────────────────────

export type TrendView =
  | { kind: "unavailable" }
  | { kind: "noData" }
  | { kind: "chart"; chart: TrendChartModel };

/**
 * What the panel shows for a settled response:
 * - points with data → the chart;
 * - no points and no interval offered → the API found no comparable bucketing: unavailable;
 * - otherwise → neither side has data for the KPI.
 */
export const resolveTrendView = (response: PerformanceTrendResponse, showTargets: boolean): TrendView => {
  const chart = buildTrendChartModel(response.pointList, showTargets);
  if (chart.rows.length > 0) return { kind: "chart", chart };
  if ((response.pointList ?? []).length === 0 && (response.intervalList ?? []).length === 0) return { kind: "unavailable" };
  return { kind: "noData" };
};

export type TrendPanelState = { kind: "loading" } | { kind: "error" } | TrendView;

/**
 * What the trend panel renders, in priority order: loading (skeleton) → error (Retry) →
 * unavailable / no data → chart. Loading wins, so a previous response is never shown as the
 * current one while a new KPI, interval or comparison loads.
 */
export const resolveTrendPanelState = (
  trend: { isLoading: boolean; error: string | null; data: PerformanceTrendResponse | null },
  showTargets: boolean,
): TrendPanelState => {
  if (trend.isLoading) return { kind: "loading" };
  if (trend.error) return { kind: "error" };
  if (!trend.data) return { kind: "unavailable" };
  return resolveTrendView(trend.data, showTargets);
};

// ─── Partial-period notes ──────────────────────────────────────────────────

interface PartialSide {
  label: string;
  timeframe: Pick<ResolvedComparisonTimeframe, "isPartial" | "throughDate">;
}

/**
 * One note per partial side, left then right, e.g. "High Schools · SY 2025–26 includes data
 * through April 16, 2026. Later periods have not occurred and are not shown."
 */
export const getTrendPartialNotes = (left: PartialSide, right: PartialSide): string[] =>
  [left, right]
    .filter((side) => side.timeframe.isPartial)
    .map((side) =>
      side.timeframe.throughDate
        ? `${side.label} includes data through ${format(side.timeframe.throughDate, "MMMM d, yyyy")}. Later periods have not occurred and are not shown.`
        : `${side.label} has no data yet.`,
    );
