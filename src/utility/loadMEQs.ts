import { getMeqInfo, getMeqMultiSelect } from "../lib/api";
import { getMultiselectPayLoad } from "../lib/payloads/KPIDetailsPayload";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";
import { AuthorizedSiteState, Filters, MealEquivalentResponse } from "../types";

export interface LoadMEQsRequest {
  regionId: number;
  userId: number;
  startDate: string; // formatted as API expects
  endDate: string; // formatted as API expects
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire MEQs data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 *
 * Authorization-first decision:
 * - SchoolCafe (hasAuthorization): Always use MultiSelect with authorized scope
 * - PrimeroEdge (no authorization): Preserve existing behavior (Region API when no filters)
 */
export async function loadMEQs(
  request: LoadMEQsRequest
): Promise<MealEquivalentResponse | null> {
  try {
    const hasAuthorizationSource =
      request.authorizedSites?.hasAuthorization ?? false;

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

      const payload = getMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse
      );
      return await getMeqMultiSelect(payload);
    }

    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      return await getMeqInfo(
        0,
        request.regionId,
        request.startDate,
        request.endDate,
        request.userId
      );
    } else {
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      const payload = getMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse
      );
      return await getMeqMultiSelect(payload);
    }
  } catch (error) {
    console.error("[MEQS] Error loading MEQs:", error);
    return null;
  }
}
