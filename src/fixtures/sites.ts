import type { AuthorizedSite, Filters, RegionSites } from "../types";

export const siteTypes = [
  { siteTypeId: 1, siteTypeName: "Elementary" },
  { siteTypeId: 2, siteTypeName: "Middle School" },
  { siteTypeId: 3, siteTypeName: "High School" },
];

export const siteList = [
  { siteId: 101, siteName: "Lincoln Elementary", siteTypeId: 1 },
  { siteId: 102, siteName: "Maple Grove Elementary", siteTypeId: 1 },
  { siteId: 103, siteName: "Riverside Elementary", siteTypeId: 1 },
  { siteId: 201, siteName: "Jefferson Middle School", siteTypeId: 2 },
  { siteId: 202, siteName: "Oakwood Middle School", siteTypeId: 2 },
  { siteId: 301, siteName: "Westfield High School", siteTypeId: 3 },
  { siteId: 302, siteName: "Summit High School", siteTypeId: 3 },
];

/** `sites` in the store */
export const regionSites: RegionSites = {
  allSchools: siteList.map((s) => ({ id: s.siteId, name: s.siteName })),
  siteList,
  siteTypeList: siteTypes,
};

/** `authorizedSites.sites` (SchoolCafe path). */
export const authorizedSites: AuthorizedSite[] = siteList.map((s) => ({
  id: `fake-site-${s.siteId}`,
  name: s.siteName,
  siteId: s.siteId,
  siteTypeId: s.siteTypeId,
  siteTypeCode: ["", "ELEM", "MID", "HIGH"][s.siteTypeId],
  siteTypeDescription: siteTypes.find((t) => t.siteTypeId === s.siteTypeId)!.siteTypeName,
  siteCode: String(s.siteId),
  isActive: true,
  regionId: 9001,
}));

/** `filters` in the store: empty lists = whole district. */
export const filtersAllSites: Filters = { siteIdList: [], siteTypeIdList: [] };
export const filtersOneSite: Filters = { siteIdList: [101], siteTypeIdList: [] };
export const filtersOneSiteType: Filters = { siteIdList: [], siteTypeIdList: [1] };

export const FAKE_REGION_ID = 9001;
export const FAKE_USER_ID = 5001;
