import { getInventoryRateInfo, getMultiSelectInventoryRateInfo } from "../lib/api";
import { InventoryRateOverviewResponse, AuthorizedSiteState, Filters } from "../types";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";

export interface LoadInventoryTurnoverRateRequest {
  regionId: number;
  userId: number;
  startDate: string;
  endDate: string;
  selectedTimeframe: number;
  noFilters: boolean;
  filters?: Filters;
  authorizedSites?: AuthorizedSiteState;
}

/**
 * Acquire Inventory Turnover Rate data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 */
export async function loadInventoryTurnoverRate(
  request: LoadInventoryTurnoverRateRequest
): Promise<InventoryRateOverviewResponse | null> {
  try {
    console.log("[INVENTORY_TURNOVER_RATE] loadInventoryTurnoverRate called", {
      noFilters: request.noFilters,
      hasAuthorizedSites: !!request.authorizedSites,
      hasAuthorization: request.authorizedSites?.hasAuthorization ?? false,
    });

    // Determine site scope based on authorization availability
    const hasAuthorizationSource =
      request.authorizedSites?.hasAuthorization ?? false;

    console.log("[INVENTORY_TURNOVER_RATE] Authorization check:", {
      hasAuthorizationSource,
      noFilters: request.noFilters,
    });

    // **SchoolCafe path:** Authorization available → always use MultiSelect
    if (hasAuthorizationSource) {
      console.log("[INVENTORY_TURNOVER_RATE] SchoolCafe path: using MultiSelect with authorized scope");

      let filtersToUse = request.filters || { siteIdList: [], siteTypeIdList: [] };

      const authorizedScope = buildAuthorizedMultiSelectScope(
        request.authorizedSites!,
        filtersToUse
      );

      console.log("[INVENTORY_TURNOVER_RATE] After authorized scope:", {
        siteIdList: authorizedScope.siteIdList,
        siteTypeIdList: authorizedScope.siteTypeIdList,
      });

      return await getMultiSelectInventoryRateInfo({
        startDate: request.startDate,
        endDate: request.endDate,
        regionId: request.regionId,
        userId: request.userId,
        dateRangeId: request.selectedTimeframe,
        siteIdList: authorizedScope.siteIdList,
        siteTypeIdList: authorizedScope.siteTypeIdList,
      });
    }

    // **PE path:** No authorization source → preserve existing behavior
    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      console.log("[INVENTORY_TURNOVER_RATE] PE path: Using getInventoryRateInfo (no filters, Region API)");
      return await getInventoryRateInfo(
        0,
        request.regionId,
        request.startDate,
        request.endDate,
        request.userId,
        request.selectedTimeframe
      );
    } else {
      console.log("[INVENTORY_TURNOVER_RATE] PE path: Using MultiSelect with selected filters");
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      return await getMultiSelectInventoryRateInfo({
        startDate: request.startDate,
        endDate: request.endDate,
        regionId: request.regionId,
        userId: request.userId,
        dateRangeId: request.selectedTimeframe,
        siteIdList: filtersToUse.siteIdList,
        siteTypeIdList: filtersToUse.siteTypeIdList,
      });
    }
  } catch (error) {
    console.error("[INVENTORY_TURNOVER_RATE] Error loading Inventory Turnover Rate:", error);
    return null;
  }
}
