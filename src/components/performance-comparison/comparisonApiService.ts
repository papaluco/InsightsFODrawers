import { format } from "date-fns";
import { API_ENDPOINTS, DATE_FORMATS } from "../../constants";
import { apiRequest } from "../../lib/service/helper";
import type { AuthorizedSiteState, Filters, RegionSites } from "../../types";
import { buildAuthorizedMultiSelectScope } from "../../utility/buildAuthorizedScope";
import type { ResolvedComparisonTimeframe } from "./comparisonTimeframes";
import type {
  KpiComparisonRequest,
  KpiComparisonResponse,
  KpiComparisonSidePayload,
} from "./comparisonTypes";
import { TREND_DEFAULT_INTERVAL_ID } from "./performanceTrendTypes";
import type { PerformanceTrendRequest, PerformanceTrendResponse } from "./performanceTrendTypes";
import type { SiteDriversRequest, SiteDriversResponse } from "./siteDriversTypes";

/**
 * Performance Comparison API service (NXT-77208 / NXT-77210): one KpiComparison POST covers
 * both sides. The backend owns every comparison calculation; this file only builds the
 * request and returns the PayLoad.
 */

export interface ComparisonSideInput {
  /** Site scope as selected (empty lists = All Schools). */
  sites: Filters;
  timeframe: ResolvedComparisonTimeframe;
}

export interface BuildKpiComparisonRequestInput {
  regionId: number;
  userId: number;
  left: ComparisonSideInput;
  right: ComparisonSideInput;
  authorizedSites: AuthorizedSiteState;
  /** Region sites (store `sites`); used to expand PrimeroEdge "All Schools". */
  regionSites: RegionSites | null;
  /** District Waste setting (store `wasteDisplayUnit` === "percent"), same as the Waste KPI card. */
  isWasteBenchmarkPercentage: boolean;
  /** SchoolCafe host: each side sends its site ids with `siteTypeIdList: []`. */
  isSchoolCafe: boolean;
}

const isAllSchools = (filters: Filters) => filters.siteIdList.length === 0 && filters.siteTypeIdList.length === 0;

/**
 * Site lists for one side.
 * - SchoolCafe (authorization data present): same scoping as the dashboard MultiSelect calls —
 *   only authorized sites, all of them for All Schools.
 * - PrimeroEdge (no authorization data): the selection as-is, except All Schools. The dropdown
 *   stores All Schools as empty lists, which KpiComparison rejects (422), so it is expanded to
 *   every region site and site type.
 */
const resolveSideSiteScope = (
  sites: Filters,
  authorizedSites: AuthorizedSiteState,
  regionSites: RegionSites | null,
): Filters => {
  if (!authorizedSites.hasAuthorization && isAllSchools(sites)) {
    return {
      siteIdList: (regionSites?.siteList ?? []).map((site) => site.siteId),
      siteTypeIdList: (regionSites?.siteTypeList ?? []).map((type) => type.siteTypeId),
    };
  }
  return buildAuthorizedMultiSelectScope(authorizedSites, sites);
};

const toSidePayload = (
  side: ComparisonSideInput,
  authorizedSites: AuthorizedSiteState,
  regionSites: RegionSites | null,
  isSchoolCafe: boolean,
): KpiComparisonSidePayload => {
  const scope = resolveSideSiteScope(side.sites, authorizedSites, regionSites);
  return {
    startDate: format(side.timeframe.start, DATE_FORMATS.API),
    endDate: format(side.timeframe.end, DATE_FORMATS.API),
    dateRangeId: side.timeframe.apiTimeframeId,
    siteIdList: [...scope.siteIdList],
    // SchoolCafe: authorized site ids are the whole scope, no Site Type filtering — the API
    // requires the field, so it is always sent empty. PrimeroEdge: unchanged.
    siteTypeIdList: isSchoolCafe ? [] : [...scope.siteTypeIdList],
  };
};

