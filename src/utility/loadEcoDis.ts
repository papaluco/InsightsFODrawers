import { getEcoDis, getEcoDisMultiSelect } from "../lib/api";
import { getEcoDisPayLoad } from "../lib/payloads/KPIDetailsPayload";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";
import { AuthorizedSiteState, EcoDisadvantage, Filters } from "../types";

export interface LoadEcoDisRequest {
  regionId: number;
  userId: number;
  asOfDate: string; // formatted as API expects
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire EcoDis data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 */
export async function loadEcoDis(
  request: LoadEcoDisRequest
): Promise<EcoDisadvantage | null> {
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

      const payload = getEcoDisPayLoad(
        request.asOfDate,
        request.regionId,
        request.userId,
        filtersToUse
      );

      return await getEcoDisMultiSelect(payload);
    }

    // **PE path:** No authorization source → preserve existing behavior
    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      return await getEcoDis(
        0,
        request.regionId,
        request.asOfDate,
        request.userId
      );
    } else {
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      const payload = getEcoDisPayLoad(
        request.asOfDate,
        request.regionId,
        request.userId,
        filtersToUse
      );

      return await getEcoDisMultiSelect(payload);
    }
  } catch (error) {
    console.error("[ECODIS] Error loading EcoDis:", error);
    return null;
  }
}
