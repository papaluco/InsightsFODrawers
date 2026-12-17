import { KPI_TYPES } from "../../constants";

/** A KPI name as used across Insights (KPI_TYPES values, e.g. "Eco Dis", "Reimbursement"). */
export type ComparisonKpiName = (typeof KPI_TYPES)[keyof typeof KPI_TYPES];

/**
 * Every KPI Performance Comparison can show, in display order (NXT-77217 §2 rules matrix).
 * The KPI filter, the future KPI table and exports list KPIs in this order. Which of these a
 * user actually sees is trimmed by Insights KPI security (see useComparisonKpis).
 */
export const COMPARISON_KPI_ORDER: readonly ComparisonKpiName[] = [
  KPI_TYPES.BREAKFAST,
  KPI_TYPES.LUNCH,
  KPI_TYPES.SNACK,
  KPI_TYPES.SUPPER,
  KPI_TYPES.MEALS,
  KPI_TYPES.MEQS,
  KPI_TYPES.ECODIS,
  KPI_TYPES.PNA,
  KPI_TYPES.ENP,
  KPI_TYPES.MPLH,
  KPI_TYPES.REVENUE,
  KPI_TYPES.A_LA_CARTE,
  KPI_TYPES.REIMBURSABLES,
  KPI_TYPES.WASTE,
  KPI_TYPES.INVENTORY,
  KPI_TYPES.INVENTORY_TURNOVER_RATE,
  KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY,
];

/**
 * KpiComparison `benchmarkId` → Insights KPI name (same ids as constants/kpiRegistry). Rows are
 * matched by id, never by `benchmarkName` (the API says "Reimbursement", the registry
 * "Reimbursables").
 */
export const COMPARISON_KPI_BY_BENCHMARK_ID: Readonly<Record<number, ComparisonKpiName>> = {
  1: KPI_TYPES.REVENUE,
  2: KPI_TYPES.SUPPER,
  3: KPI_TYPES.BREAKFAST,
  4: KPI_TYPES.LUNCH,
  5: KPI_TYPES.MPLH,
  6: KPI_TYPES.SNACK,
  7: KPI_TYPES.WASTE,
  8: KPI_TYPES.MEALS,
  9: KPI_TYPES.MEQS,
  10: KPI_TYPES.ECODIS,
  11: KPI_TYPES.INVENTORY,
  12: KPI_TYPES.INVENTORY_TURNOVER_RATE,
  13: KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY,
  14: KPI_TYPES.PNA,
  15: KPI_TYPES.ENP,
  16: KPI_TYPES.A_LA_CARTE,
  17: KPI_TYPES.REIMBURSABLES,
};

const KPI_NAME_SET =new Set<string>(COMPARISON_KPI_ORDER);

export const isComparisonKpiName = (name: string): name is ComparisonKpiName =>
  KPI_NAME_SET.has(name);

/** Puts KPI names in display order and drops anything Comparison doesn't know. */
export const sortComparisonKpis = (names: Iterable<string>): ComparisonKpiName[] => {
  const selected = new Set(names);
  return COMPARISON_KPI_ORDER.filter((name) => selected.has(name));
};

/** NXT-77202 Comparison Materiality Note — shown from the info icon beside "KPI Comparison". */
export const MATERIALITY_NOTE =
  "Percentage-based KPIs are classified as Improved or Declined when they change by at least 0.5 percentage points. Dollar, count, and MPLH KPIs use a 2% relative-change threshold. Inventory KPIs are informational and are not classified.";
