import { getMealsADP, getMealsADPMultiSelect } from "../lib/api";
import { getMultiselectPayLoad } from "../lib/payloads/KPIDetailsPayload";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";
import { AuthorizedSiteState, Filters, MealsADP } from "../types";

export interface LoadMealsADPRequest {
  regionId: number;
  userId: number;
  startDate: string; // formatted as API expects
  endDate: string; // formatted as API expects
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire MealsADP data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 *
 * Note: MealsADP is a bundled migration unit containing all meal types
 * (Breakfast, Lunch, Snack, Supper). These KPIs share the same backend
 * refresh unit and state, so they are loaded together rather than separately.
 *
 * Authorization-first decision:
 * - SchoolCafe (hasAuthorization): Always use MultiSelect with authorized scope
 * - PrimeroEdge (no authorization): Preserve existing behavior (Region API when no filters)
 */
export async function loadMealsADP(
  request: LoadMealsADPRequest
): Promise<MealsADP | null> {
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
      return await getMealsADPMultiSelect(payload);
    }

    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      return await getMealsADP(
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
      return await getMealsADPMultiSelect(payload);
    }
  } catch (error) {
    console.error("[MEALS_ADP] Error loading MealsADP:", error);
    return null;
  }
}
