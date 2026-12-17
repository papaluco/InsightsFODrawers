import { getInventoryInfo, getInventoryMultiSelect } from "../lib/api";
import { InventoryValuePayload, AuthorizedSiteState, Filters } from "../types";
import { getInventoryMultiselectPayLoad } from "../lib/payloads/KPIDetailsPayload";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "./buildAuthorizedScope";

export interface LoadInventoryValueRequest {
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
 * Acquire Inventory Value data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 */
export async function loadInventoryValue(
  request: LoadInventoryValueRequest
): Promise<InventoryValuePayload | null> {
  try {
    console.log("[INVENTORY_VALUE] loadInventoryValue called", {
      noFilters: request.noFilters,
      hasAuthorizedSites: !!request.authorizedSites,
      hasAuthorization: request.authorizedSites?.hasAuthorization ?? false,
    });

    // Determine site scope based on authorization availability
    const hasAuthorizationSource =
      request.authorizedSites?.hasAuthorization ?? false;

    console.log("[INVENTORY_VALUE] Authorization check:", {
      hasAuthorizationSource,
      noFilters: request.noFilters,
    });

    // **SchoolCafe path:** Authorization available → always use MultiSelect
    if (hasAuthorizationSource) {
      console.log("[INVENTORY_VALUE] SchoolCafe path: using MultiSelect with authorized scope");

      let filtersToUse = request.filters || { siteIdList: [], siteTypeIdList: [] };

      const authorizedScope = buildAuthorizedMultiSelectScope(
        request.authorizedSites!,
        filtersToUse
      );

      console.log("[INVENTORY_VALUE] After authorized scope:", {
        siteIdList: authorizedScope.siteIdList,
        siteTypeIdList: authorizedScope.siteTypeIdList,
      });

      filtersToUse = {
        siteIdList: authorizedScope.siteIdList,
        siteTypeIdList: authorizedScope.siteTypeIdList,
      };

      const payload = getInventoryMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse,
        request.selectedTimeframe,
      );

      console.log("[INVENTORY_VALUE] Calling InventoryValue/MultiSelect with scope:", {
        siteIdList: payload.siteIdList,
        siteTypeIdList: payload.siteTypeIdList,
      });

      return await getInventoryMultiSelect(payload);
    }

    // **PE path:** No authorization source → preserve existing behavior
    // PE All Schools: MultiSelect with every region site (Region API only until sites load)
    const peAllSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !peAllSchools) {
      console.log("[INVENTORY_VALUE] PE path: Using getInventoryInfo (no filters, Region API)");
      return await getInventoryInfo(
        0,
        request.regionId,
        request.startDate,
        request.endDate,
        request.userId,
        request.selectedTimeframe,
      );
    } else {
      console.log("[INVENTORY_VALUE] PE path: Using InventoryValue/MultiSelect with selected filters");
      const filtersToUse = peAllSchools ?? request.filters ?? { siteIdList: [], siteTypeIdList: [] };

      const payload = getInventoryMultiselectPayLoad(
        request.startDate,
        request.endDate,
        request.regionId,
        request.userId,
        filtersToUse,
        request.selectedTimeframe,
      );

      console.log("[INVENTORY_VALUE] Calling InventoryValue/MultiSelect with selected scope:", {
        siteIdList: payload.siteIdList,
        siteTypeIdList: payload.siteTypeIdList,
      });

      return await getInventoryMultiSelect(payload);
    }
  } catch (error) {
    console.error("[INVENTORY_VALUE] Error loading Inventory Value:", error);
    return null;
  }
}
