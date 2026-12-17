import {
  ExceptionDetails,
  InventoryChartResult,
  NormalizedTrendPoint,
  PerformanceTrendInventoryDetails,
  PerformanceTrendInventoryTurnoverRate,
  PerformanceTrendsPhysicalDispensary,
} from "../../types";
import { formatLabelIfDashDate } from "../utility";

export const CHART_DEFAULT_VALUE = {
  data: [],
  meta: { xAxisLabel: "", yAxisLabel: "" },
};

export function getArray<T>(value: T[] | undefined | null): T[] {
  return Array.isArray(value) ? value : [];
}

export function emptyChart(): InventoryChartResult {
  return { ...CHART_DEFAULT_VALUE };
}

export function mapInventoryPerformanceToChart(
  response:
    | PerformanceTrendInventoryDetails
    | ExceptionDetails
    | undefined
    | null,
): InventoryChartResult {
  if (
    !response ||
    "exceptionDetails" in response ||
    !("performanceTrendInventoryDetail" in response)
  ) {
    return emptyChart();
  }

  const inventoryDetailList = getArray(
    response.performanceTrendInventoryDetail,
  );

  const data: NormalizedTrendPoint[] = inventoryDetailList.map((item) => ({
    name: item.periodName,
    id: item.periodId,
    toolTipText: item.toolTipText.replace(
      /^[A-Za-z]{3}-\d{2}-\d{4}/,
      formatLabelIfDashDate,
    ),
    value: item.totalInventoryValue,
    raw: item,
  }));

  return {
    data,
    meta: {
      xAxisLabel: (response as PerformanceTrendInventoryDetails).xAxis ?? "",
      yAxisLabel: (response as PerformanceTrendInventoryDetails).yAxis ?? "",
    },
  };
}

export function mapInventoryTurnOverRateToChart(
  response:
    | PerformanceTrendInventoryTurnoverRate
    | ExceptionDetails
    | undefined
    | null,
): InventoryChartResult {
  if (
    !response ||
    "exceptionDetails" in response ||
    !("performanceTrendInventoryTurnoverRate" in response)
  ) {
    return emptyChart();
  }

  const inventoryDetailList = getArray(
    response.performanceTrendInventoryTurnoverRate,
  );

  const data: NormalizedTrendPoint[] = inventoryDetailList.map((item) => {
    return {
      name: item.periodName,
      id: item.periodId,
      toolTipText: item.toolTipText,
      value: item.inventoryTurnoverRate,
      benchmark: parseFloat(item.benchmark),
      isBenchmarkDisabled:!Number.isFinite(Number(item.benchmark)),
      raw: { ...item },
    };
  });

  return {
    data,
    meta: {
      xAxisLabel:
        (response as PerformanceTrendInventoryTurnoverRate).xAxis ?? "",
      yAxisLabel:
        (response as PerformanceTrendInventoryTurnoverRate).yAxis ?? "",
    },
  };
}

export function mapPhysicalInvDispensaryToChart(
  response:
    | PerformanceTrendsPhysicalDispensary
    | ExceptionDetails
    | undefined
    | null,
): InventoryChartResult {
  if (
    !response ||
    "exceptionDetails" in response ||
    !("physicalInventoryDiscrepancyTrendList" in response)
  ) {
    return emptyChart();
  }
  const list = getArray(response.physicalInventoryDiscrepancyTrendList);
  const data: NormalizedTrendPoint[] = list.map((item) => {
    return {
      name: item.periodName,
      id: item.periodId,
      toolTipText: item.toolTipText,
      value: item.totalNetDiscrepancy,
      benchmark: item.totalNetDiscrepancyByBenchmark,
      raw: {
        ...item,
        benchmark: item.totalNetDiscrepancyByBenchmark,
        benchmarkForToolTip: item.benchmark ?? 0,
      },
    };
  });

  return {
    data,
    meta: {
      xAxisLabel: (response as PerformanceTrendsPhysicalDispensary).xAxis ?? "",
      yAxisLabel: (response as PerformanceTrendsPhysicalDispensary).yAxis ?? "",
    },
  };
}
