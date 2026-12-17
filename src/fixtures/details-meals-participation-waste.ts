import type { MealADPDetailData, MealsADP, WasteMetrics } from "../types";
import type { MealsEligibility } from "../components/distribution/order-details/types";
import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED, type Scenario } from "./_common";

/** Breakfast / Lunch / Snack / Supper drawer payload (MealADPDetailData; `mealType` selects the KPI). */
const adp = (mealType: string, benchmark: number | undefined, status: number | undefined): MealADPDetailData => ({
  freeEnrolled: 4210, reducedEnrolled: 640, paidEnrolled: 5150,
  freeADA: 3990, reducedADA: 600, paidADA: 4890,
  freeMeals: 61000, reducedMeals: 8100, paidMeals: 52350,
  freeADP: 340, reducedADP: 45, paidADP: 292,
  freeADPPercentage: 8.5, reducedADPPercentage: 7.5, paidADPPercentage: 6.0,
  freeParticipationPercentage: 81, reducedParticipationPercentage: 70, paidParticipationPercentage: 55,
  totalParticipationPercentage: 64.2,
  servingDays: 180, attendanceFactor: 95, mealType,
  totalEnrolled: 10000, totalADA: 9480, totalMeals: 121450, totalADP: 677, totalADPPercentage: 7.1,
  benchmark, benchmarkStatusId: status,
});
export const mealParticipation: Scenario<MealADPDetailData> = {
  favorable: adp("Lunch", 6.5, ACHIEVED),
  unfavorable: adp("Lunch", 8.5, NOT_ACHIEVED),
  notConfigured: adp("Lunch", undefined, NOT_CONFIGURED),
  noData: undefined,
};

/** `mealsADP` in the store: the four card values + benchmarks + status ids. */
export const mealsADP: MealsADP = {
  breakfastADPPercentage: 38.2, lunchADPPercentage: 71.5, snackADPPercentage: 22.4, supperADPPercentage: 12.9,
  breakfastBenchmark: 35, lunchBenchmark: 75, snackBenchmark: 25, supperBenchmark: 0,
  breakfastBenchmarkStatusId: ACHIEVED, lunchBenchmarkStatusId: NOT_ACHIEVED, snackBenchmarkStatusId: NOT_ACHIEVED, supperBenchmarkStatusId: NOT_CONFIGURED,
};

const region = (mealType: string, f: number, r: number, p: number) => {
  const t = f + r + p;
  return { mealType, freeMealCount: f, reducedMealCount: r, paidMealCount: p, freeMealCountPercentage: +(f / t * 100).toFixed(2),
    reducedMealCountPercentage: +(r / t * 100).toFixed(2), paidMealCountPercentage: +(p / t * 100).toFixed(2), totalMealCount: t };
};
const mealsMk = (benchmark: number, status: number): MealsEligibility => ({
  programMealsList: [{
    programDescription: "School Nutrition Program", programShortDescription: "SNP",
    freeMealCount: 70000, reducedMealCount: 9000, paidMealCount: 61000, totalMealCount: 140000,
    freeMealCountPercentage: 50, reducedMealCountPercentage: 6.43, paidMealCountPercentage: 43.57, mealCountPercentage: 92.1,
    mealsRegionList: [region("Breakfast", 20000, 3000, 14000), region("Lunch", 45000, 5500, 40000), region("Snack", 5000, 500, 7000)],
  }, {
    programDescription: "Child and Adult Care Food Program", programShortDescription: "CACFP",
    freeMealCount: 8000, reducedMealCount: 600, paidMealCount: 3400, totalMealCount: 12000,
    freeMealCountPercentage: 66.67, reducedMealCountPercentage: 5, paidMealCountPercentage: 28.33, mealCountPercentage: 7.9,
    mealsRegionList: [region("Supper", 8000, 600, 3400)],
  }],
  programTotalFreeMealCount: 78000, programTotalReducedMealCount: 9600, programTotalPaidMealCount: 64400, programTotalMealCount: 152000,
  programTotalFreeMealCountPercentage: 51.3, programTotalReducedMealCountPercentage: 6.3, programTotalPaidMealCountPercentage: 42.4,
  servingDays: 180,
  totalBreakfastMealCount: 37000, totalLunchMealCount: 90500, totalSnackMealCount: 12500, totalSupperMealCount: 12000,
  totalBreakfastLunchSnackMeals: 140000, totalFreeMealCount: 78000, totalReducedMealCount: 9600, totalPaidMealCount: 64400,
  totalMealCount: 152000, totalFreeMealCountPercentage: 51.3, totalReducedMealCountPercentage: 6.3, totalPaidMealCountPercentage: 42.4,
  freeParticipationPercentage: 81, reducedParticipationPercentage: 70, paidParticipationPercentage: 55,
  benchmark, benchmarkStatusId: status,
});
export const meals: Scenario<MealsEligibility> = {
  favorable: mealsMk(140000, ACHIEVED), unfavorable: mealsMk(170000, NOT_ACHIEVED), notConfigured: mealsMk(0, NOT_CONFIGURED), noData: undefined,
};

const waste = (benchmark: number, status: number, diff: number, diffPct: number): WasteMetrics => ({
  plannedPortion: 52000, producedPortion: 54000, servedPortion: 48800, totalWastePortion: 3100,
  carryOverInPortion: 1200, carryoverPortion: 900, returnToStockPortion: 1100,
  totalWasteValue: 4210.5, plannedPercentage: 100, producedPercentage: 103.85, servedPercentage: 93.85, totalWastePercentage: 5.74,
  spoilage: 1250.25, productionWastage: 2960.25, totalWasteValueDecimal: 4210.5,
  benchmark, isWasteBenchmarkPercentage: false, benchmarkStatusId: status, wasteDifference: diff, wasteDifferencePercentage: diffPct,
  servedToPlannedPercentage: 93.85, servedToProducedPercentage: 90.37, carryoverPercentage: 1.67, returnToStockPercentage: 2.04,
});
export const wasteDetails: Scenario<WasteMetrics> = {
  favorable: waste(5000, ACHIEVED, -789.5, -15.79),
  unfavorable: waste(3000, NOT_ACHIEVED, 1210.5, 40.35),
  notConfigured: waste(0, NOT_CONFIGURED, 0, 0),
  noData: undefined,
};
