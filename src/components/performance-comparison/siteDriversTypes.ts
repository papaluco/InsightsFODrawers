import type { ComparisonClassification, ComparisonTargetStatus } from "./comparisonMapper";
import type { KpiComparisonRequest, KpiComparisonUnitText } from "./comparisonTypes";

/**
 * Site Drivers (NXT-77212) contract and UI models.
 *
 * Contract: `POST api/PerformanceComparison/SiteDrivers` (API team, NXT-77212 attachments,
 * relayed 2026-11-25). Every site value, target, status, variance, count and the matched flag
 * comes from the API; the UI never derives them.
 */

// ─── Request ───────────────────────────────────────────────────────────────

/**
 * The KpiComparison request (same sides, site scope, timeframes and `isWasteBenchmarkPercentage`,
 * confirmed from the captured cURL), so security trimming and refresh follow the comparison, plus the KPI.
 */
export interface SiteDriversRequest extends KpiComparisonRequest {
  benchmarkId: number;
}

// ─── Response (PayLoad) ────────────────────────────────────────────────────

export interface SiteDriversApiSite {
  siteId: number;
  siteName: string;
  /** null = No Data (assumed, as in KpiComparison). */
  actual: number | null;
  /** The site's own applicable target; null = no target. */
  benchmark: number | null;
  /** Shared BENCHMARKS_STATUS: 1 Met, 2 Not Met, 3 Not Available. */
  benchmarkStatusId: number | null;
  varianceFromTarget: number | null;
}

/** A site present on both sides (`isMatched: true`). `source*` = left, `target*` = right. */
export interface SiteDriversApiMatchedSite {
  siteId: number;
  siteName: string;
  sourceActual: number | null;
  targetActual: number | null;
  change: number | null;
  /** Can be null even when `change` is 0. */
  changePercentage: number | null;
  /** Site-level classification: 1 Improved, 2 Comparable, 3 Declined, 4 Informational (as KpiComparison). */
  performanceStatusId: number | null;
  sourceBenchmark: number | null;
  targetBenchmark: number | null;
  sourceBenchmarkStatusId: number | null;
  targetBenchmarkStatusId: number | null;
  /** The target (right) side's variance from its own target. */
  varianceFromTarget: number | null;
}

/** One side's sites with the API's own counts. `sourceSites` = left, `targetSites` = right. */
export interface SiteDriversApiSide {
  siteCount: number;
  sitesWithBenchmark: number;
  sitesMeetingTarget: number;
  sites: SiteDriversApiSite[] | null;
}

export interface SiteDriversResponse {
  benchmarkId: number;
  benchmarkName: string;
  unitText: KpiComparisonUnitText;
  isLowerBetter: boolean;
  isInformational: boolean;
  /** Both sides resolve to the identical site set: `matchedSites` is filled and both `sites` lists are empty. */
  isMatched: boolean;
  /** Filled only when `isMatched`; empty otherwise. */
  matchedSites: SiteDriversApiMatchedSite[] | null;
  sourceSites: SiteDriversApiSide | null;
  targetSites: SiteDriversApiSide | null;
}

// ─── UI models (filled only by siteDriversMapper) ──────────────────────────

/** One site on one side, evaluated against that site's own target. */
export interface SiteDriverSite {
  siteId: number;
  siteName: string;
  /** null = No Data (never 0). */
  actual: number | null;
  /** null = no target (never a missed target). */
  benchmark: number | null;
  targetStatus: ComparisonTargetStatus;
  hasData: boolean;
  /** API `varianceFromTarget`; null without data or target. */
  variance: number | null;
}

/** The API's counts for one side (row summary wording, drawer section summaries). */
export interface SiteCounts {
  siteCount: number;
  sitesWithBenchmark: number;
  sitesMeetingTarget: number;
  /** At least one site has data ("No site data" otherwise). */
  hasData: boolean;
}

export interface SiteDriversSideModel extends SiteCounts {
  sites: SiteDriverSite[];
}

/** One site present on both sides (matched populations). */
export interface MatchedSiteDriver {
  siteId: number;
  siteName: string;
  left: SiteDriverSite;
  right: SiteDriverSite;
  change: number | null;
  changePercentage: number | null;
  /** Site-level classification from the API; null = No Data. */
  classification: ComparisonClassification | null;
}

/** KPI facts the drawer formats and words by (all from the API). */
export interface SiteDriversKpi {
  name: string;
  unit: KpiComparisonUnitText;
  isLowerBetter: boolean;
  isInformational: boolean;
}

export interface SiteDriversModel {
  benchmarkId: number;
  kpi: SiteDriversKpi;
  /** API `isMatched`. */
  matched: boolean;
  left: SiteDriversSideModel;
  right: SiteDriversSideModel;
  /** API `matchedSites` (matched only); null for different site populations. */
  matchedSites: MatchedSiteDriver[] | null;
}
