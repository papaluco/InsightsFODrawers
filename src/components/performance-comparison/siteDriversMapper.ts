import { hasSideData, PERFORMANCE_STATUS_BY_ID, toSideTargetStatus } from "./comparisonMapper";
import type {
  MatchedSiteDriver,
  SiteDriverSite,
  SiteDriversApiMatchedSite,
  SiteDriversApiSide,
  SiteDriversApiSite,
  SiteDriversModel,
  SiteDriversResponse,
  SiteDriversSideModel,
} from "./siteDriversTypes";

/** The KPI row's No Data sides (NXT-79250), applied to unmatched sites. */
export interface SiteDriversNoDataSides {
  left: boolean;
  right: boolean;
}

const NO_NO_DATA_SIDES: SiteDriversNoDataSides = { left: false, right: false };

const isPresent = (value: number | null | undefined): value is number => value !== null && value !== undefined;

const siteName = (site: { siteId: number; siteName: string }) => site.siteName?.trim() || `Site ${site.siteId}`;

/**
 * One site on one side (`isMatched: false`). These sites carry no performanceStatusId, so the
 * side's No Data comes from the KPI row (NXT-79250): on a side the KPI row shows as No Data
 * (status 5 with a zero side), a site's 0 is No Data too and its Not Met is ignored, with the
 * same shared rule as the KPI rows and matched sites (hasSideData / toSideTargetStatus).
 */
const toSite = (site: SiteDriversApiSite, isNoDataSide: boolean): SiteDriverSite => {
  const hasData = hasSideData(site.actual, isNoDataSide);
  return {
    siteId: site.siteId,
    siteName: siteName(site),
    actual: isPresent(site.actual) ? site.actual : null,
    benchmark: isPresent(site.benchmark) ? site.benchmark : null,
    targetStatus: toSideTargetStatus(site.benchmarkStatusId, hasData),
    hasData,
    variance: hasData && isPresent(site.varianceFromTarget) ? site.varianceFromTarget : null,
  };
};

/**
 * One matched site; the single `varianceFromTarget` belongs to the target (right) side.
 * NXT-79250: the site's performanceStatusId 5 (No Data) makes a zero side No Data, with the
 * same shared rule as the KPI rows (hasSideData / toSideTargetStatus).
 */
const toMatchedSite = (site: SiteDriversApiMatchedSite): MatchedSiteDriver => {
  const classification = isPresent(site.performanceStatusId) ? PERFORMANCE_STATUS_BY_ID[site.performanceStatusId] ?? null : null;
  const side = (actual: number | null, benchmark: number | null, statusId: number | null, variance: number | null): SiteDriverSite => {
    const hasData = hasSideData(actual, classification === null);
    return {
      siteId: site.siteId,
      siteName: siteName(site),
      actual: isPresent(actual) ? actual : null,
      benchmark: isPresent(benchmark) ? benchmark : null,
      targetStatus: toSideTargetStatus(statusId, hasData),
      hasData,
      variance: hasData && isPresent(variance) ? variance : null,
    };
  };
  return {
    siteId: site.siteId,
    siteName: siteName(site),
    left: side(site.sourceActual, site.sourceBenchmark, site.sourceBenchmarkStatusId, null),
    right: side(site.targetActual, site.targetBenchmark, site.targetBenchmarkStatusId, site.varianceFromTarget),
    change: isPresent(site.change) ? site.change : null,
    changePercentage: isPresent(site.changePercentage) ? site.changePercentage : null,
    classification,
  };
};

/**
 * One side: the API's sites and counts, as returned (no recount). For matched responses the
 * side's `sites` list is empty, so "has data" comes from that side of the matched records.
 */
const toSide = (
  side: SiteDriversApiSide | null,
  matchedSides: SiteDriverSite[],
  isNoDataSide: boolean,
): SiteDriversSideModel => {
  const sites = (side?.sites ?? []).map((site) => toSite(site, isNoDataSide));
  return {
    sites,
    siteCount: side?.siteCount ?? 0,
    sitesWithBenchmark: side?.sitesWithBenchmark ?? 0,
    sitesMeetingTarget: side?.sitesMeetingTarget ?? 0,
    hasData: sites.some((s) => s.hasData) || matchedSides.some((s) => s.hasData),
  };
};

/**
 * Maps the Site Drivers PayLoad (NXT-77212) to the drawer model, keeping the two response
 * shapes apart (never merged):
 * - `isMatched: true` → `matchedSites` (source = left, target = right); side lists are empty.
 * - `isMatched: false` → `sourceSites.sites` (left) and `targetSites.sites` (right).
 * Values, null targets, statuses, variance, change, classification and counts are used as returned.
 *
 * `noDataSides` are the KPI row's no-data sides (`!row.left.hasData` / `!row.right.hasData`):
 * unmatched sites have no status of their own, so a zero site on such a side is No Data.
 */
export const mapSiteDrivers = (
  response: SiteDriversResponse,
  benchmarkId: number,
  noDataSides: SiteDriversNoDataSides = NO_NO_DATA_SIDES,
): SiteDriversModel => {
  if (!response || typeof response !== "object") throw new Error("Site Drivers returned no data");
  const matched = response.isMatched === true;
  const matchedSites = matched ? (response.matchedSites ?? []).map(toMatchedSite) : null;
  return {
    benchmarkId: response.benchmarkId ?? benchmarkId,
    kpi: {
      name: response.benchmarkName,
      unit: response.unitText,
      isLowerBetter: response.isLowerBetter === true,
      isInformational: response.isInformational === true,
    },
    matched,
    left: toSide(response.sourceSites, matchedSites?.map((s) => s.left) ?? [], noDataSides.left),
    right: toSide(response.targetSites, matchedSites?.map((s) => s.right) ?? [], noDataSides.right),
    matchedSites,
  };
};
