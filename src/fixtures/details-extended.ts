import type {
  AlaCarteRegionResponse, BaseAlaCarte, BaseReimbursables, EnpDetailsResponse, EnpRegionResponse,
  MplhDetailsResponse, MplhRegionResponse, MplhSiteResponse, PnaDetailsResponse, PnaRegionResponse,
  ReimbursablesRegionResponse, MplhMealEquivalentFactors,
} from "../types";
import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED, type Scenario } from "./_common";

// ---- A La Carte ------------------------------------------------------------
const alc = (benchmark: number, status: number, diff: number, pct: number): BaseAlaCarte => ({
  studentBreakfastItemsAlaCarte: 9120, studentLunchItemsAlaCarte: 48210.5, studentSnackItemsAlaCarte: 6310.25, studentSupperItemsAlaCarte: 1220,
  studentSecondMeal: 5410, adultItems: 7340, totalAlaCarte: 77610.75, benchmark, servingDays: 90, benchmarkStatusId: status,
  alaCarteDifference: diff, alaCarteDifferencePercentage: pct,
});
export const alaCarte: Scenario<AlaCarteRegionResponse> = {
  favorable: { alacarteRegion: alc(70000, ACHIEVED, 7610.75, 10.87) },
  unfavorable: { alacarteRegion: alc(90000, NOT_ACHIEVED, -12389.25, -13.77) },
  notConfigured: { alacarteRegion: alc(0, NOT_CONFIGURED, 77610.75, 0) },
  noData: undefined,
};

// ---- Reimbursement ---------------------------------------------------------
const reimb = (benchmark: number, status: number, diff: number, pct: number): BaseReimbursables => ({
  studentReimbursableFree: 96210.25, studentReimbursableReduced: 8120.75, studentReimbursablePaid: 3120.1, totalStudentReimbursable: 107451.1,
  benchmark, servingDays: 90, benchmarkStatusId: status, reimbursablesDifference: diff, reimbursablesDifferencePercentage: pct,
});
export const reimbursables: Scenario<ReimbursablesRegionResponse> = {
  favorable: { reimbursablesRegion: reimb(100000, ACHIEVED, 7451.1, 7.45) },
  unfavorable: { reimbursablesRegion: reimb(125000, NOT_ACHIEVED, -17548.9, -14.04) },
  notConfigured: { reimbursablesRegion: reimb(0, NOT_CONFIGURED, 107451.1, 0) },
  noData: undefined,
};

// ---- PNA -------------------------------------------------------------------
const pnaDetail = (benchmark: number, status: number, actual: number): PnaDetailsResponse => ({
  actualPNAPercentage: actual, benchmarkPercentage: benchmark, differencePercentage: +(actual - benchmark).toFixed(2), totalRecords: 4, benchmarkStatusId: status,
  sitePage: {
    sites: [
      { siteId: 101, schoolName: "Lincoln Elementary", enrolled: 520, pnaCount: 30, pnaPercentage: 5.77, benchmarkPercentage: benchmark, differencePercentage: +(5.77 - benchmark).toFixed(2), benchmarkStatusId: status },
      { siteId: 201, schoolName: "Jefferson Middle School", enrolled: 820, pnaCount: 98, pnaPercentage: 11.95, benchmarkPercentage: benchmark, differencePercentage: +(11.95 - benchmark).toFixed(2), benchmarkStatusId: status === NOT_CONFIGURED ? status : NOT_ACHIEVED },
      { siteId: 301, schoolName: "Westfield High School", enrolled: 1450, pnaCount: 70, pnaPercentage: 4.83, benchmarkPercentage: benchmark, differencePercentage: +(4.83 - benchmark).toFixed(2), benchmarkStatusId: status === NOT_CONFIGURED ? status : ACHIEVED },
    ],
    siteSummary: { totalStudent: 2790, pnaStudent: 198, pnaPercentage: 7.1, benchmarkPercentage: benchmark, differencePercentage: +(7.1 - benchmark).toFixed(2) },
  },
});
export const pnaDetails: Scenario<PnaDetailsResponse> = {
  favorable: pnaDetail(10, ACHIEVED, 7.1), unfavorable: pnaDetail(5, NOT_ACHIEVED, 7.1), notConfigured: pnaDetail(0, NOT_CONFIGURED, 7.1), noData: undefined,
};
/** Dashboard-card/region payload for PNA */
export const pnaRegion: Scenario<PnaRegionResponse> = {
  favorable: { pnaRegion: { pnaStudent: 198, totalStudent: 2790, pnaPercentage: 7.1, benchmarkPercentage: 10, benchmarkStatusId: ACHIEVED } },
  unfavorable: { pnaRegion: { pnaStudent: 198, totalStudent: 2790, pnaPercentage: 7.1, benchmarkPercentage: 5, benchmarkStatusId: NOT_ACHIEVED } },
  notConfigured: { pnaRegion: { pnaStudent: 198, totalStudent: 2790, pnaPercentage: 7.1, benchmarkPercentage: 0, benchmarkStatusId: NOT_CONFIGURED } },
  noData: undefined,
};

