/**
 * Performance Comparison API contract (NXT-77208 / NXT-77210).
 *
 * Request: from the API team's Swagger (NXT-77202 comment, 2026-11-17); `benchmarkIdList` was
 * removed from the contract (API team, 2026-11-19).
 * Response: typed from the captured QA response (2026-11-18).
 */

/** One comparison side as the API expects it. */
export interface KpiComparisonSidePayload {
  /** yyyy-MM-dd (DATE_FORMATS.API). */
  startDate: string;
  endDate: string;
  /** DateFilter option id; Prior Year to Date is sent as CUSTOM. */
  dateRangeId: number;
  siteIdList: number[];
  /** PrimeroEdge: selected site types. SchoolCafe: always [] (required by the API, never omitted). */
  siteTypeIdList: number[];
}

/**
 * The API names the sides `source` and `target`. In the UI code they are `left` (the
 * baseline/reference) and `right` (compared against it); the rename happens only in
 * comparisonApiService, because "target" means a benchmark everywhere else in Insights.
 */
export interface KpiComparisonRequest {
  regionId: number;
  userId: number;
  /** District Waste setting (store `wasteDisplayUnit`, from DateFilter `insightsSettings.isWasteBenchmarkInPercentage`).
   *  The API names it `isWasteBenchmarkPercentage` (NXT-79169); the old name was ignored, so Waste came back in $. */
  isWasteBenchmarkPercentage: boolean;
  source: KpiComparisonSidePayload;
  target: KpiComparisonSidePayload;
}

// ─── Response (from the captured QA response, 2026-11-18) ───────────────────

/** "Currency" | "Percentage" | "Number"; kept open in case the API adds units. */
export type KpiComparisonUnitText = "Currency" | "Percentage" | "Number" | (string & {});

/** One side of one KPI. `source` = left, `target` = right. */
export interface KpiComparisonSideResult {
  /** 0 is a real value. Missing data is assumed to be null (unconfirmed, see comparisonMapper). */
  actual: number | null;
  /** null = no benchmark. */
  benchmark: number | null;
  benchmarkStatusId: number | null;
  siteCount: number;
  sitesWithBenchmark: number;
  sitesMeetingTarget: number;
}

export interface KpiComparisonKpi {
  benchmarkId: number;
  benchmarkName: string;
  unitText: KpiComparisonUnitText;
  displayOrder: number;
  isLowerBetter: boolean;
  source: KpiComparisonSideResult;
  target: KpiComparisonSideResult;
  /** target.actual − source.actual. */
  change: number | null;
  /** Relative change in percent; null when the source actual is 0. */
  changePercentage: number | null;
  performanceStatusId: number | null;
  needsAttention: boolean;
}

export interface KpiComparisonAttainment {
  evaluatedKpis: number;
  metKpis: number;
  /** Whole percent. */
  percentage: number;
}

export interface KpiComparisonSummary {
  totalKpis: number;
  improved: number;
  comparable: number;
  declined: number;
  informational: number;
  sourceAttainment: KpiComparisonAttainment;
  targetAttainment: KpiComparisonAttainment;
}

/** PayLoad of KpiComparison. */
export interface KpiComparisonResponse {
  summary: KpiComparisonSummary;
  kpiList: KpiComparisonKpi[];
}
