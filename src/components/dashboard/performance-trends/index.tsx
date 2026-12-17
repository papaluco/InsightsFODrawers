import { useState, useEffect, useCallback } from "react";
import { differenceInCalendarDays } from "date-fns";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Legend,
  TooltipProps,
  LabelList,
} from "recharts";
import Header from "./components/header";
import { CustomTick, NoDataAvailable } from "./components/helperComponents";
import { ApiErrorMessage } from "../../common/ApiErrorMessage";
import { PerformanceTrendsProps } from "../../../types";
import { FEATURE_NAMES } from "../../../constants";
import { DefaultTooltip } from "./components/toolTips/DefaultTooltip";
import { usePerformanceTrends } from "../../../hooks/usePerformanceTrends";
import { useStore } from "../../../store/useStore";
import { InventoryTooltip } from "./components/toolTips/InventoryTooltip";
import InventoryTurnoverRate from "./components/toolTips/inventoryTurnoverRate";
import { formatLabelIfDashDate } from "../../../utility/utility";
import PhysicalInvDispensaryTooltip from "./components/toolTips/physicalInvDispensaryTooltip";
import CustomBarLabel from "./components/customLable";
import Mplh from "./components/toolTips/mplh";
import { PerformanceTrendPdfChart } from "./PerformanceTrendPdfChart";
import { PerformanceTrendsSkeleton } from "../skeletons/PerformanceTrendsSkeleton";
import { TrendRangeWarningModal } from "./components/TrendRangeWarningModal";

// Trend analysis needs more than one day; below the recommended range it still runs, with a warning.
const MIN_TREND_DAYS = 2;
const RECOMMENDED_TREND_DAYS = 7;
const TREND_DISABLED_MESSAGE = "Trend analysis requires more than one day of data.";

