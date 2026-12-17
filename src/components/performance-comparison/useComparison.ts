import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "../../store/useStore";
import { storage } from "../../lib/storage";
import { APP_NAMES } from "../../constants";
import type { DateFilterOption, Filters, RegionSites } from "../../types";
import { withPriorYearToDate } from "../../utility/priorYearToDate";
import { ComparisonKpiName, isComparisonKpiName, sortComparisonKpis } from "./comparisonKpis";
import { buildKpiComparisonRequest, fetchKpiComparison } from "./comparisonApiService";
import { getSiteScopeLabel, resolveSiteIds } from "./comparisonSites";
import {
  ComparisonModel,
  ComparisonRow,
  ComparisonSummaryModel,
  mapKpiComparison,
  summarizeComparisonRows,
} from "./comparisonMapper";
import type { KpiComparisonRequest, KpiComparisonResponse } from "./comparisonTypes";
import { filterComparisonRows, getSelectedKpis } from "./comparisonScope";
import {
  getPeriodLengthNotice,
  ResolvedComparisonTimeframe,
  resolveComparisonTimeframe,
} from "./comparisonTimeframes";
import { ComparisonSideDefinition, isSideComplete, useComparisonStore } from "./useComparisonStore";

/** Everything downstream Comparison stories need about one side. */
export interface ComparisonSideContext {
  /** Generated label, e.g. "High Schools · SY 2025–26". */
  label: string;
  siteLabel: string;
  /** Site scope as selected (empty lists = All Schools) and the sites it resolves to. */
  sites: Filters;
  siteIds: number[];
  timeframe: ResolvedComparisonTimeframe;
}

/**
 * One side for the setup panels. Both sides come from one KpiComparison request, so they share
 * its loading and error state.
 */
export interface ComparisonSideState {
  /** null until the side has a site scope and a timeframe. */
  context: ComparisonSideContext | null;
  isLoading: boolean;
  error: string | null;
}

/** The KpiComparison result for the current selection (never a previous selection's). */
export interface ComparisonResultState {
  /** The request sent for the current selection; null until both sides are set. */
  request: KpiComparisonRequest | null;
  /** PayLoad for the current selection; null while loading, on error, or before both sides are set. */
  data: KpiComparisonResponse | null;
  isLoading: boolean;
  error: string | null;
  /** Sends the current request again (error state Retry). */
  retry: () => void;
}

export interface ComparisonView {
  left: ComparisonSideState;
  right: ComparisonSideState;
  result: ComparisonResultState;
  /** The mapped response for the KPIs the user may view; null until loaded. */
  model: ComparisonModel | null;
  /** Both sides have a site scope and a timeframe. Nothing is compared before that. */
  bothSidesSet: boolean;
  isLoading: boolean;
  /** Both sides set and the comparison loaded — the common Comparison context later stories consume. */
  isReady: boolean;
  /** Informational period-length notice, or null. */
  periodLengthNotice: string | null;
  /** KPIs the user may view (KPI security trimming), in display order. */
  availableKpis: ComparisonKpiName[];
  /** KPIs in scope after the KPI filter. */
  kpisInScope: ComparisonKpiName[];
  /** KPI rows in scope (KPI filter + Needs Attention), in display order; empty until loaded. */
  rows: ComparisonRow[];
  /** Comparison Summary counted from `rows`, so it always matches the KPI table (NXT-79248). */
  summary: ComparisonSummaryModel;
  /** Timeframe options for the side selectors (DateFilter options + Prior Year to Date). */
  timeframeOptions: DateFilterOption[];
}

/** KPIs the user may view: the store's KPI list is already RBAC-trimmed and feature-gated. */
const useAvailableKpis = (): ComparisonKpiName[] => {
  const kpis = useStore((state) => state.kpis);
  return useMemo(
    () =>
      sortComparisonKpis(
        (Array.isArray(kpis) ? kpis : [])
          .filter((kpi) => kpi.isFeatureEnabled !== false && isComparisonKpiName(kpi.name))
          .map((kpi) => kpi.name),
      ),
    [kpis],
  );
};

const buildSideContext = (
  side: ComparisonSideDefinition,
  options: DateFilterOption[],
  sites: RegionSites | null,
  dateFilterOptions: Parameters<typeof resolveComparisonTimeframe>[2],
): ComparisonSideContext | null => {
  if (!isSideComplete(side) || !side.sites || !side.timeframe) return null;
  const timeframe = resolveComparisonTimeframe(side.timeframe, options, dateFilterOptions);
  if (!timeframe) return null;
  const siteLabel = getSiteScopeLabel(side.sites, sites);
  return {
    label: `${siteLabel} · ${timeframe.label}`,
    siteLabel,
    sites: side.sites,
    siteIds: resolveSiteIds(side.sites, sites),
    timeframe,
  };
};

interface LoadedResult {
  key: string;
  data: KpiComparisonResponse | null;
  error: string | null;
}

/**
 * Loads the comparison for both sides in one KpiComparison request whenever either side
 * changes (a swap is a change: source and target trade places).
 *
 * - Results belong to the request key they were loaded for: as soon as the key changes the
 *   previous data is no longer returned, so old results never show under new settings.
 * - A superseded request is aborted and its response ignored, so a slow older response can
 *   never overwrite a newer one.
 * - Success and failure both settle the current key, so loading never sticks after an error.
 */
