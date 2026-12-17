import { getEnp, getEnpMultiSelect } from "../lib/service/dashboard/enp";
import { EnpRegionResponse, EnpSiteResponse, MultiSelectEnpReq } from "../types/dashboard";
import { getMultiselectPayLoad } from "../lib/payloads/KPIDetailsPayload";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";
import { AuthorizedSiteState, Filters } from "../types";

export interface LoadEnpRequest {
  regionId: number;
  userId: number;
  startDate: string;
  endDate: string;
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire ENP data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 *
 * Authorization-first decision:
 * - SchoolCafe (hasAuthorization): Always use MultiSelect with authorized scope
 * - PrimeroEdge (no authorization): Preserve existing behavior (Region API when no filters)
 */
export async function loadEnp(
  request: LoadEnpRequest
): Promise<(EnpRegionResponse | EnpSiteResponse) | null> {
  try {
    // Determine site scope based on authorization availability
    const hasAuthorizationSource =
      request.authorizedSites?.hasAuthorization ?? false;

    // **SchoolCafe path:** Authorization available → always use MultiSelect
    if (hasAuthorizationSource) {
      let filtersToUse = request.filters || { siteIdList: [], siteTypeIdList: [] };

      const authorizedScope = buildAuthorizedMultiSelectScope(
        request.authorizedSites!,
        filtersToUse
      );

      filtersToUse = {
        siteIdList: authorizedScope.siteIdList,
        siteTypeIdList: authorizedScope.siteTypeIdList,
      };

      const payload: MultiSelectEnpReq = getMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse,
      );

      return await getEnpMultiSelect(payload);
    }

    // **PE path:** No authorization source → preserve existing behavior
    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      return await getEnp({
        siteId: 0,
        regionId: request.regionId,
        startDate: request.startDate,
        endDate: request.endDate,
        userId: request.userId,
      });
    } else {
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      const payload: MultiSelectEnpReq = getMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse,
      );

      return await getEnpMultiSelect(payload);
    }
  } catch (error) {
    console.error("[ENP] Error loading ENP:", error);
    return null;
  }
}
