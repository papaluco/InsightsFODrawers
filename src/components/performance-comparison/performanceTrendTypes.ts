import type { KpiComparisonRequest, KpiComparisonSidePayload, KpiComparisonUnitText } from "./comparisonTypes";

/**
 * Performance Trend (NXT-77211) API contract.
 *
 * Request: `POST api/PerformanceComparison/KpiPerformanceTrend`, confirmed from Swagger and the
 * NXT-77211 API notes (2026-11-25). Same sides, site scope and timeframes as KpiComparison, plus
 * the KPI and interval. Note the Waste flag is `isWasteBenchmarkPercentage` here, not
 * KpiComparison's `isWasteBenchmarkInPercentage`.
 *
 * Response: from the API notes and the captured Revenue / Weekly response. The API does the
 * bucketing and pairs both sides by `position`; the UI never re-buckets or re-aligns dates.
 * `actual: 0` is a real value. Nullable fields are still to be checked against more samples.
 */

// ─── Request ───────────────────────────────────────────────────────────────

/** `intervalId` 0 = the API's default bucketing (returned as `selectedIntervalId`). */
export const TREND_DEFAULT_INTERVAL_ID = 0;

export interface PerformanceTrendRequest {
  regionId: KpiComparisonRequest["regionId"];
  userId: KpiComparisonRequest["userId"];
  /** District Waste setting (same value as KpiComparison's `isWasteBenchmarkInPercentage`). */
  isWasteBenchmarkPercentage: boolean;
  /** First comparison (left). */
  source: KpiComparisonSidePayload;
  /** Second comparison (right). */
  target: KpiComparisonSidePayload;
  benchmarkId: number;
  /**
   * 0 = default, 1 = Daily, 2 = Weekly, 3 = Monthly (API notes). An id the API doesn't offer for
   * both ranges is ignored and the default bucketing is used.
   */
  intervalId: number;
}

// ─── Response (PayLoad) ────────────────────────────────────────────────────

/** An interval the API supports for both ranges: 1 "Daily", 2 "Weekly", 3 "Monthly". */
export interface PerformanceTrendInterval {
  intervalId: number;
  intervalName: string;
}

/** One side's bucket at a position. `source` = left, `target` = right. */
export interface PerformanceTrendSidePoint {
  /** API bucket label, e.g. "Week-1 11/01/26-11/07/26". */
  name: string;
  /** MM/dd/yyyy: last day the bucket covers (clipped to the through date in a partial period). */
  asOfDate: string;
  /** Sample sends 0 for empty buckets; null (No Data) is not seen. */
  actual: number | null;
  /** null = no target (not seen). */
  benchmark: number | null;
  /** Shared BENCHMARKS_STATUS: 1 Met, 2 Not Met, 3 Not Available. */
  benchmarkStatusId: number | null;
}

/** Both sides' buckets at one aligned position. */
export interface PerformanceTrendPoint {
  /** 1-based position the two sides are paired on. */
  position: number;
  /** null when that side has no bucket at this position (not seen). */
  source: PerformanceTrendSidePoint | null;
  target: PerformanceTrendSidePoint | null;
}

export interface PerformanceTrendResponse {
  benchmarkId: number;
  benchmarkName: string | null;
  unitText: KpiComparisonUnitText | null;
  isLowerBetter: boolean;
  /** X-axis title, "Days" or "Weeks" (by interval). */
  xAxis: string | null;
  /** The interval the API actually used (its default when the request's id was not offered). */
  selectedIntervalId: number;
  /** Empty for the inventory KPIs (benchmarks 11, 12, 13), per the API team. */
  intervalList: PerformanceTrendInterval[] | null;
  pointList: PerformanceTrendPoint[] | null;
}
