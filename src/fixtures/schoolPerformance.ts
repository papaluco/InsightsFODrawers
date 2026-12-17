import type { SchoolPerformance, SchoolPerformancePayload } from "../types";
import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED } from "./_common";

const round2 = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 100) / 100 : v])) as T;
const row = (siteId: number, schoolName: string, f: number, o: Partial<SchoolPerformance> = {}): SchoolPerformance => round2({
  siteId, schoolName,
  revenue: 92000 * f, breakfast: 38 * f, lunch: 72 * f, snack: 22 * f, supper: 12 * f, ecoDis: 48 * f,
  meQs: 22800 * f, meals: 20500 * f, waste: 640 * f, wastePercentage: 5.1, mplh: 19 * f, pna: 7 * f, enp: 29 * f,
  inventoryValue: 58900 * f, inventoryTurnoverRate: "11.4",
  breakfastBenchmark: 35, lunchBenchmark: 75, snackBenchmark: 25, supperBenchmark: 0, revenueBenchmark: 90000, meqBenchmark: 22000,
  ecoDisBenchmark: 45, mplhBenchmark: 18, mealsBenchmark: 20000, wasterBenchmark: 700,
  physicalInvDiscrepancy: 0.9,
  breakfastBenchmarkStatusId: ACHIEVED, lunchBenchmarkStatusId: NOT_ACHIEVED, snackBenchmarkStatusId: NOT_ACHIEVED, supperBenchmarkStatusId: NOT_CONFIGURED,
  revenueBenchmarkStatusId: ACHIEVED, meqBenchmarkStatusId: ACHIEVED, ecoDisBenchmarkStatusId: ACHIEVED, mealsBenchmarkStatusId: ACHIEVED,
  wasteBenchmarkStatusId: ACHIEVED, mplhBenchmarkStatusId: ACHIEVED, pnaBenchmarkStatusId: ACHIEVED, enpBenchmarkStatusId: NOT_ACHIEVED,
  physicalInvDiscrepancyBenchmarkStatusId: ACHIEVED, inventoryTurnoverRateBenchmarkStatusId: NOT_ACHIEVED,
  alaCarte: 11000 * f, alaCarteBenchmark: 10000, alaCarteBenchmarkStatusId: ACHIEVED,
  reimbursables: 15300 * f, reimbursablesBenchmark: 16000, reimbursablesBenchmarkStatusId: NOT_ACHIEVED,
  ...o,
});

export const schoolPerformance: SchoolPerformancePayload = {
  totalCount: 7,
  schoolPerformanceList: [
    row(101, "Lincoln Elementary", 1.0),
    row(102, "Maple Grove Elementary", 0.9, { revenueBenchmarkStatusId: NOT_ACHIEVED, lunchBenchmarkStatusId: ACHIEVED }),
    row(103, "Riverside Elementary", 1.1, { ecoDisBenchmarkStatusId: NOT_ACHIEVED, wasteBenchmarkStatusId: NOT_ACHIEVED }),
    row(201, "Jefferson Middle School", 1.4),
    // Benchmarks not configured for this school → status 3 everywhere, benchmark 0
    row(202, "Oakwood Middle School", 1.2, {
      revenueBenchmark: 0, meqBenchmark: 0, ecoDisBenchmark: 0, mealsBenchmark: 0, wasterBenchmark: 0, breakfastBenchmark: 0, lunchBenchmark: 0, snackBenchmark: 0,
      revenueBenchmarkStatusId: NOT_CONFIGURED, meqBenchmarkStatusId: NOT_CONFIGURED, ecoDisBenchmarkStatusId: NOT_CONFIGURED, mealsBenchmarkStatusId: NOT_CONFIGURED,
      wasteBenchmarkStatusId: NOT_CONFIGURED, breakfastBenchmarkStatusId: NOT_CONFIGURED, lunchBenchmarkStatusId: NOT_CONFIGURED, snackBenchmarkStatusId: NOT_CONFIGURED,
    }),
    row(301, "Westfield High School", 2.2, { lunchBenchmarkStatusId: NOT_ACHIEVED, mealsBenchmarkStatusId: NOT_ACHIEVED }),
    row(302, "Summit High School", 1.9),
  ],
};
export const schoolPerformanceNoData: SchoolPerformancePayload = { schoolPerformanceList: [], totalCount: 0 };
