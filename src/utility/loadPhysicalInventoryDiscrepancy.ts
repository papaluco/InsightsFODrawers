import { getPhysicalInventoryDiscrepancy, getMultiSelectPhysicalInventoryDiscrepancy } from "../lib/api";
import { PhysicalInventoryDiscrepancyResponse } from "../types/inventoryRateOver";
import { getPeAllSchoolsScope } from "./buildAuthorizedScope";

export interface LoadPhysicalInventoryDiscrepancyRequest {
  regionId: number;
  userId: number;
  startDate: string;
  endDate: string;
  selectedTimeframe: number;
  noFilters: boolean;
  filters?: any;
}

/**
 * Acquire Physical Inventory Discrepancy data from the backend.
 * Pure function: acquires data only, no side effects.
 * Caller responsible for error handling and state updates.
 */
export async function loadPhysicalInventoryDiscrepancy(
  request: LoadPhysicalInventoryDiscrepancyRequest
): Promise<PhysicalInventoryDiscrepancyResponse | null> {
  try {
    // All Schools: MultiSelect with every loaded site (Region API only until sites load)
    const allSchools = request.noFilters ? getPeAllSchoolsScope() : null;
    if (request.noFilters && !allSchools) {
      return await getPhysicalInventoryDiscrepancy(
        0,
        request.regionId,
        request.startDate,
        request.endDate,
        request.userId,
        request.selectedTimeframe
      );
    } else {
      return await getMultiSelectPhysicalInventoryDiscrepancy({
        startDate: request.startDate,
        endDate: request.endDate,
        regionId: request.regionId,
        userId: request.userId,
        dateRangeId: request.selectedTimeframe,
        siteIdList: allSchools?.siteIdList ?? request.filters?.siteIdList ?? [],
        siteTypeIdList: allSchools?.siteTypeIdList ?? request.filters?.siteTypeIdList ?? [],
      });
    }
  } catch (error) {
    console.error("Error loading Physical Inventory Discrepancy:", error);
    return null;
  }
}
