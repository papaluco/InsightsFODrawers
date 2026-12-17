import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { format } from "date-fns";
import {
  BAR_COLORS,
  BENCHMARKS_STATUS,
  DATE_FORMATS,
  FEATURE_NAMES,
} from "../constants";
import { copyChartImageWithCanvas } from "../utility/copyChartImage";
import { storage } from "../lib/storage";
import {
  ChartMeta,
  KPI,
  NormalizedTrendPoint,
  PerformanceReqPayload,
} from "../types";
import {
  getPerformanceTrends,
  getPerformanceTrendsByInterval,
  getPerformanceTrendsInventoryPhysicalDispensary,
  getPerformanceTrendsInventoryTurnover,
  getPerformanceTrendsInventoryValues,
  getPerformanceTrendsMultiSelect,
  getPerformanceTrendsMultiSelectByInterval,
} from "../lib/api";
import { useStore } from "../store/useStore";
import { useInsightsColors } from "../contexts/InsightsDisplayPreferencesContext";
import { overrideColor } from "../lib/semanticColorResolver";
import {
  getPerformanceInventoryPayLoad,
  getPerformanceMultiselectPayLoad,
} from "../lib/payloads/KPIDetailsPayload";
import {
  getKpiDisplayLabel,
  mapInventoryPerformanceToChart,
  mapInventoryTurnOverRateToChart,
  mapPerformanceToChart,
  mapPhysicalInvDispensaryToChart,
} from "../utility";
import { toast } from "../components/common/Toast";
import { getColumnExtractor } from "../components/dashboard/performance-trends/columnExtractors";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "../utility/buildAuthorizedScope";

interface UsePerformanceTrendsProps {
  selectedSchool: number;
  dateRange: {
    start: Date;
    end: Date;
  };
  kpis: KPI[];
  setBenchmarkId: (id: number) => void;
  onKpiChange?: (kpiName: string) => void;
}

