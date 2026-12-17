import { COMPARISON_KPI_BY_BENCHMARK_ID, ComparisonKpiName, COMPARISON_KPI_ORDER } from "./comparisonKpis";
import type {
  KpiComparisonKpi,
  KpiComparisonResponse,
  KpiComparisonSideResult,
  KpiComparisonUnitText,
} from "./comparisonTypes";

/**
 * KpiComparison response → UI models (NXT-77208 / NXT-77210).
 *
 * Every comparison fact (classification, target status, Needs Attention) comes from the API.
 * This file only renames sides (source → left, target → right), translates status ids into named
 * values, matches rows to Insights KPIs by benchmarkId, orders and trims them, and counts the
 * in-scope rows for the Summary. It never compares values or applies thresholds.
 */

// ─── Status id mappings ─────────────────────────────────────────────────────

export type ComparisonClassification = "Improved" | "Comparable" | "Declined" | "Informational";
export type ComparisonTargetStatus = "Met" | "NotMet" | "NotAvailable";

/**
 * TODO(API confirmation, NXT-77202): the API has not documented these ids. They are inferred
 * from the captured response and are the only values consistent with its own summary:
 * - performanceStatusId: id 1 ×4 = improved 4, id 2 ×10 = comparable 10, id 3 ×1 = declined 1,
 *   id 4 ×2 = informational 2 (Inventory Value, Inventory Turnover Rate).
 * - benchmarkStatusId: id 1 ×4 = metKpis 4; 17 KPIs − id 3 ×2 = evaluatedKpis 15.
 * Kept here, in one place, so a correction never touches the components.
 *
 * NXT-79250 (backend, 2026-12-01): performanceStatusId 5 = NoData. The API returns it when
 * either side's actual is null OR 0 (KpiComparison and Site Drivers matched sites), with
 * changePercentage null; the zero side's benchmarkStatusId is still 2 (Not Met) and must not
 * be used. Id 5 has no entry here, so the classification is null (No Data), and the zero side
 * is a no-data side (see hasSideData), as in the approved mockup.
 *
 * TODO(API, NXT-79250): the Summary's "N with a zero starting value (no relative change)"
 * needs its own status from the API (e.g. a RelativeNotApplicable performanceStatusId for
 * source 0 -> target non-zero). Status 5 sends the same fields for a zero start and for no
 * data, so the UI can't tell them apart without guessing; until then both count as no data.
 * A 10 -> 0 KPI is also status 5 today; the UI follows the API and never re-classifies it.
 */
export const PERFORMANCE_STATUS_BY_ID: Readonly<Record<number, ComparisonClassification>> = {
  1: "Improved",
  2: "Comparable",
  3: "Declined",
  4: "Informational",
};

/** performanceStatusId the API sends for No Data (either side's actual null or 0). */
export const NO_DATA_PERFORMANCE_STATUS_ID = 5;

export const TARGET_STATUS_BY_ID: Readonly<Record<number, ComparisonTargetStatus>> = {
  1: "Met",
  2: "NotMet",
  3: "NotAvailable",
};

// ─── UI models ──────────────────────────────────────────────────────────────

export interface ComparisonSideRow {
  /** null = No Data (never shown as 0). */
  actual: number | null;
  /** null = no benchmark; never a missed target. */
  benchmark: number | null;
  targetStatus: ComparisonTargetStatus;
  hasData: boolean;
  siteCount: number;
  sitesWithBenchmark: number;
  sitesMeetingTarget: number;
}

export interface ComparisonRow {
  /** Stable id: React key and match key. */
  benchmarkId: number;
  kpi: ComparisonKpiName;
  /** Display name from the API. */
  name: string;
  unit: KpiComparisonUnitText;
  isLowerBetter: boolean;
  left: ComparisonSideRow;
  right: ComparisonSideRow;
  change: number | null;
  changePercentage: number | null;
  /** null = the API returned No Data (id 5), no or an unknown status id (shown as No Data, never guessed). */
  classification: ComparisonClassification | null;
  isInformational: boolean;
  needsAttention: boolean;
}

export interface ComparisonSideAttainment {
  /** KPIs in scope with data and a target on this side. */
  kpisWithTarget: number;
  meetingTarget: number;
  /** Whole percent; 0 when no KPI was evaluated. */
  percentage: number;
}

export interface ComparisonSummaryModel {
  /** KPI rows in scope. */
  totalKpis: number;
  /** Directional KPIs compared (Improved + Comparable + Declined), the "N KPIs compared" line. */
  directional: number;
  improved: number;
  comparable: number;
  declined: number;
  informational: number;
  /** No Data rows (status 5, none or unknown): "N with no data.", never counted as a direction. */
  noData: number;
  left: ComparisonSideAttainment;
  right: ComparisonSideAttainment;
}

export interface ComparisonModel {
  /** In COMPARISON_KPI_ORDER, trimmed to KPIs the user may view. */
  rows: ComparisonRow[];
  /** benchmarkIds the response had but the UI could not map (unknown id). Logged for review. */
  unmappedBenchmarkIds: number[];
}

// ─── Mapping ────────────────────────────────────────────────────────────────