const useKpiComparison = (
  left: ComparisonSideContext | null,
  right: ComparisonSideContext | null,
): ComparisonResultState => {
  const authorizedSites = useStore((state) => state.authorizedSites);
  const regionSites = useStore((state) => state.sites);
  // The district Waste setting arrives with DateFilter, so nothing is requested until it has
  // loaded. The flag is the store's `wasteDisplayUnit` — the same value the Waste KPI card uses
  // (NXT-79169), which also follows a save or load on the Settings page.
  const hasDateFilterResponse = useStore((state) => state.dateFilterOptions != null);
  const isWasteBenchmarkPercentage = useStore((state) => state.wasteDisplayUnit === "percent");

  const request = useMemo(
    () =>
      hasDateFilterResponse && left && right
        ? buildKpiComparisonRequest({
            regionId: Number(storage.get("regionId")),
            userId: Number(storage.get("userId")),
            left: { sites: left.sites, timeframe: left.timeframe },
            right: { sites: right.sites, timeframe: right.timeframe },
            authorizedSites,
            regionSites,
            isWasteBenchmarkPercentage,
            isSchoolCafe: storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE,
          })
        : null,
    [hasDateFilterResponse, left, right, authorizedSites, regionSites, isWasteBenchmarkPercentage],
  );
  // The payload itself is the request identity: same payload, no refetch.
  const key = request ? JSON.stringify(request) : null;
  const [loaded, setLoaded] = useState<LoadedResult | null>(null);
  // Retry re-sends the same request; clearing the settled result shows loading again.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!key || !request) {
      setLoaded(null);
      return;
    }
    let isCurrent = true;
    const controller = new AbortController();
    fetchKpiComparison(request, controller.signal).then(
      (data) => {
        if (isCurrent) setLoaded({ key, data, error: null });
      },
      (error: unknown) => {
        if (isCurrent) {
          setLoaded({ key, data: null, error: error instanceof Error ? error.message : String(error) });
        }
      },
    );
    return () => {
      isCurrent = false;
      controller.abort();
    };
    // `key` captures everything the request depends on; `attempt` changes only on Retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  if (!key) return { request: null, data: null, isLoading: false, error: null, retry };
  const isSettled = loaded?.key === key;
  return {
    request,
    data: isSettled ? loaded.data : null,
    isLoading: !isSettled,
    error: isSettled ? loaded.error : null,
    retry,
  };
};

/**
 * The comparison for the current store state. Call it once (in the overlay) and pass the result
 * down so every section reads the same datasets.
 */
export const useComparison = (): ComparisonView => {
  const leftDefinition = useComparisonStore((s) => s.left);
  const rightDefinition = useComparisonStore((s) => s.right);
  const kpiFilter = useComparisonStore((s) => s.kpiFilter);
  const needsAttentionOnly = useComparisonStore((s) => s.needsAttentionOnly);
  const focusedKpi = useComparisonStore((s) => s.focusedKpi);
  const setFocusedKpi = useComparisonStore((s) => s.setFocusedKpi);

  const sites = useStore((state) => state.sites);
  const dateFilterOptions = useStore((state) => state.dateFilterOptions);
  const availableKpis = useAvailableKpis();

  const timeframeOptions = useMemo(() => withPriorYearToDate(dateFilterOptions), [dateFilterOptions]);

  const leftContext = useMemo(
    () => buildSideContext(leftDefinition, timeframeOptions, sites, dateFilterOptions),
    [leftDefinition, timeframeOptions, sites, dateFilterOptions],
  );
  const rightContext = useMemo(
    () => buildSideContext(rightDefinition, timeframeOptions, sites, dateFilterOptions),
    [rightDefinition, timeframeOptions, sites, dateFilterOptions],
  );

  const bothSidesSet = isSideComplete(leftDefinition) && isSideComplete(rightDefinition);
  // Nothing is retrieved until both sides are set.
  const result = useKpiComparison(bothSidesSet ? leftContext : null, bothSidesSet ? rightContext : null);

  const kpisInScope = useMemo(() => getSelectedKpis(availableKpis, kpiFilter), [kpiFilter, availableKpis]);


  const periodLengthNotice = useMemo(
    () =>
      bothSidesSet && leftContext && rightContext
        ? getPeriodLengthNotice(leftContext.timeframe, rightContext.timeframe)
        : null,
    [bothSidesSet, leftContext, rightContext],
  );

  const model = useMemo(
    () => (result.data ? mapKpiComparison(result.data, availableKpis) : null),
    [result.data, availableKpis],
  );

  // Filters are applied client-side to the loaded rows (no refetch: they are not part of the
  // request); the API's own flags decide Needs Attention.
  const rows = useMemo(
    () => (model ? filterComparisonRows(model.rows, kpisInScope, needsAttentionOnly) : []),
    [model, kpisInScope, needsAttentionOnly],
  );

  // One filtered collection feeds both the KPI table and the Summary (NXT-79248).
  const summary = useMemo(() => summarizeComparisonRows(rows), [rows]);

  // A focused KPI that falls out of scope (KPI filter, Needs Attention, or lost access) is cleared.
  useEffect(() => {
    if (!focusedKpi) return;
    const stillVisible = model ? rows.some((row) => row.kpi === focusedKpi) : kpisInScope.includes(focusedKpi);
    if (!stillVisible) setFocusedKpi(null);
  }, [focusedKpi, model, rows, kpisInScope, setFocusedKpi]);

  const { isLoading, error } = result;
  const isReady = bothSidesSet && !isLoading && !error && result.data !== null;

  return {
    left: { context: leftContext, isLoading, error },
    right: { context: rightContext, isLoading, error },
    result,
    model,
    bothSidesSet,
    isLoading,
    isReady,
    periodLengthNotice,
    availableKpis,
    kpisInScope,
    rows,
    summary,
    timeframeOptions,
  };
};
