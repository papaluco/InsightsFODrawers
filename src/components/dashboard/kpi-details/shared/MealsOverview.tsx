import React from "react";
import { BENCHMARKS_STATUS } from "../../../../constants";
import { buildMealsSummary } from "../../../../utility/kpiSummaries";
import { resolveBenchmarkStatusId } from "../../../../utility/benchmarkStatusColor";
import { formatSignedDifference } from "../../../../utility/kpiDifference";
import type { MealsEligibility } from "../../../distribution/order-details/types";
import KpiOverviewPanel from "./KpiOverviewPanel";

interface IMealsOverviewProps {
  /** The Meals detail payload the drawer already holds — no extra fetch is made. */
  mealRegionDetails: MealsEligibility;
  darkMode: boolean;
}

const formatCount = (value: number): string => Math.round(value ?? 0).toLocaleString();
/** Percentages print exactly as the API returns them */
const formatPercent = (value: number): string => `${value ?? 0}%`;

/**
 * @Component MealsOverview
 * @parent MealTypeDetails
 *
 * Actual / Benchmark / Difference summary header for the Meals drawer, matching the
 * MEQs and meal-participation drawers.
 */
const MealsOverview: React.FC<IMealsOverviewProps> = ({ mealRegionDetails, darkMode }) => {
  const actual = Number(mealRegionDetails?.totalMealCount ?? 0);
  const benchmark = Number(mealRegionDetails?.benchmark ?? 0);
  // 0 is a real benchmark and is displayed; only a missing value shows "—".
  const hasBenchmark = mealRegionDetails?.benchmark != null;
  const difference = actual - benchmark;

  // The backend owns the verdict; a missing benchmark colours neutral.
  const benchmarkStatusId = hasBenchmark
    ? resolveBenchmarkStatusId(mealRegionDetails?.benchmarkStatusId)
    : BENCHMARKS_STATUS.NOT_CONFIGURED;

  const summaryParts = buildMealsSummary({
    actual,
    benchmark,
    hasBenchmark,
    freePercentage: mealRegionDetails?.totalFreeMealCountPercentage ?? 0,
    reducedPercentage: mealRegionDetails?.totalReducedMealCountPercentage ?? 0,
    paidPercentage: mealRegionDetails?.totalPaidMealCountPercentage ?? 0,
    format: formatCount,
    formatPercent,
  });

  return (
    <div className="space-y-3">
      <h3 className={`text-base font-semibold ${darkMode ? "text-gray-200" : "text-gray-700"}`}>
        Meals Overview
      </h3>
      <KpiOverviewPanel
        actualLabel="ACTUAL MEALS"
        actualValue={formatCount(actual)}
        benchmarkValue={hasBenchmark ? formatCount(benchmark) : "—"}
        differenceValue={
          hasBenchmark ? formatSignedDifference(difference, formatCount, 0) : "—"
        }
        benchmarkStatusId={benchmarkStatusId}
        summaryParts={summaryParts}
        darkMode={darkMode}
      />
    </div>
  );
};

MealsOverview.displayName = "MealsOverview";

export default React.memo(MealsOverview);
