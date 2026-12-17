import React from "react";
import { BENCHMARKS_STATUS } from "../../../../constants";
import { buildMeqsSummary } from "../../../../utility/kpiSummaries";
import { resolveBenchmarkStatusId } from "../../../../utility/benchmarkStatusColor";
import { formatSignedDifference } from "../../../../utility/kpiDifference";
import type { MealEquivalentResponse } from "../../../../types";
import KpiOverviewPanel from "./KpiOverviewPanel";

interface IMeqsOverviewProps {
  /** The MEQ payload the drawer already holds — no extra fetch is made for this header. */
  meqsResponse: MealEquivalentResponse | undefined;
  /** True when the drawer is showing district-level (all sites) data */
  isDistrictView: boolean;
  darkMode: boolean;
}

const formatMeq = (value: number): string =>
  `${Math.round(value).toLocaleString()} MEQ`;

/** The summary sentence names the unit in prose, so its figures stay bare. */
const formatMeqCount = (value: number): string =>
  Math.round(value).toLocaleString();

/**
 * @Component MeqsOverview
 * @parent KPIDetailsPanel
 *
 * Standardised Actual / Benchmark / Difference summary header for the MEQs drawer,
 * matching the Eco Dis and meal-participation drawers. Built from the MEQ payload
 * the drawer has already fetched.
 */
const MeqsOverview: React.FC<IMeqsOverviewProps> = ({
  meqsResponse,
  isDistrictView,
  darkMode,
}) => {
  const actual = Number(meqsResponse?.totalMEQ ?? 0);
  const benchmark = Number(meqsResponse?.benchmark ?? 0);
  // 0 is a real benchmark and is displayed; only a missing value shows "—".
  const hasBenchmark = meqsResponse?.benchmark != null;
  const difference = actual - benchmark;

  // The backend owns the verdict — trust its status rather than the sign of the gap.
  // A zero benchmark is real; only a missing one colours neutral.
  const benchmarkStatusId = hasBenchmark
    ? resolveBenchmarkStatusId(meqsResponse?.benchmarkStatusId)
    : BENCHMARKS_STATUS.NOT_CONFIGURED;

  // Wording is shared with MeqsExportAdapter; KpiOverviewPanel renders the parts.
  const summaryParts = buildMeqsSummary({
    actual,
    benchmark,
    difference,
    hasBenchmark,
    format: formatMeqCount,
  });



  return (
    <div className="space-y-3">
      <h3
        className={`text-base font-semibold ${
          darkMode ? "text-gray-200" : "text-gray-700"
        }`}
      >
        MEQs Overview
      </h3>
      <KpiOverviewPanel
        actualLabel="ACTUAL MEQS"
        actualValue={formatMeq(actual)}
        benchmarkValue={hasBenchmark ? formatMeq(benchmark) : "—"}
        differenceValue={
          hasBenchmark ? formatSignedDifference(difference, formatMeq, 0) : "—"
        }
        benchmarkStatusId={benchmarkStatusId}
        summaryParts={summaryParts}
        darkMode={darkMode}
      />
    </div>
  );
};

MeqsOverview.displayName = "MeqsOverview";

export default React.memo(MeqsOverview);
