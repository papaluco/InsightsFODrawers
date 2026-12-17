import { BENCHMARKS_STATUS } from '../constants';
import type { MealEquivalentResponse, RevenuePayload, RevenuePerMeqPayload } from '../types';

/**
 * NXT-80220: Revenue per MEQ = Total Revenue ÷ Total MEQs, from data the dashboard already loads
 * (the Revenue and MEQs responses). A missing response counts as zero, which the drawer shows as the
 * story's "No data" state (the panel shows its skeleton while the responses load).
 *
 * `benchmark` is the user's configured Revenue per MEQ benchmark (KPI.goal). Higher is better.
 * The status is derived here at the displayed (cent) precision; once the API returns a
 * benchmarkStatusId for this KPI, use that instead (as every other KPI does).
 */
export const buildRevenuePerMeqPayload = (
  revenue: RevenuePayload | undefined | null,
  meqs: MealEquivalentResponse | undefined | null,
  benchmark: number,
): RevenuePerMeqPayload => {
  const totalMeqs = Number(meqs?.totalMEQ) || 0;
  const totalRevenue = Number(revenue?.totalRevenue) || 0;
  const actual = totalMeqs > 0 ? totalRevenue / totalMeqs : null;
  const hasBenchmark = benchmark > 0;

  return {
    totalStudentMealSales: revenue?.totalStudentMealSales ?? 0,
    totalStudentMealReimbursement: revenue?.totalStudentMealReimbursement ?? 0,
    adult: revenue?.adult ?? 0,
    totalAlaCarte: revenue?.totalAlaCarte ?? 0,
    totalOther: revenue?.totalOther ?? 0,
    totalRevenue,
    totalMeqs,
    benchmark: hasBenchmark ? benchmark : 0,
    benchmarkStatusId:
      actual === null || !hasBenchmark
        ? BENCHMARKS_STATUS.NOT_CONFIGURED
        : Math.round(actual * 100) / 100 >= benchmark
          ? BENCHMARKS_STATUS.ACHIEVED
          : BENCHMARKS_STATUS.NOT_ACHIEVED,
  };
};

