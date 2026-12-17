import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store/useStore";
import { SchoolieInsightsPanel } from "../components/dashboard/SchoolieInsightsPanel";
import { KPIDetailsPanel } from "../components/dashboard/KPIDetailsPanel";
import { KPIConfigPanel } from "../components/dashboard/KPIConfigPanel";
import KPIBenchmarkConfig from "../components/KPIBenchmarkConfig";
import { DashboardHeaderSkeleton } from "../components/dashboard/skeletons/DashboardHeaderSkeleton";
import { DashboardKpiCardsSkeleton } from "../components/dashboard/skeletons/DashboardKpiCardsSkeleton";
import { InsightsEmptyState } from "../components/dashboard/InsightsEmptyState";
import { getAiReport, runAiPromptByCode, runAiPromptConfig, updateKPIBatch } from "../lib/api";
import { formatPrintHeaderDate, formatPrintDateRange } from "../lib/printUtils";
import { shouldShowSchoolPerformance } from "../lib/schoolPerformanceGating";
import { getKpiDisplayLabel } from "../utility/kpiLabelMapper";
import {
  EcoDisadvantage,
  KPI,
  MealEquivalentResponse,
  MealsADP,
  RevenuePayload,
  WasteMetrics,
} from "../types";
import React from "react";
import useDashboardApi from "../hooks/useDashboardApi";
import useDashboardData from "../hooks/useDashboardData";
import {
  EXTENDED_KPI_AI_FIELDS,
  EXTENDED_KPI_AI_FIELDS_WITH_DEFAULTS,
  nameMapping,
  DEFAULT_PROMPT_TYPE_CODE,
} from "../constants";
import { MealsEligibility } from "../components/distribution/order-details/types";
import { storage } from "../lib/storage";
import { buildKpiRefreshRequest } from "../utility/buildKpiRefreshRequest";
import { refreshAffectedKpis, type KpiRefreshExecutionContext } from "../utility/refreshAffectedKpis";
import { loadMeals, type LoadMealsRequest } from "../utility/loadMeals";
import { loadWaste, type LoadWasteRequest } from "../utility/loadWaste";
import { loadRevenue, type LoadRevenueRequest } from "../utility/loadRevenue";
import { loadMEQs, type LoadMEQsRequest } from "../utility/loadMEQs";
import { loadMealsADP, type LoadMealsADPRequest } from "../utility/loadMealsADP";
import { loadEcoDis, type LoadEcoDisRequest } from "../utility/loadEcoDis";
import { loadInventoryTurnoverRate, type LoadInventoryTurnoverRateRequest } from "../utility/loadInventoryTurnoverRate";
import { loadPhysicalInventoryDiscrepancy, type LoadPhysicalInventoryDiscrepancyRequest } from "../utility/loadPhysicalInventoryDiscrepancy";
import { loadMplh, type LoadMplhRequest } from "../utility/loadMplh";
import { loadALaCarte, type LoadALaCarteRequest } from "../utility/loadALaCarte";
import { loadReimbursables, type LoadReimbursablesRequest } from "../utility/loadReimbursables";
import { loadInventoryValue, type LoadInventoryValueRequest } from "../utility/loadInventoryValue";
import { loadPna, type LoadPnaRequest } from "../utility/loadPna";
import { loadEnp, type LoadEnpRequest } from "../utility/loadEnp";
import { DATE_FORMATS, KPI_TYPES } from "../constants";
import { format } from "date-fns";
import { getEcoAsOfDate } from "../utility/utility";
import { SchoolPerformanceSkeleton } from "../components/dashboard/skeletons/SchoolPerformanceSkeleton";
import { PerformanceTrendsSkeleton } from "../components/dashboard/skeletons/PerformanceTrendsSkeleton";


const LazyDashboardKpiCards = React.lazy(() =>
  import("../components/dashboard/DashboardKpiCards").then((module) => ({
    default: module.DashboardKpiCards,
  })),
);
const LazySchoolPerformanceSection = React.lazy(() =>
  import("../components/dashboard/SchoolPerformanceSection").then((module) => ({
    default: module.SchoolPerformanceSection,
  })),
);

const LazyDashboardHeader = React.lazy(() =>
  import("../components/dashboard/DashboardHeader").then((module) => ({
    default: module.DashboardHeader,
  })),
);

const LazyPerformanceTrends = React.lazy(
  () => import("../components/dashboard/performance-trends"),
);

// RunPromptByCode prompt code for a KPI card: the card title with spaces and punctuation removed, e.g. "Eco Dis" → "EcoDis".
const toAiPromptCode = (title: string) => title.replace(/[^A-Za-z0-9]+/g, "");