/** left → source (baseline/reference), right → target (compared against it). */
export const buildKpiComparisonRequest = ({
  regionId,
  userId,
  left,
  right,
  authorizedSites,
  regionSites,
  isWasteBenchmarkPercentage,
  isSchoolCafe,
}: BuildKpiComparisonRequestInput): KpiComparisonRequest => ({
  regionId,
  userId,
  isWasteBenchmarkPercentage,
  source: toSidePayload(left, authorizedSites, regionSites, isSchoolCafe),
  target: toSidePayload(right, authorizedSites, regionSites, isSchoolCafe),
});

/**
 * Posts the comparison request. Throws on any non-200 response (apiRequest returns
 * ExceptionDetails for 422/500 and network errors) so a failure is never shown as empty data.
 */
export const fetchKpiComparison = async (
  request: KpiComparisonRequest,
  signal?: AbortSignal,
): Promise<KpiComparisonResponse> => {
  const response = await apiRequest<KpiComparisonResponse>(
    API_ENDPOINTS.PERFORMANCE_COMPARISON.KPI_COMPARISON,
    { method: "POST", body: request, signal },
  );

  if (response && typeof response === "object" && "ReferenceId" in response) {
    const details = response as { ExceptionData?: { EndUserMessage?: string | null } };
    throw new Error(details.ExceptionData?.EndUserMessage || "Failed to load the performance comparison");
  }

  return response;
};

// ─── Site Drivers (NXT-77212) ───────────────────────────────────────────────

/** The Site Drivers request: the current KpiComparison request (same sides and scope) plus the KPI. */
export const buildSiteDriversRequest = (
  comparisonRequest: KpiComparisonRequest,
  benchmarkId: number,
): SiteDriversRequest => ({ ...comparisonRequest, benchmarkId });

/** Posts the Site Drivers request. Throws on any non-200 response, like fetchKpiComparison. */
export const fetchSiteDrivers = async (
  request: SiteDriversRequest,
  signal?: AbortSignal,
): Promise<SiteDriversResponse> => {
  const response = await apiRequest<SiteDriversResponse>(API_ENDPOINTS.PERFORMANCE_COMPARISON.SITE_DRIVERS, {
    method: "POST",
    body: request,
    signal,
  });

  if (response && typeof response === "object" && "ReferenceId" in response) {
    const details = response as { ExceptionData?: { EndUserMessage?: string | null } };
    throw new Error(details.ExceptionData?.EndUserMessage || "Failed to load Site Drivers");
  }

  return response;
};

// ─── Performance Trend (NXT-77211) ──────────────────────────────────────────

/**
 * The Performance Trend request from the current KpiComparison request (same sides and scope, so
 * it refreshes with the comparison and a swap), plus the KPI and interval. Built field by field
 * because the trend API names the Waste flag `isWasteBenchmarkPercentage`.
 * A null interval (no user choice) is sent as 0, the API's default bucketing.
 */
export const buildPerformanceTrendRequest = (
  comparisonRequest: KpiComparisonRequest,
  benchmarkId: number,
  intervalId: number | null,
): PerformanceTrendRequest => ({
  regionId: comparisonRequest.regionId,
  userId: comparisonRequest.userId,
  isWasteBenchmarkPercentage: comparisonRequest.isWasteBenchmarkInPercentage,
  source: comparisonRequest.source,
  target: comparisonRequest.target,
  benchmarkId,
  intervalId: intervalId ?? TREND_DEFAULT_INTERVAL_ID,
});

/** Posts the Performance Trend request. Throws on any non-200 response, like fetchKpiComparison. */
export const fetchPerformanceTrend = async (
  request: PerformanceTrendRequest,
  signal?: AbortSignal,
): Promise<PerformanceTrendResponse> => {
  const response = await apiRequest<PerformanceTrendResponse>(API_ENDPOINTS.PERFORMANCE_COMPARISON.PERFORMANCE_TREND, {
    method: "POST",
    body: request,
    signal,
  });

  if (response && typeof response === "object" && "ReferenceId" in response) {
    const details = response as { ExceptionData?: { EndUserMessage?: string | null } };
    throw new Error(details.ExceptionData?.EndUserMessage || "Failed to load the performance trend");
  }

  return response;
};
