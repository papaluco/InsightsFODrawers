import { KPI_TYPES } from "../constants";
import { KpiRefreshRequest } from "../types/kpi";
import { loadMeals, type LoadMealsRequest } from "./loadMeals";
import { loadWaste, type LoadWasteRequest } from "./loadWaste";
import { loadRevenue, type LoadRevenueRequest } from "./loadRevenue";
import { loadMEQs, type LoadMEQsRequest } from "./loadMEQs";
import { loadMealsADP, type LoadMealsADPRequest } from "./loadMealsADP";
import { loadEcoDis, type LoadEcoDisRequest } from "./loadEcoDis";
import { loadInventoryTurnoverRate, type LoadInventoryTurnoverRateRequest } from "./loadInventoryTurnoverRate";
import { loadPhysicalInventoryDiscrepancy, type LoadPhysicalInventoryDiscrepancyRequest } from "./loadPhysicalInventoryDiscrepancy";
import { loadMplh, type LoadMplhRequest } from "./loadMplh";
import { loadALaCarte, type LoadALaCarteRequest } from "./loadALaCarte";
import { loadReimbursables, type LoadReimbursablesRequest } from "./loadReimbursables";
import { loadInventoryValue, type LoadInventoryValueRequest } from "./loadInventoryValue";
import { loadPna, type LoadPnaRequest } from "./loadPna";
import { loadEnp, type LoadEnpRequest } from "./loadEnp";
import type { MealsEligibility } from "../components/distribution/order-details/types";
import type { WasteMetrics, RevenuePayload, MealEquivalentResponse, MealsADP, EcoDisadvantage, InventoryValuePayload, ExceptionDetails } from "../types";
import type { InventoryRateOverviewResponse, PhysicalInventoryDiscrepancyResponse } from "../types/inventoryRateOver";
import type { MplhRegionResponse, MplhSiteResponse, AlaCarteRegionResponse, AlaCarteSiteResponse, ReimbursablesRegionResponse, ReimbursablesSiteResponse, PnaRegionResponse, PnaSiteResponse, EnpRegionResponse, EnpSiteResponse } from "../types/dashboard";

/**
 * Dependencies injected for KPI refresh execution.
 * Caller (Dashboard) owns the request context (dateRange, filters, etc.)
 * and passes already-built requests to the refresh layer.
 *
 * Scales naturally: add loadRevenue/revenueRequest/setRevenueInfo/etc. as more KPIs are supported.
 */
export interface KpiRefreshExecutionContext {
  // EcoDis
  ecoDisRequest: LoadEcoDisRequest;
  loadEcoDis: typeof loadEcoDis;
  setEcoDis: (data: EcoDisadvantage) => void;
  clearEcoDis: () => void;
  // Inventory Turnover Rate
  inventoryTurnoverRateRequest: LoadInventoryTurnoverRateRequest;
  loadInventoryTurnoverRate: typeof loadInventoryTurnoverRate;
  setInventoryRateOverview: (data: InventoryRateOverviewResponse | null) => void;
  clearInventoryRateOverview: () => void;
  // Physical Inventory Discrepancy
  physicalInventoryDiscrepancyRequest: LoadPhysicalInventoryDiscrepancyRequest;
  loadPhysicalInventoryDiscrepancy: typeof loadPhysicalInventoryDiscrepancy;
  setPhysicalInventoryDiscrepancyInfo: (data: PhysicalInventoryDiscrepancyResponse | null) => void;
  clearPhysicalInventoryDiscrepancyInfo: () => void;
  // MPLH
  mplhRequest: LoadMplhRequest;
  loadMplh: typeof loadMplh;
  setMplhInfo: (data: MplhRegionResponse | MplhSiteResponse | null) => void;
  clearMplhInfo: () => void;
  // A La Carte
  alaCarteRequest: LoadALaCarteRequest;
  loadALaCarte: typeof loadALaCarte;
  setAlaCarteInfo: (data: AlaCarteRegionResponse | AlaCarteSiteResponse | null) => void;
  clearAlaCarteInfo: () => void;
  // Reimbursables
  reimbursablesRequest: LoadReimbursablesRequest;
  loadReimbursables: typeof loadReimbursables;
  setReimbursablesInfo: (data: ReimbursablesRegionResponse | ReimbursablesSiteResponse | null) => void;
  clearReimbursablesInfo: () => void;
  // Inventory Value
  inventoryValueRequest: LoadInventoryValueRequest;
  loadInventoryValue: typeof loadInventoryValue;
  setInventoryInfo: (data: InventoryValuePayload | ExceptionDetails | null) => void;
  clearInventoryInfo: () => void;
  // PNA
  pnaRequest: LoadPnaRequest;
  loadPna: typeof loadPna;
  setPnaInfo: (data: PnaRegionResponse | PnaSiteResponse | null) => void;
  clearPnaInfo: () => void;
  // ENP
  enpRequest: LoadEnpRequest;
  loadEnp: typeof loadEnp;
  setEnpInfo: (data: EnpRegionResponse | EnpSiteResponse | null) => void;
  clearEnpInfo: () => void;
  // Meals
  mealsRequest: LoadMealsRequest;
  loadMeals: typeof loadMeals;
  setMealRegionDetails: (data: MealsEligibility) => void;
  clearMealRegionDetails: () => void;
  // Waste
  wasteRequest: LoadWasteRequest;
  loadWaste: typeof loadWaste;
  setWasteRegionDetails: (data: WasteMetrics) => void;
  clearWasteRegionDetails: () => void;
  // Revenue
  revenueRequest: LoadRevenueRequest;
  loadRevenue: typeof loadRevenue;
  setRevenueRegionDetails: (data: RevenuePayload) => void;
  clearRevenueRegionDetails: () => void;
  // MEQs
  meqRequest: LoadMEQsRequest;
  loadMEQs: typeof loadMEQs;
  setMeqs: (data: MealEquivalentResponse) => void;
  clearMeqs: () => void;
  // MealsADP (bundled migration unit for Breakfast, Lunch, Snack, Supper)
  mealsAdpRequest: LoadMealsADPRequest;
  loadMealsADP: typeof loadMealsADP;
  setMealsADP: (data: MealsADP) => void;
  clearMealsADP: () => void;
}

