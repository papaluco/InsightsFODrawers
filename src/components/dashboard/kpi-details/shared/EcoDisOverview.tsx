import React from "react";
import { buildEcoDisSummary } from "../../../../utility/kpiSummaries";
import { formatSignedDifference } from "../../../../utility/kpiDifference";
import { resolveEcoDisBenchmarkStatus } from "../../../../utility/mappers/ecoDis.mapper";
import type { EcoDisadvantage } from "../../../../types";
import KpiOverviewPanel from "./KpiOverviewPanel";

interface IEcoDisOverviewProps {
  /** Whichever Eco Dis payload the drawer already holds — site-scoped when a school
   *  is selected, district-scoped otherwise. No extra fetch is made for this header. */
  ecoDis: EcoDisadvantage | undefined;
  darkMode: boolean;
}

/** Percentages arrive as bare numbers or as strings that may carry a "%" — normalise both. */
const toNumber = (value: number | string | undefined): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Trims pointless decimals so 4 reads as "4%" and 42.35 stays "42.35%". */
const formatPercent = (value: number): string =>
  `${Number(value.toFixed(2))}%`;

/**
 * @Component EcoDisOverview
 * @parent KPIDetailsPanel
 *
 * Standardised Actual / Benchmark / Difference summary header for the Eco Dis drawer,
 * matching the Breakfast / Lunch / Snack / Supper drawers. Built entirely from the
 * Eco Dis payload the drawer has already fetched.
 */
const EcoDisOverview: React.FC<IEcoDisOverviewProps> = ({
  ecoDis,
  darkMode,
}) => {
  // Use API-provided percentage values directly; fallback to decimal calculation if needed.
  // ecoDisPercentage is the authoritative display percentage (e.g., 4 for 4%).
  const actual = toNumber(ecoDis?.ecoDisPercentageByDecimal);
  const benchmark = toNumber(ecoDis?.benchmark);
  // 0 is a valid benchmark and is displayed; only a missing value shows "—".
  const hasBenchmark = ecoDis?.benchmark != null;
  // Use the API-provided difference if available; otherwise calculate it.
  const difference = ecoDis?.differencePercentage !== undefined
    ? ecoDis.differencePercentage
    : (actual - benchmark);

  // The backend owns the verdict for Eco Dis — a higher share isn't inherently
  // good or bad, so trust its flag rather than the sign of the gap.
  const benchmarkStatusId = resolveEcoDisBenchmarkStatus(ecoDis);

  // Wording is shared with EcoDisExportAdapter; KpiOverviewPanel renders the parts.
  const summaryParts = buildEcoDisSummary({
    actual,
    benchmark,
    difference,
    hasBenchmark,
    totalEnrollment: ecoDis?.totalEnrollment,
    freePercentage: toNumber(ecoDis?.freeEligiblePercentage),
    reducedPercentage: toNumber(ecoDis?.reducedEligiblePercentage),
    format: formatPercent,
  });

  return (
    <div className="space-y-3">
      <KpiOverviewPanel
        actualLabel="ACTUAL ECO DIS"
        actualValue={formatPercent(actual)}
        benchmarkValue={hasBenchmark ? formatPercent(benchmark) : "—"}
        differenceValue={
          hasBenchmark ? formatSignedDifference(difference, formatPercent) : "—"
        }
        benchmarkStatusId={benchmarkStatusId}
        summaryParts={summaryParts}
        darkMode={darkMode}
      />
    </div>
  );
};

EcoDisOverview.displayName = "EcoDisOverview";

export default React.memo(EcoDisOverview);
