import { getMplh, getMplhMultiSelect } from "../lib/service/dashboard/mplh";
import { MplhRegionResponse, MplhSiteResponse, MultiSelectMplhReq } from "../types/dashboard";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";
import { AuthorizedSiteState, Filters } from "../types";
import { normalizeFilters } from "../lib/payloads/KPIDetailsPayload";

export interface LoadMplhRequest {
  regionId: number;
  userId: number;
  startDate: string;
  endDate: string;
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire MPLH data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 *
 * Authorization-first decision:
 * - SchoolCafe (hasAuthorization): Always use MultiSelect with authorized scope
 * - PrimeroEdge (no authorization): Preserve existing behavior (Region API when no filters)
 */
export async function loadMplh(
  request: LoadMplhRequest
): Promise<(MplhRegionResponse | MplhSiteResponse) | null> {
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

      // Normalize: specific schools take precedence over site types
      const { siteIdList, siteTypeIdList } = normalizeFilters(filtersToUse);

      const payload: MultiSelectMplhReq = {
        startDate: request.startDate,
        endDate: request.endDate,
        regionId: request.regionId,
        userId: request.userId,
        siteIdList,
        siteTypeIdList,
      };

      return await getMplhMultiSelect(payload);
    }

    // **PE path:** No authorization source → preserve existing behavior
    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      return await getMplh({
        siteId: 0,
        regionId: request.regionId,
        startDate: request.startDate,
        endDate: request.endDate,
        userId: request.userId,
      });
    } else {
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      // Normalize: specific schools take precedence over site types
      const { siteIdList, siteTypeIdList } = normalizeFilters(filtersToUse);

      const payload: MultiSelectMplhReq = {
        startDate: request.startDate,
        endDate: request.endDate,
        regionId: request.regionId,
        userId: request.userId,
        siteIdList,
        siteTypeIdList,
      };

      return await getMplhMultiSelect(payload);
    }
  } catch (error) {
    console.error("[MPLH] Error loading MPLH:", error);
    return null;
  }
}