/**
 * Execute refresh for KPIs that changed in configuration.
 * Handles only enabled/disabled state changes (not reorder, which is UI-only).
 *
 * Currently supports Meals and Waste. Will expand as more KPI loaders are extracted.
 *
 * Pure execution: consumes KpiRefreshRequest contract, doesn't care how it was built.
 * Caller owns the request context (dateRange, filters, etc.) and passes already-built requests.
 * No assumptions about store implementation—all dependencies injected.
 *
 * @param request - What changed (enabledIds, disabledIds, reorderedIds)
 * @param context - Injected dependencies: pre-built request contexts, loaders, and setters
 */
export async function refreshAffectedKpis(
  request: KpiRefreshRequest,
  context: KpiRefreshExecutionContext
): Promise<void> {
  // Helper to validate response has data before setting
  const hasData = (obj?: unknown): obj is Record<string, unknown> => {
    if (!obj) return false;
    if (typeof obj !== "object") return false;
    return Object.keys(obj as Record<string, unknown>).length > 0;
  };

  // Handle EcoDis enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.ECODIS)) {
    const ecoDisResult = await context.loadEcoDis(context.ecoDisRequest);

    if (ecoDisResult && hasData(ecoDisResult)) {
      context.setEcoDis(ecoDisResult);
    }
  }

  // Handle EcoDis disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.ECODIS)) {
    context.clearEcoDis();
  }

  // Handle Inventory Turnover Rate enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.INVENTORY_TURNOVER_RATE)) {
    const inventoryRateResult = await context.loadInventoryTurnoverRate(context.inventoryTurnoverRateRequest);

    if (inventoryRateResult && hasData(inventoryRateResult)) {
      context.setInventoryRateOverview(inventoryRateResult);
    }
  }

  // Handle Inventory Turnover Rate disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.INVENTORY_TURNOVER_RATE)) {
    context.clearInventoryRateOverview();
  }

  // Handle Physical Inventory Discrepancy enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY)) {
    const physicalInventoryResult = await context.loadPhysicalInventoryDiscrepancy(context.physicalInventoryDiscrepancyRequest);

    if (physicalInventoryResult && hasData(physicalInventoryResult)) {
      context.setPhysicalInventoryDiscrepancyInfo(physicalInventoryResult);
    }
  }

  // Handle Physical Inventory Discrepancy disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY)) {
    context.clearPhysicalInventoryDiscrepancyInfo();
  }

  // Handle MPLH enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.MPLH)) {
    const mplhResult = await context.loadMplh(context.mplhRequest);

    if (mplhResult && hasData(mplhResult)) {
      // Wrap flat response in mplhRegion to match expected store structure (match useDashboardApi behavior)
      if ("mplhRegion" in mplhResult) {
        context.setMplhInfo(mplhResult as unknown as MplhRegionResponse);
      } else if ("mplh" in mplhResult) {
        context.setMplhInfo({ mplhRegion: mplhResult } as unknown as MplhRegionResponse);
      }
    }
  }

  // Handle MPLH disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.MPLH)) {
    context.clearMplhInfo();
  }

  // Handle A La Carte enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.A_LA_CARTE)) {
    const alaCarteResult = await context.loadALaCarte(context.alaCarteRequest);

    if (alaCarteResult && hasData(alaCarteResult)) {
      // Wrap flat response in alacarteRegion to match expected store structure (match useDashboardApi behavior)
      if ("alacarteRegion" in alaCarteResult) {
        context.setAlaCarteInfo(alaCarteResult as unknown as AlaCarteRegionResponse);
      } else if ("totalAlaCarte" in alaCarteResult) {
        context.setAlaCarteInfo({ alacarteRegion: alaCarteResult } as unknown as AlaCarteRegionResponse);
      }
    }
  }

  // Handle A La Carte disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.A_LA_CARTE)) {
    context.clearAlaCarteInfo();
  }

  // Handle Reimbursables enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.REIMBURSABLES)) {
    const reimbursablesResult = await context.loadReimbursables(context.reimbursablesRequest);

    if (reimbursablesResult && hasData(reimbursablesResult)) {
      // Wrap flat response in reimbursablesRegion to match expected store structure (match useDashboardApi behavior)
      if ("reimbursablesRegion" in reimbursablesResult) {
        context.setReimbursablesInfo(reimbursablesResult as unknown as ReimbursablesRegionResponse);
      } else if ("totalStudentReimbursable" in reimbursablesResult) {
        context.setReimbursablesInfo({ reimbursablesRegion: reimbursablesResult } as unknown as ReimbursablesRegionResponse);
      }
    }
  }

  // Handle Reimbursables disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.REIMBURSABLES)) {
    context.clearReimbursablesInfo();
  }

  // Handle Inventory Value enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.INVENTORY)) {
    const inventoryValueResult = await context.loadInventoryValue(context.inventoryValueRequest);

    if (inventoryValueResult && hasData(inventoryValueResult)) {
      context.setInventoryInfo(inventoryValueResult);
    }
  }

  // Handle Inventory Value disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.INVENTORY)) {
    context.clearInventoryInfo();
  }

  // Handle PNA enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.PNA)) {
    const pnaResult = await context.loadPna(context.pnaRequest);

    if (pnaResult && hasData(pnaResult)) {
      // Wrap flat response in pnaRegion to match expected store structure (match useDashboardApi behavior)
      if ("pnaRegion" in pnaResult) {
        context.setPnaInfo(pnaResult as unknown as PnaRegionResponse);
      } else if ("pnaPercentage" in pnaResult) {
        context.setPnaInfo({ pnaRegion: pnaResult } as unknown as PnaRegionResponse);
      }
    }
  }

  // Handle PNA disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.PNA)) {
    context.clearPnaInfo();
  }

  // Handle ENP enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.ENP)) {
    const enpResult = await context.loadEnp(context.enpRequest);

    if (enpResult && hasData(enpResult)) {
      // Wrap flat response in enpRegion to match expected store structure (match useDashboardApi behavior)
      if ("enpRegion" in enpResult) {
        context.setEnpInfo(enpResult as unknown as EnpRegionResponse);
      } else if ("enpPercentage" in enpResult) {
        context.setEnpInfo({ enpRegion: enpResult } as unknown as EnpRegionResponse);
      }
    }
  }

  // Handle ENP disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.ENP)) {
    context.clearEnpInfo();
  }

  // Handle Meals enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.MEALS)) {
    const mealsResult = await context.loadMeals(context.mealsRequest);

    if (mealsResult && hasData(mealsResult)) {
      context.setMealRegionDetails(mealsResult);
    }
  }

  // Handle Meals disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.MEALS)) {
    context.clearMealRegionDetails();
  }

  // Handle Waste enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.WASTE)) {
    const wasteResult = await context.loadWaste(context.wasteRequest);

    if (wasteResult && hasData(wasteResult)) {
      context.setWasteRegionDetails(wasteResult);
    }
  }

  // Handle Waste disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.WASTE)) {
    context.clearWasteRegionDetails();
  }

  // Handle Revenue enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.REVENUE)) {
    const revenueResult = await context.loadRevenue(context.revenueRequest);

    if (revenueResult && hasData(revenueResult)) {
      context.setRevenueRegionDetails(revenueResult);
    }
  }

  // Handle Revenue disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.REVENUE)) {
    context.clearRevenueRegionDetails();
  }

  // Handle MEQs enable (OFF → ON)
  if (request.enabledIds.includes(KPI_TYPES.MEQS)) {
    const meqResult = await context.loadMEQs(context.meqRequest);

    if (meqResult && hasData(meqResult)) {
      context.setMeqs(meqResult);
    }
  }

  // Handle MEQs disable (ON → OFF)
  if (request.disabledIds.includes(KPI_TYPES.MEQS)) {
    context.clearMeqs();
  }

  // Handle MealsADP enable (OFF → ON)
  // MealsADP is a bundled migration unit: if ANY meal type (Breakfast, Lunch, Snack, Supper) is enabled, load it
  const mealTypesEnabled = request.enabledIds.some((id) =>
    [KPI_TYPES.BREAKFAST, KPI_TYPES.LUNCH, KPI_TYPES.SNACK, KPI_TYPES.SUPPER].includes(id)
  );

  if (mealTypesEnabled) {
    const mealsAdpResult = await context.loadMealsADP(context.mealsAdpRequest);

    if (mealsAdpResult && hasData(mealsAdpResult)) {
      context.setMealsADP(mealsAdpResult);
    }
  }

  // Handle MealsADP disable (ON → OFF)
  // Only clear if ALL meal types are disabled
  const mealTypesList = [KPI_TYPES.BREAKFAST, KPI_TYPES.LUNCH, KPI_TYPES.SNACK, KPI_TYPES.SUPPER];
  const allMealTypesDisabled = mealTypesList.every((mealType) => request.disabledIds.includes(mealType));

  if (allMealTypesDisabled) {
    context.clearMealsADP();
  }

  // Note: reorderedIds don't require data refresh—just UI reordering
  // Those are handled purely in the UI layer
}