const PerformanceTrends = ({
  dateRange,
  kpis,
  selectedSchool,
  setBenchmarkId,
  onKpiChange,
  onAskSchoolie,
}: PerformanceTrendsProps) => {
  const { darkMode } = useStore();
  const [exportRenderVersion, setExportRenderVersion] = useState(0);
  const [isRangeWarningOpen, setIsRangeWarningOpen] = useState(false);
  const closeRangeWarning = useCallback(() => setIsRangeWarningOpen(false), []);

  // Inclusive day count of the selected range; KPI-independent so every KPI is validated the same way.
  const trendDays = differenceInCalendarDays(dateRange.end, dateRange.start) + 1;
  const trendDisabledReason = trendDays < MIN_TREND_DAYS ? TREND_DISABLED_MESSAGE : undefined;
  const isShortTrendRange = trendDays < RECOMMENDED_TREND_DAYS;
  const isPdfExport = typeof window !== 'undefined' && !!(window as unknown as Record<string, boolean>).__INSIGHTS_PDF_EXPORT__;


  const {
    chartData,
    isLoading,
    error,
    refetch,
    chartMeta,
    setSelectedKPI,
    selectedKPI,
    getBarColor,
    kpi,
    isBigLabel,
    isBenchmarkDisabled,
    chartRef,
    copyChartDataToClipboard,
    copyChartImageToClipboard,
    selectedIntervalId,
    selectInterval,
  } = usePerformanceTrends({
    selectedSchool,
    dateRange,
    kpis,
    setBenchmarkId,
    onKpiChange,
  });

  // Expose remount trigger for PDF export
  useEffect(() => {
    if (chartRef?.current) {
      (chartRef.current as any).forceExportRemount = () => {
        setExportRenderVersion(v => v + 1);
      };
    }
  }, [chartRef]);


  const hasData = chartData && chartData.length > 0;

  const renderTooltip = (props: TooltipProps<any, any>) => {
    if (!props.active || !props.payload?.length) return null;
    const formattedLabel = formatLabelIfDashDate(props.label || "");

    switch (kpi?.benchmarkId) {
      case FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID:
        return <InventoryTurnoverRate {...props} inventoryData={chartData} />;
      case FEATURE_NAMES.INVENTORY_BENCHMARK_ID:
        return (
          <InventoryTooltip
            {...props}
            label={formattedLabel}
            inventoryData={chartData}
            kpi={kpi}
          />
        );
      case FEATURE_NAMES.PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID:
        return (
          <PhysicalInvDispensaryTooltip
            {...props}
            label={formattedLabel}
            inventoryData={chartData}
            kpi={kpi}
          />
        );
      case FEATURE_NAMES.MPLH_BENCHMARK_ID:
        return <Mplh {...props} mplhData={chartData} />;
      default:
        return <DefaultTooltip {...props} kpi={kpi} />;
    }
  };

  const activeKpis = Array.isArray(kpis) ? kpis.filter((kpi) => kpi.isActive) : [];

  if (isLoading) {
    const height = (chartData?.length ?? 0) > 10 ? 480 : 320;
    return <PerformanceTrendsSkeleton height={height} />;
  }

  return (
    <div
      className={`${darkMode ? "bg-gray-800" : "bg-white"} rounded-lg shadow-sm p-6`}
    >
      <Header
        isDarkMode={darkMode}
        setSelectedKPI={setSelectedKPI}
        selectedKPI={selectedKPI}
        activeKpis={activeKpis}
        isLoading={isLoading}
        onCopyData={copyChartDataToClipboard}
        onCopyImage={copyChartImageToClipboard}
        isCopyDisabled={!hasData}
        onAskSchoolie={
          onAskSchoolie &&
          (() => (isShortTrendRange ? setIsRangeWarningOpen(true) : onAskSchoolie(kpi, chartData)))
        }
        askSchoolieDisabledReason={trendDisabledReason}
        intervals={chartMeta?.intervalList}
        selectedIntervalId={selectedIntervalId}
        onSelectInterval={selectInterval}
      />
      <TrendRangeWarningModal
        show={isRangeWarningOpen && !trendDisabledReason}
        onCancel={closeRangeWarning}
        onConfirm={() => {
          setIsRangeWarningOpen(false);
          onAskSchoolie?.(kpi, chartData);
        }}
      />
      <div
        ref={chartRef}
        className="relative"
        style={{
          height: (chartData?.length ?? 0) > 10 ? '480px' : '320px',
        }}
        data-chart-loading={isLoading ? "true" : "false"}
      >
        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/95 dark:bg-gray-900/95 z-10">
            <ApiErrorMessage
              onRetry={refetch}
              message="Failed to load performance trends."
            />
          </div>
        )}

        {!hasData && <NoDataAvailable />}

        {(chartData?.length ?? 0) > 0 && isPdfExport && (
          <PerformanceTrendPdfChart
            data={chartData}
            chartMeta={chartMeta}
            kpi={kpi}
            isBenchmarkDisabled={isBenchmarkDisabled}
            getBarColor={getBarColor}
            darkMode={darkMode}
          />
        )}

        {(chartData?.length ?? 0) > 0 && !isPdfExport && (
          <ResponsiveContainer key={`chart-${exportRenderVersion}`} width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{
                top: (chartData?.length ?? 0) > 10 ? 40 : 30,
                right: 30,
                left: 20,
                bottom: 20,
              }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal vertical />

              <XAxis
                textAnchor="middle"
                height={(chartData?.length ?? 0) > 10 ? 80 : 55}
                interval={0}
                tick={<CustomTick visibleTicksCount={chartData?.length} />}
                dataKey="name"
                label={{
                  value: chartMeta?.xAxisLabel,
                  fill: "#413ea0",
                  fontSize: 14,
                  position: "insideBottom",
                  offset: -18,
                }}
              />

              <YAxis
                label={{
                  value: chartMeta?.yAxisLabel,
                  fontSize: 14,
                  angle: -90,
                  fill: "#413ea0",
                  position: "insideLeft",
                  offset: -15,
                  style: isBigLabel ? { textAnchor: "middle" } : {},
                }}
                tickFormatter={(value: number) =>
                  typeof value === "number" ? value.toLocaleString() : value
                }
                tick={{ fontSize: 12 }}
              />
              <Tooltip
                content={renderTooltip}
                labelFormatter={(label) => formatLabelIfDashDate(label)}
              />

              {/* Benchmark & trend lines (rendered first so bar labels appear on top) */}
              {!isBenchmarkDisabled && (
                <>
                  <Line
                    name="Trend"
                    type="monotone"
                    dataKey="trendValue"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 6 }}
                  />
                  {/* Benchmark curve (dynamic) */}
                  <Line
                    name="Benchmark"
                    type="monotone"
                    dataKey="benchmark"
                    stroke="#6366f1"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 6 }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    align="right"
                    wrapperStyle={{ paddingTop: -10, fontSize: 14 }}
                    payload={[
                      {
                        value: "Benchmark",
                        type: "line",
                        id: "benchmark",
                        color: "#6366f1",
                      },
                    ]}
                  />
                </>
              )}

              {/* Bars for actual values */}
              <Bar dataKey="value" barSize={20} stackId="disc">
                {chartData?.map((entry, index) => {
                  const barColor = getBarColor({
                    ...entry,
                    benchmarkId: kpi?.benchmarkId,
                  });

                  return <Cell key={`cell-pos-${index}`} fill={barColor} />;
                })}

                <LabelList
                  dataKey="value"
                  content={(props) => (
                    <CustomBarLabel
                      {...props}
                      kpi={kpi}
                      darkMode={darkMode}
                      visibleTicksCount={chartData?.length}
                    />
                  )}
                />
              </Bar>
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default PerformanceTrends;
