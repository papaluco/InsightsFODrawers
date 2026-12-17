import { AuthorizedSite, AuthorizedSiteState, Filters, RegionSites } from "../types";
import type { DashboardSiteAccess } from "../hooks/useDashboardApi";
import { useStore } from "../store/useStore";

interface MultiSelectScope {
  siteIdList: number[];
  siteTypeIdList: number[];
}

interface BenchmarkConfigurationResources {
  canViewBenchmarkConfiguration: boolean;
  canEditBenchmarkConfiguration: boolean;
}

export function canViewBenchmarkConfiguration(
  resources: BenchmarkConfigurationResources
): boolean {
  return resources.canViewBenchmarkConfiguration;
}

export function canEditBenchmarkConfiguration(
  resources: BenchmarkConfigurationResources
): boolean {
  return resources.canEditBenchmarkConfiguration;
}

export function buildAuthorizedMultiSelectScope(
  authorizedSites: AuthorizedSiteState,
  selectedFilters: Filters
): MultiSelectScope {
  // If no authorization data, use selected filters as-is (PE behavior)
  if (!authorizedSites.hasAuthorization) {
    return {
      siteIdList: selectedFilters.siteIdList,
      siteTypeIdList: selectedFilters.siteTypeIdList,
    };
  }

  // Authorization available: use MultiSelect with authorized sites, even if empty
  if (authorizedSites.sites.length === 0) {
    return {
      siteIdList: [],
      siteTypeIdList: [],
    };
  }

  const authorizedSiteIds = authorizedSites.sites.map((s) => s.siteId);
  const authorizedSiteTypeIds = authorizedSites.siteTypeIds;

  // If no selection (empty filters), use all authorized sites
  if (
    selectedFilters.siteIdList.length === 0 &&
    selectedFilters.siteTypeIdList.length === 0
  ) {
    return {
      siteIdList: authorizedSiteIds,
      siteTypeIdList: authorizedSiteTypeIds,
    };
  }

  // Validate selected sites against authorized sites
  const validSiteIds = selectedFilters.siteIdList.filter((id) =>
    authorizedSiteIds.includes(id)
  );

  // If user has selected specific sites, derive site types from those selections
  let validSiteTypeIds: number[];
  if (validSiteIds.length > 0) {
    validSiteTypeIds = [
      ...new Set(
        authorizedSites.sites
          .filter((s) => validSiteIds.includes(s.siteId))
          .map((s) => s.siteTypeId)
      ),
    ];
  } else {
    // If no valid site IDs, use selected site type IDs (filtered against authorized)
    validSiteTypeIds = selectedFilters.siteTypeIdList.filter((id) =>
      authorizedSiteTypeIds.includes(id)
    );

    // If filtering by site type, find all authorized sites of those types
    if (validSiteTypeIds.length > 0) {
      const sitesOfSelectedTypes = authorizedSites.sites.filter((s) =>
        validSiteTypeIds.includes(s.siteTypeId)
      );
      return {
        siteIdList: sitesOfSelectedTypes.map((s) => s.siteId),
        siteTypeIdList: validSiteTypeIds,
      };
    }
  }

  return {
    siteIdList: validSiteIds.length > 0 ? validSiteIds : authorizedSiteIds,
    siteTypeIdList: validSiteTypeIds.length > 0 ? validSiteTypeIds : authorizedSiteTypeIds,
  };
}

/**
 * PrimeroEdge "All Schools" (empty filters) as an explicit MultiSelect scope: every region
 * site and site type. KPI calls use MultiSelect instead of the Region API so benchmarks match
 * Performance Comparison (NXT-79706). Null when the region sites are not loaded yet.
 */
export function getPeAllSchoolsScope(
  regionSites: RegionSites | null = useStore.getState().sites
): MultiSelectScope | null {
  const siteIdList = (regionSites?.siteList ?? [])
    .map((site) => site.siteId)
    .filter((id) => id !== 0);
  if (siteIdList.length === 0) return null;
  return {
    siteIdList,
    siteTypeIdList: (regionSites?.siteTypeList ?? []).map((type) => type.siteTypeId),
  };
}

export function filterSitesByAuthorization(
  regionSites: RegionSites,
  authorizedSites: AuthorizedSiteState
): RegionSites {
  // If no authorization data, return all region sites (PE behavior)
  if (!authorizedSites.hasAuthorization) {
    return regionSites;
  }

  // Authorization available: filter to authorized sites, even if empty
  if (authorizedSites.sites.length === 0) {
    return {
      allSchools: regionSites.allSchools,
      siteList: [],
      siteTypeList: [],
    };
  }

  // For SchoolCafe with authorization, use authorized sites as the source of truth
  // This ensures all authorized sites appear in the dropdown, even if not in Region response
  const authorizedSiteList = authorizedSites.sites.map((site) => ({
    siteId: site.siteId,
    siteName: site.name,
    siteTypeId: site.siteTypeId,
  }));

  const authorizedSiteTypeIds = new Set(authorizedSites.siteTypeIds);

  // Filter siteTypeList to include only site types that have authorized sites
  const filteredSiteTypeList = regionSites.siteTypeList.filter((siteType) =>
    authorizedSiteTypeIds.has(siteType.siteTypeId)
  );

  return {
    allSchools: regionSites.allSchools,
    siteList: authorizedSiteList,
    siteTypeList: filteredSiteTypeList,
  };
}

/**
 * SchoolCafe site dropdown options built from the authorized sites alone (no Region
 * call); site types come from the authorized sites. An empty list means no access.
 */
export function buildSitesFromAuthorized(authorizedSites: AuthorizedSite[]): RegionSites {
  const siteTypeMap = new Map<number, { siteTypeId: number; siteTypeName: string }>();
  authorizedSites.forEach((site) => {
    if (!siteTypeMap.has(site.siteTypeId)) {
      siteTypeMap.set(site.siteTypeId, {
        siteTypeId: site.siteTypeId,
        siteTypeName: site.siteTypeDescription || `Site Type ${site.siteTypeId}`,
      });
    }
  });

  return {
    allSchools: [],
    siteList: authorizedSites.map((site) => ({
      siteId: site.siteId,
      siteName: site.name,
      siteTypeId: site.siteTypeId,
    })),
    siteTypeList: Array.from(siteTypeMap.values()),
  };
}

interface SiteAccessInput {
  isSchoolCafe: boolean;
  /** The site lookup has settled (successfully or not) */
  isReady: boolean;
  sites: RegionSites | null;
  authorizedSites: AuthorizedSiteState;
}

/**
 * Site access for pages outside the Insights dashboard, using the same rule as
 * useDashboardApi's siteAccess: decided from the user's site lookup, with a failed
 * lookup ("error") kept distinct from a successful empty one ("none").
 * SchoolCafe reads the authorized sites; PrimeroEdge reads the loaded region sites.
 */
export function getSiteAccess({
  isSchoolCafe,
  isReady,
  sites,
  authorizedSites,
}: SiteAccessInput): DashboardSiteAccess {
  if (!isReady) return "pending";

  if (isSchoolCafe) {
    if (!authorizedSites.isLoaded) return "pending";
    if (!authorizedSites.hasAuthorization) return "error";
    return (authorizedSites.sites?.length ?? 0) > 0 ? "granted" : "none";
  }

  // Sites stay null when the PrimeroEdge lookup fails
  if (!sites) return "error";
  return (sites.siteList?.length ?? 0) > 0 ? "granted" : "none";
}
