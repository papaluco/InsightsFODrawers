import type { ComparisonKpiName } from "./comparisonKpis";
import type { ComparisonRow } from "./comparisonMapper";

/**
 * Analysis scope for Performance Comparison (NXT-77202 / NXT-79248): the KPI filter and Needs
 * Attention. One place decides which rows are in scope; the KPI table, the Summary and Site
 * Drivers all consume the result. Filtering only — classification, target status and Needs
 * Attention come from the API's per-KPI results (NXT-77217) and are never re-derived here.
 *
 * KPI filter: null = every KPI the user may view (the default); [] = none selected.
 */

/** The selected KPIs, in display order; only KPIs the user may view. */
export const getSelectedKpis = (
  availableKpis: readonly ComparisonKpiName[],
  kpiFilter: readonly ComparisonKpiName[] | null,
): ComparisonKpiName[] =>
  kpiFilter === null ? [...availableKpis] : availableKpis.filter((kpi) => kpiFilter.includes(kpi));

/** Stores a selection: every KPI selected goes back to the default (null); empty stays empty. */
export const toKpiFilter = (
  selection: readonly ComparisonKpiName[],
  availableKpis: readonly ComparisonKpiName[],
): ComparisonKpiName[] | null =>
  selection.length > 0 && selection.length === availableKpis.length ? null : [...selection];

/** Checks or unchecks one KPI, keeping display order. */
export const toggleKpiFilter = (
  availableKpis: readonly ComparisonKpiName[],
  kpiFilter: readonly ComparisonKpiName[] | null,
  kpi: ComparisonKpiName,
): ComparisonKpiName[] | null => {
  const selected = getSelectedKpis(availableKpis, kpiFilter);
  const next = selected.includes(kpi)
    ? selected.filter((k) => k !== kpi)
    : availableKpis.filter((k) => k === kpi || selected.includes(k));
  return toKpiFilter(next, availableKpis);
};

/** Select All = the default (all KPIs the user may view). */
export const SELECT_ALL_KPIS: null = null;

/** Clear = no KPI selected (the table and Summary show the no-match message). */
export const clearKpiFilter = (): ComparisonKpiName[] => [];

/** Rows in scope: the KPI filter AND (when on) the API's Needs Attention flag. Order is kept. */
export const filterComparisonRows = (
  rows: readonly ComparisonRow[],
  kpisInScope: readonly ComparisonKpiName[],
  needsAttentionOnly: boolean,
): ComparisonRow[] => {
  const inScope = new Set(kpisInScope);
  return rows.filter((row) => inScope.has(row.kpi) && (!needsAttentionOnly || row.needsAttention));
};
