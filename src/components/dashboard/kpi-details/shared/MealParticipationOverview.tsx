import React from "react";
import { BENCHMARKS_STATUS } from "../../../../constants";
import { buildMealParticipationSummary } from "../../../../utility/kpiSummaries";
import { formatSignedDifference } from "../../../../utility/kpiDifference";
import KpiOverviewPanel from "./KpiOverviewPanel";

interface IMealParticipationOverviewProps {
  /** Meal type driving the copy, e.g. "Breakfast" */
  mealType: string;
  /** Actual participation rate (raw number, formatted by `format`) */
  actual: number;
  /** Benchmark participation rate (raw number) */
  benchmark: number;
  /** Whether a benchmark was returned — 0 is a real benchmark. The caller knows this
   *  because `benchmark` arrives already defaulted to a number. */
  hasBenchmark?: boolean;
  /** Pre-resolved three-state benchmark status. Preferred over the actual-vs-benchmark
   *  gap so the drawer, its table and the PDF all colour from one decision. */
  benchmarkStatusId?: number;
  /** Serving days for the period — folded into the summary sentence */
  servingDays?: number;
  /** Attendance factor percentage — folded into the summary sentence */
  attendanceFactor?: number;
  /** Total meals served for the period (Participation Overview API) */
  meals?: number;
  /** Students in average daily attendance (Participation Overview API) */
  totalADA?: number;
  /** True when the drawer is showing district-level (all sites) data */
  isDistrictView: boolean;
  /** Shared KPI value formatter (percentage strategy for participation KPIs) */
  format: (value: number) => string;
  darkMode: boolean;
}

/**
 * @Component MealParticipationOverview
 * @parent KPIDetailsPanel
 *
 * Standardised summary header for the Breakfast / Lunch / Snack / Supper drawers:
 * the shared Actual / Benchmark / Difference cards plus a plain-language sentence
 * that carries the serving days and attendance factor which used to sit in their
 * own standalone cards.
 */
const MealParticipationOverview: React.FC<IMealParticipationOverviewProps> = ({
  mealType,
  actual,
  benchmark,
  benchmarkStatusId: benchmarkStatusIdProp,
  hasBenchmark: hasBenchmarkProp,
  servingDays,
  attendanceFactor,
  meals,
  totalADA,
  isDistrictView,
  format,
  darkMode,
}) => {
  const isBenchmarkConfigured = benchmark != null && benchmark > 0;
  // 0 is a real benchmark and is displayed; only a missing value shows "—".
  const hasBenchmark = hasBenchmarkProp ?? isBenchmarkConfigured;
  const difference = actual - benchmark;
  // Participation is "higher is better", so the sign of the gap decides the colour
  // whenever the caller has not already resolved a status.
  const benchmarkStatusId = benchmarkStatusIdProp ?? (!isBenchmarkConfigured
    ? BENCHMARKS_STATUS.NOT_CONFIGURED
    : difference >= 0
      ? BENCHMARKS_STATUS.ACHIEVED
      : BENCHMARKS_STATUS.NOT_ACHIEVED);

  // Wording is shared with the PDF adapter; KpiOverviewPanel renders the parts.
  const summaryParts = buildMealParticipationSummary({
    mealType,
    actual,
    benchmark,
    hasBenchmark,
    meals,
    totalADA,
    servingDays,
    attendanceFactor,
    format,
  });

  return (
    <div className="space-y-3">
      <h3
        className={`text-base font-semibold ${
          darkMode ? "text-gray-200" : "text-gray-700"
        }`}
      >
        {mealType} Overview
      </h3>
      <KpiOverviewPanel
        actualLabel={`ACTUAL ${mealType.toUpperCase()}`}
        actualValue={format(actual)}
        benchmarkValue={hasBenchmark ? format(benchmark) : "—"}
        differenceValue={hasBenchmark ? formatSignedDifference(difference, format, 0) : "—"}
        benchmarkStatusId={benchmarkStatusId}
        summaryParts={summaryParts}
        darkMode={darkMode}
      />
    </div>
  );
};

MealParticipationOverview.displayName = "MealParticipationOverview";

export default React.memo(MealParticipationOverview);
