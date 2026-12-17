import type { Filters, RegionSites, Site } from "../../types";

/**
 * Site scope rules for Performance Comparison (NXT-77202). A side's site scope is the same
 * Filters shape the Insights site dropdown produces (empty lists = All Schools). The store's
 * `sites` are already trimmed to the user's authorized sites, so everything here resolves
 * within what the user may see.
 */

const isAllSchools = (filters: Filters) =>
  filters.siteIdList.length === 0 && filters.siteTypeIdList.length === 0;

/** The sites a selection resolves to (selected sites plus every site of a selected site type). */
export const resolveSiteIds = (filters: Filters, sites: RegionSites | null): number[] => {
  const siteList = sites?.siteList ?? [];
  if (isAllSchools(filters)) return siteList.map((site) => site.siteId);

  const selectedSites = new Set(filters.siteIdList);
  const selectedTypes = new Set(filters.siteTypeIdList);
  return siteList
    .filter((site) => selectedSites.has(site.siteId) || selectedTypes.has(site.siteTypeId))
    .map((site) => site.siteId);
};

/**
 * Plural group name for a site type, e.g. "High School" → "High Schools",
 * "Elementary" → "Elementary Schools". Names that are already plural are kept.
 */
export const pluralizeSiteTypeName = (siteTypeName: string): string => {
  const name = siteTypeName.trim();
  if (/s$/i.test(name)) return name;
  if (/school$/i.test(name)) return `${name}s`;
  return `${name} Schools`;
};

const sameIds = (a: number[], b: number[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * Site part of a side's generated label, based on the sites the selection resolves to:
 * - every authorized site → "All Sites"
 * - one site (including a site type with only one site) → the site name
 * - exactly the members of one site type → plural type name, e.g. "High Schools"
 * - anything else → "Multiple Sites (N)"
 */
export const getSiteScopeLabel = (filters: Filters, sites: RegionSites | null): string => {
  const siteIds = resolveSiteIds(filters, sites);
  const siteList = sites?.siteList ?? [];
  if (siteIds.length === 0) return "No Sites";

  if (siteIds.length === siteList.length) return "All Sites";

  if (siteIds.length === 1) {
    const site = siteList.find((s: Site) => s.siteId === siteIds[0]);
    return site?.siteName?.trim() || "1 Site";
  }

  const matchingType = (sites?.siteTypeList ?? []).find((type) =>
    sameIds(
      siteIds,
      siteList.filter((s) => s.siteTypeId === type.siteTypeId).map((s) => s.siteId),
    ),
  );
  if (matchingType) return pluralizeSiteTypeName(matchingType.siteTypeName);

  return `Multiple Sites (${siteIds.length})`;
};
