import type { EcoDisadvantage, EcoDisSchoolEligibility, MealEquivalent, MealEquivalentResponse, RevenuePayload } from "../types";
import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED, type Scenario } from "./_common";

const revenueBase: Omit<RevenuePayload, "benchmark" | "benchmarkStatusId" | "revenueDifference" | "revenueDifferencePercentage"> = {
  studentFree: 182340.5, studentReimbursableFree: 96210.25, studentReduced: 14220.0, studentReimbursableReduced: 8120.75,
  studentPaid: 241880.4, studentReimbursablePaid: 3120.1, studentSecondMeal: 5410.0, adult: 12980.35,
  totalMeals: 564282.35, totalStudentMealSales: 438440.9, totalStudentMealReimbursement: 107451.1,
  studentBreakfastItemsAlaCarte: 9120.0, studentLunchItemsAlaCarte: 48210.5, studentSnackItemsAlaCarte: 6310.25,
  studentSupperItemsAlaCarte: 1220.0, adultItems: 7340.0, totalAlaCarte: 72200.75,
  cashTaxAmount: 410.2, debitTaxAmount: 1120.4, additionalIncome: 8800.0, totalRevenue: 650813.5, totalRevenueInDecimal: 650813.5,
  tax: 1530.6, totalOther: 10330.6,
};
const mk = (benchmark: number, status: number, diff: number, pct: number): RevenuePayload =>
  ({ ...revenueBase, benchmark, benchmarkStatusId: status, revenueDifference: diff, revenueDifferencePercentage: pct });

export const revenue: Scenario<RevenuePayload> = {
  favorable: mk(600000, ACHIEVED, 50813.5, 8.47),
  unfavorable: mk(720000, NOT_ACHIEVED, -69186.5, -9.61),
  notConfigured: mk(0, NOT_CONFIGURED, 650813.5, 0),
  noData: undefined,
};

// Same shape as the real API: the category is a ready-made phrase that includes the count or dollars, and the
// factor is display text (the * marks the meal equivalent rate explained in About This Metric).
const meqRow = (mealType: string, mealCount: number, phrase: string, factor: string): MealEquivalent => ({
  mealType, mealCount, saleAmount: "$0.00", mealEquivalentFactor: factor, reimbursementRate: "$0.00",
  meq: mealCount * Number(factor), mealCategory: `${mealCount.toLocaleString("en-US")} ${phrase}`, symbolText: "x",
});
const meqList: MealEquivalent[] = [
  meqRow("Snack", 9800, "student after-school snacks", "0.33"),
  meqRow("Snack", 620, "adult after-school snacks", "0.67"),
  meqRow("Breakfast", 48210, "student reimbursable breakfasts", "0.67"),
  meqRow("Lunch", 107309, "student reimbursable lunches", "1.00"),
  meqRow("Breakfast", 390, "adult non-reimbursable breakfasts", "0.67"),
  meqRow("Lunch", 1240, "adult non-reimbursable lunches", "1.00"),
  { mealType: "A La Carte", mealCount: 0, saleAmount: "$72,200.75", mealEquivalentFactor: "4.78*", reimbursementRate: "$0.00", meq: 72200.75 / 4.78, mealCategory: "$72,200.75 dollars in non-program food sales", symbolText: "÷" },
];
const meqMk = (benchmark: number, status: number): MealEquivalentResponse =>
  ({ mealEquivalentList: meqList, totalMEQ: 159865, benchmark, benchmarkStatusId: status });
export const meqs: Scenario<MealEquivalentResponse> = {
  favorable: meqMk(150000, ACHIEVED),
  unfavorable: meqMk(175000, NOT_ACHIEVED),
  notConfigured: meqMk(0, NOT_CONFIGURED),
  noData: undefined,
};

const ecoBase = {
  freeEligible: 4210, reducedEligible: 640, paid: 5150, totalEnrollment: 10000, totalFreeReduced: 4850,
  ecoDisPercentage: 48.5, freeEligiblePercentage: "42.1%", reducedEligiblePercentage: "6.4%", paidPercentage: "51.5%",
  totalEnrollmentPercentage: "100%", ecoDisPercentageByDecimal: 0.485,
};
const ecoMk = (benchmark: number | undefined, status: number | undefined, diff: number | undefined): EcoDisadvantage =>
  ({ ...ecoBase, benchmark, benchmarkStatusId: status, differencePercentage: diff });
export const ecoDis: Scenario<EcoDisadvantage> = {
  favorable: ecoMk(45, ACHIEVED, 3.5),
  unfavorable: ecoMk(55, NOT_ACHIEVED, -6.5),
  notConfigured: ecoMk(undefined, NOT_CONFIGURED, undefined),
  noData: undefined,
};

const school = (siteId: number, siteName: string, total: number, free: number, reduced: number, bm: number, status: number, attention = false): EcoDisSchoolEligibility => {
  const paid = total - free - reduced; const pct = +(((free + reduced) / total) * 100).toFixed(2);
  return {
    siteId, siteName, totalEnrollment: total, freeEligible: free, reducedEligible: reduced, paid, totalFreeReduced: free + reduced,
    freeEligiblePercentage: +((free / total) * 100).toFixed(2), reducedEligiblePercentage: +((reduced / total) * 100).toFixed(2),
    paidPercentage: +((paid / total) * 100).toFixed(2), totalEnrollmentPercentage: 100, ecoDisPercentage: pct, ecoDisPercentageByDecimal: pct / 100,
    benchmark: bm, differencePercentage: +(bm - pct).toFixed(2), benchmarkStatusId: status, isNeedsAttention: attention,
  };
};
export const ecoDisSchoolEligibility: EcoDisSchoolEligibility[] = [
  school(101, "Lincoln Elementary", 520, 250, 40, 55, ACHIEVED),
  school(102, "Maple Grove Elementary", 480, 150, 30, 40, ACHIEVED),
  school(103, "Riverside Elementary", 610, 190, 50, 35, NOT_ACHIEVED, true),
  school(201, "Jefferson Middle School", 820, 300, 60, 45, ACHIEVED),
  school(202, "Oakwood Middle School", 760, 210, 40, 30, NOT_ACHIEVED, true),
  school(301, "Westfield High School", 1450, 380, 90, 35, NOT_ACHIEVED, true),
  school(302, "Summit High School", 1210, 260, 70, 0, NOT_CONFIGURED),
];