const Dashboard = () => {
  const {
    setDashboardLoading,
    setEcoDis,
    setMealRegionDetails,
    setMealsADP,
    setRevenueDetails,
    setMeqs,
    setWasteInfo,
    setInventoryRateOverview,
    setPhysicalInventoryDiscrepancyInfo,
    setMplhInfo,
    setAlaCarteInfo,
    setReimbursablesInfo,
    setInventoryInfo,
    setPnaInfo,
    setEnpInfo,
    setFilters,
    selectedTimeframe,
    dashboardLoading,
    filters,
    physicalInventoryDiscrepancyInfo,
    setIsBenchmarkValuesUpdated,
    user,
    authorizedSites,
  } = useStore();

  // Track whether a dashboard refresh is needed when the KPI config panel closes.
  // Set to true whenever updateKPIBatch() succeeds, reset after triggering refresh.
  // This ensures exactly one refresh happens for multiple edits.
  const pendingDashboardRefresh = useRef(false);
  const kpiSnapshotRef = useRef('');
  const orchestrationIdRef = useRef(0);
  const [selectedSchool, setSelectedSchool] = useState<number>(0);
  const [isBenchmarkConfigOpen, setIsBenchmarkConfigOpen] = useState(false);
  const [isSchoolieOpen, setIsSchoolieOpen] = useState(false);
  const [isKPIConfigOpen, setIsKPIConfigOpen] = useState(false);
  const [selectedKPI, setSelectedKPI] = useState<KPI | null>(null);
  const [benchmarkId, setBenchmarkId] = useState<number | null>(null);
  const [loadingKpis, setLoadingKpis] = useState<Set<string>>(new Set());
  // Stable reference for passing to useDashboardApi
  const handleSetLoadingKpis = useCallback((kpis: Set<string>) => {
    setLoadingKpis(kpis);
  }, []);
  // Clear a specific KPI from loading state when its request completes
  const handleClearLoadingKpi = useCallback((kpiName: string, refreshId: number) => {
    setLoadingKpis(prev => {
      const next = new Set(prev);
      next.delete(kpiName);
      return next;
    });
  }, []);
  // Track which KPI names are currently loading during selective refresh
  const [schoolPerformanceSiteId, setSchoolPerformanceSiteId] = useState<
    number | undefined
  >();
  const [schoolPerformanceSiteName, setSchoolPerformanceSiteName] = useState<
    string | undefined
  >();
  const [schoolBenchmarks, setSchoolBenchmarks] = useState<
    Record<string, number>
  >({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [trendKpiName, setTrendKpiName] = useState<string>('');
  // ORCHESTRATION STATE: Owned exclusively by the refresh workflow (modal close handler).
  // Only modified in two places:
  // 1. Refresh initiation (modal close) → set to false (multi-site) or true (single-site)
  // 2. SchoolPerformanceSection.onCompleted() → set to true (signals completion)
  // Do not modify this state from child components, effects, or other hooks.
  //
  // FUTURE: If additional dashboard prerequisites are introduced (e.g., another async section
  // that must complete before Performance Trends), consider evolving this to an explicit
  // refresh state machine or controller instead of adding more boolean flags.
  // Example: RefreshPhase = "idle" | "dashboard-loading" | "schoolperf-loading" | "trends-loading" | "complete"
  const [schoolPerformanceReady, setSchoolPerformanceReady] = useState(false);

  // Set while the Schoolie panel shows a School Performance / Performance Trends analysis:
  // the panel title and how to (re)run it.
  const [sectionSchoolie, setSectionSchoolie] = useState<{ title: string; run: () => void } | null>(null);

  const [kpiAiReport, setKpiAiReport] = useState<{
    isLoading: boolean;
    data: string | undefined;
    error: boolean;
  }>({
    isLoading: false,
    data: undefined,
    error: false,
  });

  const {
    error: dashboardError,
    dateRange,
    activeColumns,
    benchmarkColumns,
    isHistoryEnabled,
    initialized,
    siteAccess,
    retrySiteAuthorization,
  } = useDashboardApi([selectedSchool], {
    setLoadingKpis: handleSetLoadingKpis,
    clearLoadingKpi: handleClearLoadingKpi,
  });
  
  const {
    kpis,
    getAggregatedKPIValue,
    getExpectedBenchmarkVal,
    getBenchmarkStatus,
    selectedSchoolName,
  } = useDashboardData([selectedSchool]);


  useEffect(() => {
    setDashboardLoading(true);
    setEcoDis({} as EcoDisadvantage);
    setMealRegionDetails({} as MealsEligibility);
    setMealsADP({} as MealsADP);
    setRevenueDetails({} as RevenuePayload);
    setMeqs({} as MealEquivalentResponse);
    setWasteInfo({} as WasteMetrics);
    setInventoryRateOverview(null);
    setPhysicalInventoryDiscrepancyInfo(null);
    setMplhInfo(null);
    setAlaCarteInfo(null);
    setReimbursablesInfo(null);
    setInventoryInfo(null);
    setPnaInfo(null);
    setEnpInfo(null);
    setFilters({ siteIdList: [], siteTypeIdList: [] });
  }, []);
  const showSchoolPerformance = shouldShowSchoolPerformance(filters);

  // Create orchestration key that changes when filters/date/school/timeframe change
  // This forces remount of both School Performance and Performance Trends components,
  // restarting the orchestration sequence for each meaningful data change
  const orchestrationKey = useMemo(
    () =>
      JSON.stringify({
        filters: filters ? { siteIdList: filters.siteIdList, siteTypeIdList: filters.siteTypeIdList } : null,
        start: dateRange.start?.getTime?.() ?? dateRange.start,
        end: dateRange.end?.getTime?.() ?? dateRange.end,
        selectedSchool,
        selectedTimeframe,
      }),
    [filters, dateRange, selectedSchool, selectedTimeframe],
  );

  // NOTE: LOADING_SET is now handled synchronously in useDashboardApi via setLoadingKpis callback.
  // This removed the race condition where effects would run after APIs already started.
  // useDashboardApi owns the complete loading lifecycle:
  // 1. fetchData starts → setLoadingKpis(all affected KPIs) [synchronous, before API calls]
  // 2. API batch completes → clearLoadingKpi(specific KPI) [per-KPI, when request finishes]

  // Note: schoolPerformanceReady is now reset explicitly in the refresh initiation logic
  // (modal close handler above) rather than in a passive effect.
  // This ensures it's set deterministically at the start of every refresh, not dependent
  // on whether orchestrationKey or showSchoolPerformance happened to change.

  // Build refresh execution context once
  const refreshExecutionContext = useMemo<KpiRefreshExecutionContext>(() => {
    const regionId = Number(storage.get("regionId")) || 0;
    const userId = Number(storage.get("userId")) || 0;
    const noFilters = !filters || (filters.siteIdList.length === 0 && filters.siteTypeIdList.length === 0);

    const ecoDisRequest: LoadEcoDisRequest = {
      regionId,
      userId,
      asOfDate: format(getEcoAsOfDate(selectedTimeframe, dateRange), DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const mealsRequest: LoadMealsRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const wasteRequest: LoadWasteRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
      isWasteBenchmarkPercentage: useStore.getState().wasteDisplayUnit === "percent",
    };

    const revenueRequest: LoadRevenueRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const meqRequest: LoadMEQsRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const mealsAdpRequest: LoadMealsADPRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const inventoryTurnoverRateRequest: LoadInventoryTurnoverRateRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      selectedTimeframe,
      noFilters,
      filters,
      authorizedSites,
    };

    const physicalInventoryDiscrepancyRequest: LoadPhysicalInventoryDiscrepancyRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      selectedTimeframe,
      noFilters,
      filters,
    };

    const mplhRequest: LoadMplhRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const alaCarteRequest: LoadALaCarteRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const reimbursablesRequest: LoadReimbursablesRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const inventoryValueRequest: LoadInventoryValueRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      selectedTimeframe,
      noFilters,
      filters,
      authorizedSites,
    };

    const pnaRequest: LoadPnaRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    const enpRequest: LoadEnpRequest = {
      regionId,
      userId,
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      noFilters,
      filters,
      authorizedSites,
    };

    return {
      ecoDisRequest,
      loadEcoDis,
      setEcoDis,
      clearEcoDis: () => setEcoDis({} as EcoDisadvantage),
      inventoryTurnoverRateRequest,
      loadInventoryTurnoverRate,
      setInventoryRateOverview,
      clearInventoryRateOverview: () => setInventoryRateOverview(null),
      physicalInventoryDiscrepancyRequest,
      loadPhysicalInventoryDiscrepancy,
      setPhysicalInventoryDiscrepancyInfo,
      clearPhysicalInventoryDiscrepancyInfo: () => setPhysicalInventoryDiscrepancyInfo(null),
      mplhRequest,
      loadMplh,
      setMplhInfo,
      clearMplhInfo: () => setMplhInfo(null),
      alaCarteRequest,
      loadALaCarte,
      setAlaCarteInfo,
      clearAlaCarteInfo: () => setAlaCarteInfo(null),
      reimbursablesRequest,
      loadReimbursables,
      setReimbursablesInfo,
      clearReimbursablesInfo: () => setReimbursablesInfo(null),
      inventoryValueRequest,
      loadInventoryValue,
      setInventoryInfo,
      clearInventoryInfo: () => setInventoryInfo(null),
      pnaRequest,
      loadPna,
      setPnaInfo,
      clearPnaInfo: () => setPnaInfo(null),
      enpRequest,
      loadEnp,
      setEnpInfo,
      clearEnpInfo: () => setEnpInfo(null),
      mealsRequest,
      loadMeals,
      setMealRegionDetails,
      clearMealRegionDetails: () => setMealRegionDetails({} as MealsEligibility),
      wasteRequest,
      loadWaste,
      setWasteRegionDetails: setWasteInfo,
      clearWasteRegionDetails: () => setWasteInfo({} as WasteMetrics),
      revenueRequest,
      loadRevenue,
      setRevenueRegionDetails: setRevenueDetails,
      clearRevenueRegionDetails: () => setRevenueDetails({} as RevenuePayload),
      meqRequest,
      loadMEQs,
      setMeqs,
      clearMeqs: () => setMeqs({} as MealEquivalentResponse),
      mealsAdpRequest,
      loadMealsADP,
      setMealsADP,
      clearMealsADP: () => setMealsADP({} as MealsADP),
    };
  }, [authorizedSites, dateRange, filters, selectedTimeframe, setMealRegionDetails, setMeqs, setRevenueDetails, setWasteInfo, setMealsADP, setEcoDis, setInventoryRateOverview, setPhysicalInventoryDiscrepancyInfo, setMplhInfo, setAlaCarteInfo, setReimbursablesInfo, setInventoryInfo, setPnaInfo, setEnpInfo]);

  const handleKPIVisibilityChange = async (
    kpiId: string,
    isActive: boolean,
  ) => {
    if (!kpis) return;

    // Deep copy previous state for safe rollback
    const previousKPIs = structuredClone(kpis);

    try {
      setIsRefreshing(true);

      // Create updated KPIs array with new visibility
      const updatedKPIs = kpis.map((kpi) =>
        kpi.preferenceId === kpiId ? { ...kpi, isActive: isActive } : kpi,
      );

      // Optimistic update: update store immediately
      // Dashboard rerenders instantly showing/hiding the KPI card
      useStore.getState().setKpis(updatedKPIs);

      // Persist changes to the database
      const result = await updateKPIBatch(updatedKPIs);

      if (result) {
        // Save succeeded, trigger selective refresh for any changes (enable or disable)
        const refreshRequest = buildKpiRefreshRequest(previousKPIs, updatedKPIs);

        // Call refreshAffectedKpis for both enabled and disabled KPIs to maintain consistency:
        // - Enabled KPIs: load fresh data
        // - Disabled KPIs: clear stale data from store
        if (refreshRequest.enabledIds.length > 0 || refreshRequest.disabledIds.length > 0) {
          setLoadingKpis(prev => new Set([...prev, ...refreshRequest.enabledIds]));

          try {
            await refreshAffectedKpis(refreshRequest, refreshExecutionContext);
          } finally {
            // Clear only the KPIs that just completed refresh
            setLoadingKpis(prev => {
              const next = new Set(prev);
              refreshRequest.enabledIds.forEach(id => next.delete(id));
              return next;
            });
          }
        }

        // Also mark for full refresh path (benchmarks, etc.)
        const wasActive = previousKPIs.find(k => k.preferenceId === kpiId)?.isActive;
        const isNowActive = updatedKPIs.find(k => k.preferenceId === kpiId)?.isActive;
        if (!wasActive && isNowActive) {
          pendingDashboardRefresh.current = true;
        }
      } else {
        // Save failed, rollback to previous state
        useStore.getState().setKpis(previousKPIs);
        console.error("Failed to save KPI visibility configuration");
      }
    } catch (error) {
      // Save failed, rollback to previous state
      useStore.getState().setKpis(previousKPIs);
      console.error("Error updating KPI visibility:", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleKPIOrderChange = async (updatedKPIs: KPI[]) => {
    if (!kpis) return;

    // Deep copy previous state for safe rollback
    const previousKPIs = structuredClone(kpis);

    try {
      setIsRefreshing(true);

      // Update display order for each KPI
      const reorderedKPIs = updatedKPIs.map((kpi, index) => ({
        ...kpi,
        displayOrder: index + 1,
      }));

      // Optimistic update: update store immediately
      // Dashboard rerenders instantly with new KPI order
      useStore.getState().setKpis(reorderedKPIs);

      // Persist changes to the database
      const result = await updateKPIBatch(reorderedKPIs);

      if (result) {
        // Save succeeded, keep the optimistic state
        // No full dashboard refresh needed - order changes don't require reloading KPI values
        // Dashboard already updated from the store
      } else {
        // Save failed, rollback to previous state
        useStore.getState().setKpis(previousKPIs);
        console.error("Failed to save KPI order configuration");
      }
    } catch (error) {
      // Save failed, rollback to previous state
      useStore.getState().setKpis(previousKPIs);
      console.error("Error updating KPI order:", error);
    } finally {
      setIsRefreshing(false);
    }
  };
  // Move memoized hooks and callbacks above conditional returns so hook order is stable
  const getReportsInfo = async (payload: any) => {
    try {
      const resp = await runAiPromptConfig(payload);
      setKpiAiReport({ isLoading: false, data: resp.PayLoad.response, error: false });
    } catch {
      setKpiAiReport({ isLoading: false, data: undefined, error: true });
    }
  };

  // Order KPIs based on display_order (memoized and non-mutating)
  const orderedKPIs = useMemo(() => {
    if (!Array.isArray(kpis)) return [];
    return [...kpis].sort((a, b) => {
      if (a.displayOrder === b.displayOrder) {
        return (a.name || '').localeCompare(b.name || '');
      }
      return a.displayOrder - b.displayOrder;
    });
  }, [kpis]);

  // NOTE: Response-driven loading clearing removed. Loading completion is now
  // explicitly managed by useDashboardApi via clearLoadingKpi callback.
  // Do NOT infer request completion from store values (they may belong to previous refresh).

  // Stable dateRange object so children don't receive a new reference on each render
  const stableDateRange = useMemo(
    () => ({
      start: dateRange.start,
      end: dateRange.end,
      // include description if present to keep parity with original shape
      description: (dateRange as any).description,
    }),
    [
      dateRange.start?.getTime?.() ?? dateRange.start,
      dateRange.end?.getTime?.() ?? dateRange.end,
      (dateRange as any).description,
    ],
  );

  const exportDateRange = useMemo(() => {
    const desc = (stableDateRange as { description?: string }).description;
    if (desc) return desc;
    if (stableDateRange.start && stableDateRange.end) {
      return formatPrintDateRange(stableDateRange.start as Date, stableDateRange.end as Date);
    }
    return undefined;
  }, [stableDateRange]);

  // Access-based empty state: decided at orchestration level from site
  // authorization, so no KPI cards, sections or drawers render (or fetch).
  const hasNoSiteAccess = siteAccess === "none" || siteAccess === "error";

  const isFiltersDisabled = useMemo(() => {
    return dashboardLoading || loadingKpis.size > 0;
  }, [dashboardLoading, loadingKpis]);

  const getCustomFieldByObject = (acc: any, field: { key: string }) => {
    const customValue: Record<string, any> = {};
    // Example custom logic based on field.key
    if (field.key === "physicalInventoryTotalNetDiscrepancy") {
      customValue[field.key] =
        physicalInventoryDiscrepancyInfo?.totalNetDiscrepancy || 0;
    } else if (field.key === "physicalInventoryTotalInventoryValue") {
      customValue[field.key] =
        physicalInventoryDiscrepancyInfo?.totalInventoryValue || 0;
    } else if (
      field.key === "physicalInventoryDiscrepancyBenchmarkPercentage"
    ) {
      customValue[field.key] = physicalInventoryDiscrepancyInfo?.benchmark;
    } else if (
      field.key === "physicalInventoryDiscrepancyPercentageOfTotalInv"
    ) {
      customValue[field.key] =
        physicalInventoryDiscrepancyInfo?.discrepancyPercentageOfTotalInv;
    } else if (
      field.key === "physicalInventoryTotalNetDiscrepancyByBenchmarkValue"
    ) {
      customValue[field.key] =
        physicalInventoryDiscrepancyInfo?.totalNetDiscrepancyByBenchmark || 0;
    }

    return {
      ...customValue,
    };
  };

  const kpisForAiInsightsReport = function () {
    const userId = Number(storage.get("userId"));
    const regionId = Number(storage.get("regionId"));
    let extendKpiObject = {};
    const kpiObject: any[] = [];
    orderedKPIs
      ?.filter((kpi) => kpi.isActive)
      .map((kpi) => {
        const value = getAggregatedKPIValue(kpi.preferenceId);
        const expectedBenchmark =
          getExpectedBenchmarkVal(kpi.preferenceId) || 0;
        const name = nameMapping[kpi.name];
        if (!name) {
          const extendedFields = EXTENDED_KPI_AI_FIELDS[kpi.benchmarkId];

          if (extendedFields) {
            const props = extendedFields.reduce(
              (acc, field) => {
                if (field.source === "value") {
                  acc[field.key] = value || 0;
                } else if (field.source === "benchmark") {
                  acc[field.key] = expectedBenchmark;
                } else if (field.source === "custom") {
                  // Handle any custom logic for specific fields if needed
                  const customValue = getCustomFieldByObject(acc, field); // Implement this function based on your requirements
                  acc = { ...acc, ...customValue };
                }

                return acc;
              },
              {} as Record<string, number>,
            );

            extendKpiObject = {
              ...extendKpiObject,
              ...props,
            }; // ← you were missing this push too!
          }

          return null;
        }

        const props = {
          [name]: value || 0,
          [`${name}Benchmark`]: expectedBenchmark,
        };
        kpiObject.push(props);
      });
    setKpiAiReport(() => ({ isLoading: true, data: undefined, error: false }));

    getReportsInfo({
      siteId: selectedSchool,
      startDate: dateRange.start.toLocaleDateString("en-CA"),
      endDate: dateRange.end.toLocaleDateString("en-CA"),
      dateRangeId: selectedTimeframe,
      ...kpiObject.reduce(
        (acc: { [key: string]: number }, currentItem: any) => {
          Object.keys(currentItem).map((key) => {
            acc[key] = Number(currentItem[key]);
          });
          return acc;
        },
        {},
      ),
      ...EXTENDED_KPI_AI_FIELDS_WITH_DEFAULTS,
      ...extendKpiObject,
      siteIdList: filters?.siteIdList?.length ? filters.siteIdList : [],
      siteTypeIdList: filters?.siteTypeIdList?.length
        ? filters.siteTypeIdList
        : [],
      regionId,
      userId,
      // Dashboard-wide report always uses the general insights prompt; KPI cards use kpiSchoolieReport.
      promptTypeCode: DEFAULT_PROMPT_TYPE_CODE,
    });
  };

  // The response each card's MultiSelect API returned on page load
  // (/api/EcoDis/MultiSelect, /api/Meals/MultiSelect, …), read from the store.
  const getKpiApiResponse = (kpiName: string): unknown => {
    const state = useStore.getState();
    switch (kpiName) {
      case KPI_TYPES.ECODIS:
        return state.ecoDis;
      case KPI_TYPES.MEALS:
        return state.mealRegionDetails;
      // One MealsADP response carries breakfast, lunch, snack and supper.
      case KPI_TYPES.BREAKFAST:
      case KPI_TYPES.LUNCH:
      case KPI_TYPES.SNACK:
      case KPI_TYPES.SUPPER:
        return state.mealsADP;
      case KPI_TYPES.REVENUE:
        return state.revenueDetails;
      case KPI_TYPES.MEQS:
        return state.meqs;
      case KPI_TYPES.WASTE:
        return state.wasteInfo;
      case KPI_TYPES.INVENTORY:
        return state.inventoryInfo;
      case KPI_TYPES.INVENTORY_TURNOVER_RATE:
        return state.inventoryTurnOverInfo;
      case KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY:
        return state.physicalInventoryDiscrepancyInfo;
      case KPI_TYPES.MPLH:
        return state.mplhInfo;
      case KPI_TYPES.PNA:
        return state.pnaInfo;
      case KPI_TYPES.ENP:
        return state.enpInfo;
      case KPI_TYPES.A_LA_CARTE:
        return state.alacartInfo;
      case KPI_TYPES.REIMBURSABLES:
        return state.reimbursablesInfo;
      default:
        return null;
    }
  };

  // Card drawer → Ask Schoolie: RunPromptByCode gets the card's prompt code and
  // that card's API response as a JSON string.
  const kpiSchoolieReport = async () => {
    if (!selectedKPI) return;
    const response = getKpiApiResponse(selectedKPI.name);
    setKpiAiReport({ isLoading: true, data: undefined, error: false });
    try {
      const resp = await runAiPromptByCode({
        aiPromptCode: toAiPromptCode(getKpiDisplayLabel(selectedKPI.name)),
        dataText: JSON.stringify(response ?? {}),
      });
      setKpiAiReport({ isLoading: false, data: resp.PayLoad.response, error: false });
    } catch {
      setKpiAiReport({ isLoading: false, data: undefined, error: true });
    }
  };

  // Section header → Ask Schoolie: RunPromptByCode gets the section's prompt code
  // and the data behind that section as a JSON string.
  const runSectionSchoolie = async (
    aiPromptCode: string,
    loadData: () => unknown | Promise<unknown>,
  ) => {
    setKpiAiReport({ isLoading: true, data: undefined, error: false });
    try {
      const data = await loadData();
      const resp = await runAiPromptByCode({
        aiPromptCode,
        dataText: JSON.stringify(data ?? {}),
      });
      setKpiAiReport({ isLoading: false, data: resp.PayLoad.response, error: false });
    } catch {
      setKpiAiReport({ isLoading: false, data: undefined, error: true });
    }
  };

  const openSectionSchoolie = (
    title: string,
    aiPromptCode: string,
    loadData: () => unknown | Promise<unknown>,
  ) => {
    const run = () => runSectionSchoolie(aiPromptCode, loadData);
    setSectionSchoolie({ title, run });
    run();
    setIsSchoolieOpen(true);
  };

  // Stable callback to avoid re-creating prop on every render
  const handleSchoolClickByKPI = useCallback(
    (schoolId: number, kpiName: string, schoolName: string) => {
      setSchoolPerformanceSiteId(schoolId);
      setSchoolPerformanceSiteName(schoolName);
      setSelectedKPI(kpis?.find((kpi) => kpi.name.includes(kpiName)) || null);
    },
    [kpis],
  );

  const [orchestrationId, setOrchestrationId] = useState(0);

  // Orchestration entry point for user-initiated dashboard refreshes (filter/timeframe changes).
  // Called before the new state is applied, so we can make decisions based on the NEW context.
  // Returns orchestration ID to prevent stale callbacks from old renders.
  const startDashboardOrchestration = useCallback(
    (nextFilters?: Filters) => {
      orchestrationIdRef.current++;
      const id = orchestrationIdRef.current;

      const effectiveFilters = nextFilters ?? filters;
      const wait = shouldShowSchoolPerformance(effectiveFilters);

      setSchoolPerformanceReady(!wait);
      setOrchestrationId(id);

      return id;
    },
    [filters],
  );

  const handleBenchmarkConfigurationSaved = useCallback(() => {
    startDashboardOrchestration();
    setIsBenchmarkValuesUpdated(true);
  }, [startDashboardOrchestration]);

  const handleRetryLoadKpis = useCallback(() => {
    setDashboardLoading(true);
    startDashboardOrchestration();
  }, [startDashboardOrchestration]);

  return (
    <div className={"space-y-6"}>
      {/* ── Print-only report header (hidden on screen, shown during print) ── */}
      <div className="print-report-header print-avoid-break" aria-hidden="true">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: '#eef2ff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#4f46e5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
            </svg>
          </div>
          <div>
            <p style={{ fontSize: 18, fontWeight: 700, color: '#111827', margin: 0, lineHeight: 1.2 }}>
              Schoolie Insights
            </p>
            <p style={{ fontSize: 11, color: '#6b7280', margin: 0, marginTop: 2 }}>
              {formatPrintHeaderDate()}
            </p>
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 11, color: '#6b7280', lineHeight: 1.6 }}>
          {selectedSchoolName && (
            <div style={{ fontWeight: 600, color: '#374151' }}>{selectedSchoolName}</div>
          )}
          {stableDateRange.start && stableDateRange.end && (
            <div>{formatPrintDateRange(stableDateRange.start as Date, stableDateRange.end as Date)}</div>
          )}
        </div>
      </div>

      {/* ── Dashboard toolbar (hidden during print) ── */}
      <div className="no-print">
        <React.Suspense
          fallback={<DashboardHeaderSkeleton />}
        >
          <LazyDashboardHeader
            onOpenBenchmarks={() => setIsBenchmarkConfigOpen(true)}
            onOpenSchoolie={() => {
              setSectionSchoolie(null);
              kpisForAiInsightsReport();
              setIsSchoolieOpen(true);
            }}
            onOpenKPIConfig={() => {
              kpiSnapshotRef.current = (kpis || []).map(k => `${k.benchmarkId}:${k.isActive ? 1 : 0}`).join('|');
              setIsKPIConfigOpen(true);
            }}
            isLoading={dashboardLoading}
            isFiltersDisabled={isFiltersDisabled}
            isAccessRestricted={hasNoSiteAccess}
            onBeforeApplyFilters={startDashboardOrchestration}
            onBeforeTimeframeChange={startDashboardOrchestration}
            exportMeta={{
              schoolName: selectedSchoolName || (storage.get("regionName") as string) || user?.district_name,
              dateRange: exportDateRange,
              trendKpiLabel: trendKpiName,
            }}
          />
        </React.Suspense>
      </div>

      {hasNoSiteAccess ? (
        <InsightsEmptyState
          variant={siteAccess === "none" ? "no-sites" : "api-error"}
          onRetry={retrySiteAuthorization}
        />
      ) : (
      <>
      {/* Lazy load DashboardKpiCards */}
      <div data-print-section="kpi-cards">
        {/* Show skeleton during initial bootstrap phase (while KPI config is being fetched).
            Once initialized, orderedKPIs will either be populated or definitively empty.
            This prevents a blank white screen between getDateFilterOptions/getKpisData and KPI data loading. */}
        {siteAccess === "pending" || (!initialized && orderedKPIs.length === 0) ? (
          <DashboardKpiCardsSkeleton />
        ) : (
          <React.Suspense fallback={<DashboardKpiCardsSkeleton />}>
            <LazyDashboardKpiCards
              selectedSchool={selectedSchool}
              isRefreshing={isRefreshing}
              orderedKPIs={orderedKPIs || []}
              schoolBenchmarks={schoolBenchmarks}
              setSchoolPerformanceSiteId={setSchoolPerformanceSiteId}
              setSelectedKPI={setSelectedKPI}
              setSchoolPerformanceSiteName={setSchoolPerformanceSiteName}
              dashboardError={dashboardError}
              dashboardLoading={dashboardLoading}
              loadingKpis={loadingKpis}
              onRetryLoadKpis={handleRetryLoadKpis}
            />
          </React.Suspense>
        )}
      </div>

      {/* Lazy load SchoolPerformanceSection */}
      {!dashboardLoading &&
        showSchoolPerformance === true &&
        kpis.length > 0 && (
          <div data-print-section="school-performance" key={`school-perf-${orchestrationKey}`}>
            <React.Suspense
              fallback={<SchoolPerformanceSkeleton />}
            >
              <LazySchoolPerformanceSection
                dateRange={stableDateRange}
                onSchoolClickByKPI={handleSchoolClickByKPI}
                kpis={kpis}
                selectedSchool={selectedSchool}
                extendedColumns={activeColumns}
                orchestrationId={orchestrationId}
                onAskSchoolie={(loadMetrics) =>
                  openSectionSchoolie("School Performance", "SchoolPerformance", loadMetrics)
                }
                onCompleted={(completedId) => {
                  if (completedId === orchestrationId) {
                    setSchoolPerformanceReady(true);
                  }
                }}
              />
            </React.Suspense>
          </div>
        )}

      {/* Lazy load PerformanceTrends - only after SchoolPerformance completes */}
      {schoolPerformanceReady && !dashboardLoading && kpis?.length > 0 && (
        <div data-print-section="performance-trends" key={`trends-${orchestrationKey}`}>
          <React.Suspense
            fallback={<PerformanceTrendsSkeleton />}
          >
            <LazyPerformanceTrends
              kpis={orderedKPIs}
              selectedSchool={selectedSchool}
              dateRange={stableDateRange}
              setBenchmarkId={setBenchmarkId}
              benchmarkId={benchmarkId ?? undefined}
              onKpiChange={setTrendKpiName}
              onAskSchoolie={(trendKpi, chartData) => {
                const kpiLabel = trendKpi ? getKpiDisplayLabel(trendKpi.name) : trendKpiName;
                openSectionSchoolie(
                  kpiLabel ? `Performance Trends - ${kpiLabel}` : "Performance Trends",
                  "PerformanceTrend",
                  () => ({ kpi: kpiLabel, trend: chartData }),
                );
              }}
            />
          </React.Suspense>
        </div>
      )}
      </>
      )}

      {isBenchmarkConfigOpen && (
        <KPIBenchmarkConfig
          isOpen={isBenchmarkConfigOpen}
          onClose={() => {
            setIsBenchmarkConfigOpen(false);
          }}
          onConfigurationSaved={handleBenchmarkConfigurationSaved}
          extendedKPIs={benchmarkColumns}
          isHistoryEnabled={isHistoryEnabled}
        />
      )}

      {selectedKPI && (
        <KPIDetailsPanel
          isOpen={!!selectedKPI}
          onClose={() => {
            setSelectedKPI(null);
            setIsSchoolieOpen(false);
          }}
          onAskSchoolie={() => {
            setSectionSchoolie(null);
            kpiSchoolieReport();
            setIsSchoolieOpen(true);
          }}
          kpi={selectedKPI}
          value={Number(getAggregatedKPIValue(selectedKPI.preferenceId)) || 0}
          dateRange={stableDateRange}
          selectedSchool={selectedSchool}
          schoolBenchmark={schoolBenchmarks[selectedKPI.preferenceId]}
          expectedBenchmark={
            getExpectedBenchmarkVal(selectedKPI.preferenceId) || 0
          }
          cardBenchmarkStatusId={getBenchmarkStatus(selectedKPI.preferenceId)}
          schoolPerformanceSiteId={schoolPerformanceSiteId || 0}
          schoolPerformanceSiteName={schoolPerformanceSiteName || ""}
        />
      )}

      {/* Rendered after the KPI drawer so, when opened from a card, it stacks on top of it;
          closing it leaves the card drawer open. */}
      {isSchoolieOpen && (
        <SchoolieInsightsPanel
          kpiAiReport={kpiAiReport}
          isOpen={isSchoolieOpen}
          onClose={() => {
            setIsSchoolieOpen(false);
            setSectionSchoolie(null);
          }}
          selectedSchoolName={selectedSchoolName}
          dateRange={stableDateRange}
          onRetry={sectionSchoolie?.run ?? (selectedKPI ? kpiSchoolieReport : kpisForAiInsightsReport)}
          kpiName={sectionSchoolie?.title ?? (selectedKPI ? getKpiDisplayLabel(selectedKPI.name) : undefined)}
          width={
            sectionSchoolie
              ? "4xl"
              : selectedKPI
                ? (selectedKPI.name === KPI_TYPES.MPLH ? "6xl" : "4xl")
                : undefined
          }
        />
      )}

      <KPIConfigPanel
        isOpen={isKPIConfigOpen}
        onClose={() => {
          setIsKPIConfigOpen(false);

          
          // If any KPI configuration changes were persisted, trigger a dashboard refresh
          // to fetch the authoritative state from the backend
          if (pendingDashboardRefresh.current) {
            pendingDashboardRefresh.current = false;

            // KPI selective refresh owns its loading state via loadingKpis Set.
            // Global dashboardLoading is reserved for full dashboard refreshes only.
            // Do not set it here.
          }
        }}
        kpis={kpis || []}
        refreshing={dashboardLoading || isRefreshing}
        onKPIVisibilityChange={handleKPIVisibilityChange}
        onKPIOrderChange={handleKPIOrderChange}
      />
    </div>
  );
};

export default Dashboard;