// ---- ENP -------------------------------------------------------------------
const mealRow = (id: number, type: string) => ({
  mealTypeId: id, mealType: type,
  freeParticipationCount: 3000, freeParticipationPercentage: 71.3, reducedParticipationCount: 420, reducedParticipationPercentage: 65.6,
  totalParticipationCount: 3420, totalParticipationPercentage: 70.5,
  freeEligibleCount: 4210, freeEligiblePercentage: 100, reducedEligibleCount: 640, reducedEligiblePercentage: 100, totalEligibleCount: 4850, totalEligiblePercentage: 100,
  freeNonParticipationCount: 1210, freeNonParticipationPercentage: 28.7, reducedNonParticipationCount: 220, reducedNonParticipationPercentage: 34.4,
  totalNonParticipationCount: 1430, totalNonParticipationPercentage: 29.5,
});
const enpDetail = (benchmark: number, status: number, actual: number): EnpDetailsResponse => ({
  totalEnrollment: 10000, enpCount: 1430, enpPercentage: actual, actualENPPercentage: actual, avgEnrollment: 9800, avgFreeReducedEnrollment: 4850,
  benchmarkPercentage: benchmark, differencePercentage: +(actual - benchmark).toFixed(2), servingDays: 90, totalRecords: 3, benchmarkStatusId: status,
  mealTypeDetails: [mealRow(1, "Breakfast"), mealRow(2, "Lunch")], mealTypeTotal: mealRow(0, "Total"),
  sitePage: { sites: [
    { siteId: 101, schoolName: "Lincoln Elementary", enrollment: 520, avgEnrollment: 515, freeReducedEnrollment: 290, enpCount: 60, enpPercentage: 20.7, benchmarkPercentage: benchmark, differencePercentage: +(20.7 - benchmark).toFixed(2), benchmarkStatusId: status, servingDays: 90 },
    { siteId: 201, schoolName: "Jefferson Middle School", enrollment: 820, avgEnrollment: 810, freeReducedEnrollment: 360, enpCount: 140, enpPercentage: 38.9, benchmarkPercentage: benchmark, differencePercentage: +(38.9 - benchmark).toFixed(2), benchmarkStatusId: status, servingDays: 90, isNeedsAttention: status === NOT_ACHIEVED },
  ] },
});
export const enpDetails: Scenario<EnpDetailsResponse> = {
  favorable: enpDetail(35, ACHIEVED, 29.5), unfavorable: enpDetail(20, NOT_ACHIEVED, 29.5), notConfigured: enpDetail(0, NOT_CONFIGURED, 29.5), noData: undefined,
};
export const enpRegion: Scenario<EnpRegionResponse> = {
  favorable: { enpRegion: { totalEnrollment: 10000, enpCount: 1430, enpPercentage: 29.5, benchmarkPercentage: 35, benchmarkStatusId: ACHIEVED } },
  unfavorable: { enpRegion: { totalEnrollment: 10000, enpCount: 1430, enpPercentage: 29.5, benchmarkPercentage: 20, benchmarkStatusId: NOT_ACHIEVED } },
  notConfigured: { enpRegion: { totalEnrollment: 10000, enpCount: 1430, enpPercentage: 29.5, benchmarkPercentage: 0, benchmarkStatusId: NOT_CONFIGURED } },
  noData: undefined,
};