/** Shared BENCHMARKS_STATUS id → status; missing or unknown → NotAvailable (never a missed target). */
export const toTargetStatus = (id: number | null): ComparisonTargetStatus =>
  (id !== null && TARGET_STATUS_BY_ID[id]) || "NotAvailable";

/**
 * Whether one side has data (NXT-79250, shared by KpiComparison rows and Site Drivers matched
 * sites): no actual, or an actual of 0 on a record the API classified No Data (status 5), is
 * No Data. A 0 on a classified record is a real 0. Only the API's own status decides it.
 */
export const hasSideData = (actual: number | null | undefined, isNoDataRecord: boolean): boolean =>
  actual !== null && actual !== undefined && !(isNoDataRecord && actual === 0);

/**
 * A side's target status. A no-data side is never evaluated: the API still sends Not Met (2)
 * for a zero side (NXT-79250), so it shows "No Data" and stays out of attainment. A side with
 * data keeps its own API status (Met / Not Met), whatever the other side is.
 */
export const toSideTargetStatus = (statusId: number | null | undefined, hasData: boolean): ComparisonTargetStatus =>
  hasData ? toTargetStatus(statusId ?? null) : "NotAvailable";

const toSideRow = (side: KpiComparisonSideResult, isNoDataRow: boolean): ComparisonSideRow => {
  const hasData = hasSideData(side.actual, isNoDataRow);
  return {
    actual: side.actual,
    benchmark: side.benchmark,
    targetStatus: toSideTargetStatus(side.benchmarkStatusId, hasData),
    hasData,
    siteCount: side.siteCount,
    sitesWithBenchmark: side.sitesWithBenchmark,
    sitesMeetingTarget: side.sitesMeetingTarget,
  };
};

const toRow = (kpi: KpiComparisonKpi, name: ComparisonKpiName): ComparisonRow => {
  const classification =
    kpi.performanceStatusId !== null ? PERFORMANCE_STATUS_BY_ID[kpi.performanceStatusId] ?? null : null;
  const isNoDataRow = classification === null;
  return {
    benchmarkId: kpi.benchmarkId,
    kpi: name,
    name: kpi.benchmarkName,
    unit: kpi.unitText,
    isLowerBetter: kpi.isLowerBetter,
    left: toSideRow(kpi.source, isNoDataRow),
    right: toSideRow(kpi.target, isNoDataRow),
    change: kpi.change,
    changePercentage: kpi.changePercentage,
    classification,
    isInformational: classification === "Informational",
    needsAttention: kpi.needsAttention === true,
  };
};

/** Target attainment for one side, from each row's API target status (never from classification). */
const toAttainment = (sides: readonly ComparisonSideRow[]): ComparisonSideAttainment => {
  const evaluated = sides.filter((side) => side.hasData && side.targetStatus !== "NotAvailable");
  const met = evaluated.filter((side) => side.targetStatus === "Met").length;
  return {
    kpisWithTarget: evaluated.length,
    meetingTarget: met,
    percentage: evaluated.length ? Math.round((met / evaluated.length) * 100) : 0,
  };
};

/**
 * NXT-79248: the Comparison Summary counts the same rows the KPI Comparison table shows (KPI
 * filter + Needs Attention + KPI security trimming). The API's `summary` covers the whole
 * comparison, so it cannot reflect those filters. This only counts the API's own per-KPI results
 * (performanceStatusId, benchmarkStatusId); it never re-derives a classification or target status.
 */
export const summarizeComparisonRows = (rows: readonly ComparisonRow[]): ComparisonSummaryModel => {
  const count = (classification: ComparisonClassification) =>
    rows.filter((row) => row.classification === classification).length;
  const improved = count("Improved");
  const comparable = count("Comparable");
  const declined = count("Declined");
  return {
    totalKpis: rows.length,
    directional: improved + comparable + declined,
    improved,
    comparable,
    declined,
    informational: count("Informational"),
    noData: rows.filter((row) => row.classification === null).length,
    left: toAttainment(rows.map((row) => row.left)),
    right: toAttainment(rows.map((row) => row.right)),
  };
};

/**
 * Maps the PayLoad for the KPIs the user may view. Rows follow COMPARISON_KPI_ORDER (the
 * agreed display order), not the API's displayOrder.
 */
export const mapKpiComparison = (
  response: KpiComparisonResponse,
  availableKpis: readonly ComparisonKpiName[],
): ComparisonModel => {
  const available = new Set(availableKpis);
  const byName = new Map<ComparisonKpiName, ComparisonRow>();
  const unmappedBenchmarkIds: number[] = [];

  (response.kpiList ?? []).forEach((kpi) => {
    const name = COMPARISON_KPI_BY_BENCHMARK_ID[kpi.benchmarkId];
    if (!name) {
      unmappedBenchmarkIds.push(kpi.benchmarkId);
      return;
    }
    if (available.has(name)) byName.set(name, toRow(kpi, name));
  });

  return {
    rows: COMPARISON_KPI_ORDER.flatMap((name) => byName.get(name) ?? []),
    unmappedBenchmarkIds,
  };
};
