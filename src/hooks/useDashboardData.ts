import { useMemo } from "react";
import { useStore } from "../store/useStore";
import { KPI_TYPES } from "../constants";
import { readBenchmarkStatusId } from "../utility/benchmarkStatusColor";
import { getWasteActual } from "../utility/wasteDisplay";
import { buildRevenuePerMeqPayload } from "../utility/revenuePerMeq"; // NXT-80220
import type { MealEquivalentResponse, RevenuePayload } from "../types";

const useDashboardData = (selectedSchools: number[]) => {
  const {
    ecoDis,
    mealRegionDetails,
    mealsADP,
    revenueDetails,
    meqs,
    dateFilterOptions,
    wasteInfo,
    sites,
    inventoryInfo,
    inventoryTurnOverInfo,
    physicalInventoryDiscrepancyInfo,
    mplhInfo,
    pnaInfo,
    enpInfo,
    alacartInfo,
    reimbursablesInfo,
    kpis,
    kpiValues,
    kpiErrors,
  } = useStore();

  // NXT-80220: Revenue per MEQ is derived from the Revenue and MEQs responses already in the store
  const getRevenuePerMeq = (benchmark: number) =>
    buildRevenuePerMeqPayload(
      revenueDetails as RevenuePayload | undefined,
      meqs as MealEquivalentResponse | undefined,
      benchmark,
    );

  // Helper to get the name of the selected school (if not "All Schools")
  const selectedSchoolName = useMemo(() => {
    if (!sites?.siteList.length || !selectedSchools?.length) return "";
    if (selectedSchools[0] === 0) return "";
    const school = sites?.siteList?.find(
      (s) => s.siteId === selectedSchools[0],
    );
    return school ? school.siteName : "";
  }, [sites, selectedSchools]);

  const getExpectedBenchmarkVal = (kpiId: string) => {
    const kpi = kpis?.find((k) => k.preferenceId === kpiId);
    if (!kpi) return null;

    // For Program Access KPI, use the schools data
    switch (kpi.name) {
      case "Eco Dis":
        return ecoDis && "benchmark" in ecoDis ? ecoDis.benchmark : 0;
      case "Meals":
        return mealRegionDetails && "benchmark" in mealRegionDetails
          ? mealRegionDetails.benchmark
          : 0;
      case "Lunch":
        return mealsADP && "lunchBenchmark" in mealsADP
          ? (mealsADP as any).lunchBenchmark
          : 0;
      case "Breakfast":
        return mealsADP && "breakfastBenchmark" in mealsADP
          ? (mealsADP as any).breakfastBenchmark
          : 0;
      case "Snack":
        return mealsADP && "snackBenchmark" in mealsADP
          ? (mealsADP as any).snackBenchmark
          : 0;
      case "Supper":
        return mealsADP && "supperBenchmark" in mealsADP
          ? (mealsADP as any).supperBenchmark
          : 0;
      case "Revenue":
        return revenueDetails && "benchmark" in revenueDetails
          ? (revenueDetails as any).benchmark
          : 0;
      case "MEQs":
        return meqs && "benchmark" in meqs ? (meqs as any).benchmark : 0;
      case KPI_TYPES.REVENUE_PER_MEQ: // NXT-80220: the configured benchmark (KPI.goal)
        return kpi.goal ?? 0;
      case "Waste":
        return wasteInfo && "benchmark" in wasteInfo
          ? (wasteInfo as any).benchmark
          : 0;
      case KPI_TYPES.INVENTORY_TURNOVER_RATE: {
        const turnoverRate =
          inventoryTurnOverInfo?.inventoryTurnoverRateOverview?.benchmark;
        return turnoverRate ?? 0;
      }
      case KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY: {
        const discrepancy =
          physicalInventoryDiscrepancyInfo?.discrepancyPercentageOfTotalInv;
        return discrepancy ?? 0;
      }
      case KPI_TYPES.MPLH: {
        const mplhBenchmark = mplhInfo?.mplhRegion?.benchmark;
        return mplhBenchmark ?? 0;
      }
      case KPI_TYPES.PNA: {
        const pnaBenchmark = pnaInfo?.pnaRegion?.benchmarkPercentage;
        return pnaBenchmark ?? 0;
      }
      case KPI_TYPES.ENP: {
        const enpBenchmark = enpInfo?.enpRegion?.benchmarkPercentage;
        return enpBenchmark ?? 0;
      }
      case KPI_TYPES.A_LA_CARTE: {
        const alacarteBenchmark = alacartInfo?.alacarteRegion?.benchmark;
        return alacarteBenchmark ?? 0;
      }
      case KPI_TYPES.REIMBURSABLES: {
        const reimbursablesBenchmark = reimbursablesInfo?.reimbursablesRegion?.benchmark;
        return reimbursablesBenchmark ?? 0;
      }

      default:
        return null;
    }
  };

  const getAggregatedKPIValue = (kpiId: string) => {
    // if (!kpiValues?.length && !schoolMetrics?.length) return null;

    const kpi = kpis?.find((k) => k.preferenceId === kpiId);
    if (!kpi) return null;
    // For Food Waste KPI, calculate financial impact
    if (kpi.name === "Waste") {
      return wasteInfo && "totalWasteValueDecimal" in wasteInfo
        ? getWasteActual(wasteInfo) ?? 0
        : 0;
    }

    // For Program Access KPI, use the schools data
    if (kpi.name === "Eco Dis") {
      return ecoDis && "ecoDisPercentage" in ecoDis
        ? (ecoDis as any).ecoDisPercentage
        : 0;
    }

    // For Meals Served, calculate from metrics
    if (kpi.name === "Meals") {
      if (
        mealRegionDetails &&
        typeof (mealRegionDetails as any).totalMealCount === "number"
      ) {
        return (mealRegionDetails as any).totalMealCount;
      }
      return 0;
    }

    // For Lunch/Breakfast/Snack/Supper Participation, calculate ADP
    if (["Lunch", "Breakfast", "Snack", "Supper"].includes(kpi.name)) {
      // Get total meals for the period
      let totalMeals = 0;

      // Sum up meals by type
      if (kpi.name === "Breakfast") {
        totalMeals =
          mealsADP && "breakfastADPPercentage" in mealsADP
            ? (mealsADP as any).breakfastADPPercentage
            : 0;
      } else if (kpi.name === "Lunch") {
        totalMeals =
          mealsADP && "lunchADPPercentage" in mealsADP
            ? (mealsADP as any).lunchADPPercentage
            : 0;
      } else if (kpi.name === "Snack") {
        totalMeals =
          mealsADP && "snackADPPercentage" in mealsADP
            ? (mealsADP as any).snackADPPercentage
            : 0;
      } else if (kpi.name === "Supper") {
        totalMeals =
          mealsADP && "supperADPPercentage" in mealsADP
            ? (mealsADP as any).supperADPPercentage
            : 0;
      }

      return totalMeals || 0;
    }

    // For Revenue KPI, calculate from metrics
    if (kpi.name === "Revenue") {
      return revenueDetails && "totalRevenue" in revenueDetails
        ? (revenueDetails as any).totalRevenue
        : 0;
    }
    // For Revenue KPI, calculate from metrics
    if (kpi.name === "MEQs") {
      // Check if meqs is of type MealEquivalentResponse before accessing totalMEQ
      if (meqs && "totalMEQ" in meqs) {
        return (meqs as any).totalMEQ || 0;
      }
      return 0;
    }

    // NXT-80220: Total Revenue ÷ Total MEQs
    if (kpi.name === KPI_TYPES.REVENUE_PER_MEQ) {
      const perMeq = getRevenuePerMeq(kpi.goal ?? 0);
      return perMeq && perMeq.totalMeqs > 0 ? perMeq.totalRevenue / perMeq.totalMeqs : 0;
    }

    if (kpi.name === KPI_TYPES.INVENTORY) {
      return inventoryInfo && "inventoryValue" in inventoryInfo
        ? (inventoryInfo as any).inventoryValue
        : 0;
    }

    if (kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE) {
      const turnoverRate =
        inventoryTurnOverInfo?.inventoryTurnoverRateOverview?.inventoryTurnoverRate;
      return turnoverRate ?? 0;
    }
    if (kpi.name === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY) {
      const discrepancy =
        physicalInventoryDiscrepancyInfo?.discrepancyPercentageOfTotalInv;
      return discrepancy ?? 0;
    }
    if (kpi.name === KPI_TYPES.MPLH) {
      const mplh = mplhInfo?.mplhRegion?.mplh;
      return mplh ?? 0;
    }
    if (kpi.name === KPI_TYPES.PNA) {
      const pna = pnaInfo?.pnaRegion?.pnaPercentage;
      return pna ?? 0;
    }
    if (kpi.name === KPI_TYPES.ENP) {
      const enp = enpInfo?.enpRegion?.enpPercentage;
      return enp ?? 0;
    }
    if (kpi.name === KPI_TYPES.A_LA_CARTE) {
      const alacarte = alacartInfo?.alacarteRegion?.totalAlaCarte;
      return alacarte ?? 0;
    }
    if (kpi.name === KPI_TYPES.REIMBURSABLES) {
      const reimbursables = reimbursablesInfo?.reimbursablesRegion?.totalStudentReimbursable;
      return reimbursables ?? 0;
    }
  };

  const getBenchmarkStatus = (kpiId: string) => {
    const kpi = kpis?.find((k) => k.preferenceId === kpiId);
    if (!kpi) return null;
    switch (kpi.name) {
      case "Eco Dis":   return readBenchmarkStatusId(ecoDis, "benchmarkStatusId");
      case "Meals":     return readBenchmarkStatusId(mealRegionDetails, "benchmarkStatusId");
      case "Breakfast": return readBenchmarkStatusId(mealsADP, "breakfastBenchmarkStatusId");
      case "Lunch":     return readBenchmarkStatusId(mealsADP, "lunchBenchmarkStatusId");
      case "Snack":     return readBenchmarkStatusId(mealsADP, "snackBenchmarkStatusId");
      case "Supper":    return readBenchmarkStatusId(mealsADP, "supperBenchmarkStatusId");
      case "Revenue":   return readBenchmarkStatusId(revenueDetails, "benchmarkStatusId");
      case "MEQs":      return readBenchmarkStatusId(meqs, "benchmarkStatusId");
      case KPI_TYPES.REVENUE_PER_MEQ: return getRevenuePerMeq(kpi.goal ?? 0)?.benchmarkStatusId ?? null; // NXT-80220
      case "Waste":     return readBenchmarkStatusId(wasteInfo, "benchmarkStatusId");
    }
    if (kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE) {
      const benchmarkStatusId = inventoryTurnOverInfo?.inventoryTurnoverRateOverview?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    if (kpi.name === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY) {
      const discrepancy = physicalInventoryDiscrepancyInfo?.benchmarkStatusId;
      return discrepancy ?? null;
    }
    if (kpi.name === KPI_TYPES.MPLH) {
      const benchmarkStatusId = mplhInfo?.mplhRegion?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    if (kpi.name === KPI_TYPES.PNA) {
      const benchmarkStatusId = pnaInfo?.pnaRegion?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    if (kpi.name === KPI_TYPES.ENP) {
      const benchmarkStatusId = enpInfo?.enpRegion?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    if (kpi.name === KPI_TYPES.A_LA_CARTE) {
      const benchmarkStatusId = alacartInfo?.alacarteRegion?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    if (kpi.name === KPI_TYPES.REIMBURSABLES) {
      const benchmarkStatusId = reimbursablesInfo?.reimbursablesRegion?.benchmarkStatusId;
      return benchmarkStatusId ?? null;
    }
    return null;
  };
  return {
    sites,
    kpis,
    kpiValues,
    kpiErrors,
    getAggregatedKPIValue,
    getExpectedBenchmarkVal,
    dateFilterOptions,
    selectedSchoolName,
    getBenchmarkStatus,
  };
};

export default useDashboardData;

export { useDashboardData };
