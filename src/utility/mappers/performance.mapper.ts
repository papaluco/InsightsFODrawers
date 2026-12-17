import {
  ExceptionDetails,
  InventoryChartResult,
  NormalizedTrendPoint,
  PerformanceTrendDetails,
} from "../../types";
import { emptyChart ,getArray} from "./inventory.mapper";


export function mapPerformanceToChart(
  response: PerformanceTrendDetails | ExceptionDetails | undefined | null,
): InventoryChartResult {
  if (
    !response ||
    "exceptionDetails" in response ||
    !("performanceTrendDetailList" in response)
  ) {
    return emptyChart();
  }

  const list = getArray(
    response.performanceTrendDetailList,
  );


  const data: NormalizedTrendPoint[] = list.map((item, index) => ({
    id: index,
    name: item.name,
    value: item.value,
    benchmark: item.benchmark,
    benchmarkStatusId: item.benchmarkStatusId,
    raw: item,
  }));

  return {
    data,
    meta: {
      xAxisLabel: (response as PerformanceTrendDetails).xAxis ?? "",
      yAxisLabel: (response as PerformanceTrendDetails).yAxis ?? "",
      intervalList: getArray(response.intervalList),
    },
  };
}