export const usePerformanceTrends = ({
  selectedSchool,
  dateRange,
  kpis,
  setBenchmarkId,
  onKpiChange,
}: UsePerformanceTrendsProps) => {
  const [chartData, setChartData] = useState<NormalizedTrendPoint[]>([]);
  const [chartMeta, setChartMeta] = useState<ChartMeta | null>(null);
  const [isLoading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [selectedIntervalId, setSelectedIntervalId] = useState<number | null>(null);
  const { selectedTimeframe, filters, darkMode, authorizedSites } = useStore();
  const userColors = useInsightsColors();

  const { district_id: districtId } = useStore(
    (state) => state.user || { district_id: "" },
  );

  const [selectedKPI, setSelectedKPI] = useState<string>(
    kpis.find((k) => k.isActive)?.preferenceId ?? '',
  );
  const [kpi, setKpi] = useState<KPI>(
    () => kpis.find((k) => k.preferenceId === selectedKPI) ?? ({} as KPI),
  );

  const benchmarkId = kpi?.benchmarkId || 0;

  // Waste symbols follow the district setting (DateFilter isWasteBenchmarkInPercentage): % or $
  const wasteDisplayUnit = useStore((state) => state.wasteDisplayUnit);
  const displayKpi = useMemo<KPI>(
    () =>
      kpi?.benchmarkId === FEATURE_NAMES.WASTE_BENCHMARK_ID
        ? { ...kpi, unitText: wasteDisplayUnit === "percent" ? "Percentage" : "Currency" }
        : kpi,
    [kpi, wasteDisplayUnit],
  );

  // Track the first active KPI to detect when configured order changes while mounted.
  // useState initializer runs only once, so reordering KPIs via Configure KPIs would
  // not update selectedKPI without this ref + effect.
  const firstActiveKpiRef = useRef<string>(
    kpis.find((k) => k.isActive)?.preferenceId ?? '',
  );

  useEffect(() => {
    const newFirstId = kpis.find((k) => k.isActive)?.preferenceId ?? '';
    if (newFirstId && newFirstId !== firstActiveKpiRef.current) {
      firstActiveKpiRef.current = newFirstId;
      setSelectedKPI(newFirstId);
    }
  }, [kpis]);

  const requestIdRef = useRef(0);
  const chartRef = useRef<HTMLDivElement>(null);

  // Removed: pendingFetchRef was used for deferred fetching, but parent now controls mount timing
  // const pendingFetchRef = useRef(false);

  const getPerformanceForInventory = useCallback(
    async (req: PerformanceReqPayload) => {
      const requestId = ++requestIdRef.current;

      const response = await getPerformanceTrendsInventoryValues(req);
      // Ignore stale responses
      if (requestId !== requestIdRef.current) return;

      const { data, meta } = mapInventoryPerformanceToChart(response);
      setChartData(data);
      setChartMeta(meta);
    },
    [],
  );

  const getSchoolsPerformanceData = useCallback(
    async (regionId: number, userId: number, intervalId?: number) => {
      const requestId = ++requestIdRef.current;

      const noFilters =
        !filters ||
        (filters.siteIdList.length === 0 &&
          filters.siteTypeIdList.length === 0);

      const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;

      const startDate = format(dateRange.start, DATE_FORMATS.API);
      const endDate = format(dateRange.end, DATE_FORMATS.API);
      // District Waste setting from DateFilter, read at call time
      const isWasteBenchmarkPercentage = useStore.getState().wasteDisplayUnit === "percent";

      // Interval (Daily/Weekly/Monthly) calls follow the same Region vs MultiSelect routing as the base load.
      let performanceTrends;
      // PE All Schools: MultiSelect with every region site (Region API only until sites load)
      const peAllSchools = !hasAuthorizationSource && noFilters ? getPeAllSchoolsScope() : null;
      if (!hasAuthorizationSource && noFilters && !peAllSchools) {
        performanceTrends = intervalId
          ? await getPerformanceTrendsByInterval(
              regionId,
              startDate,
              endDate,
              userId,
              selectedTimeframe,
              benchmarkId,
              intervalId,
              isWasteBenchmarkPercentage,
            )
          : await getPerformanceTrends(
              selectedSchool,
              regionId,
              startDate,
              endDate,
              userId,
              selectedTimeframe,
              benchmarkId,
              isWasteBenchmarkPercentage,
            );
      } else {
        let scopeFilters = peAllSchools ?? filters;
        if (hasAuthorizationSource) {
          const authorizedScope = buildAuthorizedMultiSelectScope(
            authorizedSites!,
            filters || { siteIdList: [], siteTypeIdList: [] }
          );
          scopeFilters = {
            siteIdList: authorizedScope.siteIdList,
            siteTypeIdList: authorizedScope.siteTypeIdList,
          };
        }

        const payload = getPerformanceMultiselectPayLoad(
          startDate,
          endDate,
          regionId,
          userId,
          scopeFilters,
          selectedTimeframe,
          benchmarkId,
        );

        performanceTrends = intervalId
          ? await getPerformanceTrendsMultiSelectByInterval({ ...payload, intervalId, isWasteBenchmarkPercentage })
          : await getPerformanceTrendsMultiSelect({ ...payload, isWasteBenchmarkPercentage });
      }

      if (requestId !== requestIdRef.current) return;
      const { data, meta } = mapPerformanceToChart(performanceTrends);
      setChartData(data);
      // Interval responses don't drive the chips; keep the list from the last normal load.
      setChartMeta((prevMeta) =>
        intervalId ? { ...meta, intervalList: prevMeta?.intervalList ?? meta.intervalList } : meta,
      );
    },
    [authorizedSites, dateRange, filters, selectedTimeframe, benchmarkId, selectedSchool],
  );

  const getPerformanceForInvTurnoverRate = useCallback(
    async (req: PerformanceReqPayload) => {
      const requestId = ++requestIdRef.current;
      const res = await getPerformanceTrendsInventoryTurnover(req);
      if (requestId !== requestIdRef.current) return;
      const { data, meta } = mapInventoryTurnOverRateToChart(res);
      setChartData(data);
      setChartMeta(meta);
    },
    [],
  );

  const getPerformanceForInvPhysicalDispensary = useCallback(
    async (req: PerformanceReqPayload) => {
      const requestId = ++requestIdRef.current;
      const res = await getPerformanceTrendsInventoryPhysicalDispensary(req);
      if (requestId !== requestIdRef.current) return;
      const { data, meta } = mapPhysicalInvDispensaryToChart(res);
      setChartData(data);
      setChartMeta(meta);
    },
    [],
  );

  const prev = useRef<{
    districtId: string;
    selectedSchool: number;
    start: number;
    end: number;
    benchmarkId: number;
    filterSignature: string;
  } | null>(null);

  const checkChanges = useCallback(() => {
    const prevVal = prev.current;
    const filterSignature = JSON.stringify({ siteIdList: filters?.siteIdList, siteTypeIdList: filters?.siteTypeIdList });
    const currentVal = {
      districtId,
      selectedSchool,
      start: dateRange.start.getTime(),
      end: dateRange.end.getTime(),
      benchmarkId,
      filterSignature,
    };
    const isChange =
      !prevVal ||
      prevVal.districtId !== currentVal.districtId ||
      prevVal.selectedSchool !== currentVal.selectedSchool ||
      prevVal.start !== currentVal.start ||
      prevVal.end !== currentVal.end ||
      prevVal.benchmarkId !== currentVal.benchmarkId ||
      prevVal.filterSignature !== currentVal.filterSignature;

    return {
      isChange,
      currentVal,
    };
  }, [dateRange, benchmarkId, selectedSchool, districtId, filters]);

  const requestMultiSelectPayload = useCallback(() => {
    const userId = Number(storage.get("userId"));
    const regionId = Number(storage.get("regionId"));
    return getPerformanceInventoryPayLoad(
      format(dateRange.start, DATE_FORMATS.API),
      format(dateRange.end, DATE_FORMATS.API),
      regionId,
      userId,
      filters,
      selectedTimeframe,
      benchmarkId,
    );
  }, [benchmarkId, dateRange.end, dateRange.start, filters, selectedTimeframe]);

  const fetchSelectedMetric = useCallback(
    async (benchmarkId: number, intervalId?: number) => {
      const req = requestMultiSelectPayload();
      if (benchmarkId === FEATURE_NAMES.INVENTORY_BENCHMARK_ID) {
        await getPerformanceForInventory(req);
      } else if (
        benchmarkId === FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID
      ) {
        await getPerformanceForInvTurnoverRate(req);
      } else if (
        benchmarkId ===
        FEATURE_NAMES.PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID
      ) {
        await getPerformanceForInvPhysicalDispensary(req);
      } else {
        await getSchoolsPerformanceData(req.regionId, req.userId, intervalId);
      }
    },
    [
      getPerformanceForInvTurnoverRate,
      getPerformanceForInventory,
      getSchoolsPerformanceData,
      requestMultiSelectPayload,
      getPerformanceForInvPhysicalDispensary,
    ],
  );

  const fetchMetrics = useCallback(async (intervalId?: number) => {
    if (!districtId) return;
    try {
      setLoading(true);
      setError(null);

      if (benchmarkId !== 0) {
        await fetchSelectedMetric(benchmarkId, intervalId);
      }
    } catch (err) {
      if (err instanceof Error) {
        setError(err);
      } else {
        setError(new Error("An unknown error occurred"));
      }
    } finally {
      setLoading(false);
    }
  }, [districtId, benchmarkId, fetchSelectedMetric, selectedKPI, kpi, filters]);

  useEffect(() => {
    const { isChange, currentVal } = checkChanges();

    if (!isChange) return;

    prev.current = currentVal;
    setSelectedIntervalId(null);
    fetchMetrics();
  }, [
    districtId,
    selectedSchool,
    dateRange,
    benchmarkId,
    checkChanges,
    fetchMetrics,
  ]);

  const selectInterval = useCallback(
    (intervalId: number) => {
      if (intervalId === selectedIntervalId) return;
      setSelectedIntervalId(intervalId);
      fetchMetrics(intervalId);
    },
    [fetchMetrics, selectedIntervalId],
  );

  // Only update kpi and setBenchmarkId when selectedKPI changes
  useEffect(() => {
    const selectedKpiObj = kpis.find(
      (k) => String(k.preferenceId) === String(selectedKPI),
    );

    setKpi(selectedKpiObj || ({} as KPI));
    if (setBenchmarkId && selectedKpiObj)
      setBenchmarkId(selectedKpiObj.benchmarkId);
    onKpiChange?.(selectedKpiObj?.name ?? '');
  }, [selectedKPI, kpis, setBenchmarkId, onKpiChange]);

  // Status logic below decides the semantic state; preferences only pick the color.
  // Default-scheme colors keep the existing BAR_COLORS shades.
  const achievedColor =
    overrideColor(userColors.favorable, "favorable") ?? BAR_COLORS.BENCHMARK_ACHIEVED;
  const notAchievedColor =
    overrideColor(userColors.unfavorable, "unfavorable") ?? BAR_COLORS.BENCHMARK_NOT_ACHIEVED;
  const noStatusColor = overrideColor(userColors.neutral, "neutral") ?? BAR_COLORS.INVENTORY;

  const getStatusColor = (statusId: unknown): string => {
    const status = Number(statusId);
    if (status === BENCHMARKS_STATUS.ACHIEVED) return achievedColor;
    if (status === BENCHMARKS_STATUS.NOT_ACHIEVED) return notAchievedColor;
    return noStatusColor;
  };

  const getBarColor = ({ raw, benchmarkId }: any): string => {
    const id = parseInt(benchmarkId);
    switch (id) {
      case FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID:
      case FEATURE_NAMES.PNA_BENCHMARK_ID:
      case FEATURE_NAMES.PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID:
      case FEATURE_NAMES.ENP_BENCHMARK_ID:
      case FEATURE_NAMES.A_LA_CARTE_BENCHMARK_ID:
      case FEATURE_NAMES.REIMBURSABLES_BENCHMARK_ID:
      case FEATURE_NAMES.MPLH_BENCHMARK_ID:
        return getStatusColor(raw.benchmarkStatusId);

      // No benchmark: always the Neutral preference color
      case FEATURE_NAMES.INVENTORY_BENCHMARK_ID:
        return noStatusColor;

      default:
        return getStatusColor(raw.benchmarkStatusId);
    }
  };

  const isBenchmarkDisabled =
    kpi?.benchmarkId == FEATURE_NAMES.INVENTORY_BENCHMARK_ID
      ? true
      : kpi?.benchmarkId == FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID
        ? chartData[0]?.isBenchmarkDisabled
        : false;

  // ─── Copy handlers ────────────────────────────────────────────────────────

  const copyChartDataToClipboard = useCallback(async () => {
    const { headers, rows } = getColumnExtractor(kpi?.benchmarkId).extract(chartData, displayKpi);
    const text = [
      'Performance Trends',
      `KPI: ${getKpiDisplayLabel(kpi?.name) ?? ''}`,
      '',
      [headers, ...rows].map(r => r.join('\t')).join('\n'),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      toast.error('Failed to copy — please try again');
    }
  }, [chartData, kpi, displayKpi]);

  const copyChartImageToClipboard = useCallback(async () => {
    if (!chartRef.current) return;
    try {
      const success = await copyChartImageWithCanvas({
        el: chartRef.current,
        darkMode,
        fallback: copyChartDataToClipboard,
        title: `Performance Trend - ${getKpiDisplayLabel(kpi?.name) ?? ''}`,
        titleBelowChart: !isBenchmarkDisabled,
      });
      if (!success) throw new Error('copy failed');
    } catch {
      toast.error('Failed to copy — please try again');
    }
  }, [copyChartDataToClipboard, darkMode, isBenchmarkDisabled, kpi?.name]);

  return {
    isLoading,
    error,
    refetch: () => fetchMetrics(selectedIntervalId ?? undefined),
    selectedIntervalId,
    selectInterval,
    setSelectedKPI,
    selectedKPI,
    chartData,
    chartMeta,
    kpi: displayKpi,
    getBarColor,
    favorableColor: achievedColor,
    isBigLabel:
      kpi?.benchmarkId == FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID,
    isBenchmarkDisabled,
    chartRef,
    copyChartDataToClipboard,
    copyChartImageToClipboard,
  };
};