// ---- MPLH ------------------------------------------------------------------
export const mplhFactors: MplhMealEquivalentFactors = {
  breakfastMealEquivalents: 0.33, lunchMealEquivalents: 1, snackMealEquivalents: 0.25,
  adultBreakfastMealEquivalents: 0.33, adultLunchMealEquivalents: 1, adultSnackMealEquivalents: 0.25,
  supperMealEquivalents: 1, adultSupperMealEquivalents: 1, alacarteMealEquivalents: 3.6,
};
const mplhDetail = (benchmark: number | null, status: number, mplh: number): MplhDetailsResponse => {
  const sites = [
    { siteId: 101, siteName: "Lincoln Elementary", breakfastMeals: 9000, lunchMeals: 22000, snackMeals: 1500, supperMeals: 0, adultBreakfastMeals: 120, adultLunchMeals: 300, adultSnackMeals: 0, adultSupperMeals: 0, alaCarteSaleAmount: 6200, others: 0, totalMealEquivalent: 27500, actualHour: 1250, mplh: 22, benchmark, benchmarkDifference: benchmark == null ? null : +(22 - benchmark).toFixed(2), benchmarkStatusId: status },
    { siteId: 201, siteName: "Jefferson Middle School", breakfastMeals: 6000, lunchMeals: 31000, snackMeals: 2000, supperMeals: 0, adultBreakfastMeals: 80, adultLunchMeals: 400, adultSnackMeals: 0, adultSupperMeals: 0, alaCarteSaleAmount: 14000, others: 0, totalMealEquivalent: 40100, actualHour: 2300, mplh: 17.43, benchmark, benchmarkDifference: benchmark == null ? null : +(17.43 - benchmark).toFixed(2), benchmarkStatusId: status, isNeedsAttention: status === NOT_ACHIEVED },
  ];
  const summaryRow = (siteType: string, actualHour: number, total: number, m: number) => ({
    siteType, actualHour, breakfastMeals: 15000, lunchMeals: 53000, snackMeals: 3500, supperMeals: 0, adultBreakfastMeals: 200, adultLunchMeals: 700,
    adultSnackMeals: 0, adultSupperMeals: 0, alaCarteSaleAmount: 20200, others: 0, totalMealEquivalent: total, mplh: m, benchmark: benchmark ?? 0,
    difference: +(m - (benchmark ?? 0)).toFixed(2), benchmarkStatusId: status,
  });
  return {
    mplh, benchmark, difference: benchmark == null ? null : +(mplh - benchmark).toFixed(2), benchmarkStatusId: status, totalRecords: sites.length,
    sites, mplhMealEquivalentList: [{ mealType: "Breakfast", mealEquivalent: "4,950.00" }, { mealType: "Lunch", mealEquivalent: "53,700.00" }, { mealType: "Snack", mealEquivalent: "875.00" }],
    mealEquivalentFactors: mplhFactors,
    siteTypeSummaryList: [summaryRow("Elementary", 1250, 27500, 22), summaryRow("Middle School", 2300, 40100, 17.43)],
    siteTypeSummaryTotal: summaryRow("Total District", 3550, 67600, mplh),
    sitePage: { sites, siteSummary: { mplh, benchmark: benchmark ?? 0, difference: +(mplh - (benchmark ?? 0)).toFixed(2), totalMealEquivalent: 67600, actualHour: 3550 } },
  };
};
export const mplhDetails: Scenario<MplhDetailsResponse> = {
  favorable: mplhDetail(18, ACHIEVED, 19.04), unfavorable: mplhDetail(24, NOT_ACHIEVED, 19.04), notConfigured: mplhDetail(null, NOT_CONFIGURED, 19.04), noData: undefined,
};
/** MPLH single-site ("school view") — uses MplhDetailsResponse with one site, same shape. */
export const mplhSchoolView: Scenario<MplhDetailsResponse> = {
  favorable: { ...mplhDetails.favorable, sites: [mplhDetails.favorable.sites[0]], sitePage: undefined, siteTypeSummaryList: undefined, siteTypeSummaryTotal: undefined, mplh: 22, benchmark: 18, difference: 4 },
  unfavorable: { ...mplhDetails.unfavorable, sites: [mplhDetails.unfavorable.sites[0]], sitePage: undefined, siteTypeSummaryList: undefined, siteTypeSummaryTotal: undefined, mplh: 22, benchmark: 24, difference: -2 },
  notConfigured: { ...mplhDetails.notConfigured, sites: [mplhDetails.notConfigured.sites[0]], sitePage: undefined, siteTypeSummaryList: undefined, siteTypeSummaryTotal: undefined, mplh: 22, benchmark: null, difference: null },
  noData: undefined,
};
/** Dashboard-card payloads (region + site list) */
export const mplhRegion: MplhRegionResponse = {
  mplhRegion: { actualHour: 3550, breakfastMeals: 15000, lunchMeals: 53000, snackMeals: 3500, summerBreakfastMeals: 0, summerLunchMeals: 0, supperMeals: 0, ffvpMeals: 0, mkmpMeals: 0, adultMeals: 900, alaCarteSaleAmount: 20200, totalMealEquivalent: 67600, benchmark: 18, mplh: 19.04, benchmarkStatusId: ACHIEVED },
  mplhMealEquivalentList: [{ mealType: "Lunch", mealEquivalent: "53700" }],
};
export const mplhSite: MplhSiteResponse = {
  mplhSiteList: [{ siteId: 101, siteName: "Lincoln Elementary", actualHour: 1250, breakfastMeals: 9000, lunchMeals: 22000, snackMeals: 1500, summerBreakfastMeals: 0, summerLunchMeals: 0, supperMeals: 0, ffvpMeals: 0, mkmpMeals: 0, adultMeals: 420, alaCarteSaleAmount: 6200, totalMealEquivalent: 27500, benchmark: 18, mplh: 22, benchmarkStatusId: ACHIEVED }],
  mplhMealEquivalentList: [{ mealType: "Lunch", mealEquivalent: "22000" }],
};
