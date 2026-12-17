import type { NormalizedTrendPoint, PerformanceTrendDetails, PerformanceTrendInventoryDetails } from "../types";
import { ACHIEVED, NOT_ACHIEVED } from "./_common";

const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** Generic benchmark trend (e.g. Revenue). benchmarkId matches src/constants/kpiRegistry.ts. */
export const revenueTrend: PerformanceTrendDetails = {
  benchmarkId: 1, benchmarkName: "Revenue", yAxis: "Revenue ($)", xAxis: "Month",
  performanceTrendDetailList: months.map((m, i) => {
    const value = 85000 + i * 4200 - (i === 3 ? 9000 : 0);
    return { name: `${m} 2026`, value, additionalText: `${m} 2026`, benchmark: 90000, benchmarkStatusId: value >= 90000 ? ACHIEVED : NOT_ACHIEVED };
  }),
  intervalList: [{ intervalId: 1, intervalName: "Monthly" }, { intervalId: 2, intervalName: "Weekly" }],
};

export const inventoryTrend: PerformanceTrendInventoryDetails = {
  benchmarkId: 11, benchmarkName: "Inventory Value", yAxis: "Inventory Value ($)", xAxis: "Month",
  performanceTrendInventoryDetail: months.map((m, i) => ({
    toolTipText: `${m} 2026`, periodName: `${m} 2026`, periodId: i + 1, periodStartDate: `2026-${String(i + 7).padStart(2, "0")}-01`, periodEndDate: `2026-${String(i + 7).padStart(2, "0")}-28`,
    totalInventoryValue: 400000 + i * 3000, foodInventoryValue: 290000 + i * 2000, nonFoodInventoryValue: 110000 + i * 1000, commodityInventoryValue: 95000, nonCommodityInventoryValue: 305000 + i * 3000,
  })),
};

/** The normalised chart points the chart component renders (tooltip text, benchmark line, status colour). */
export const revenueChartPoints: NormalizedTrendPoint[] = revenueTrend.performanceTrendDetailList.map((d, i) => ({
  id: i + 1, name: d.name, value: d.value, benchmark: d.benchmark, benchmarkStatusId: d.benchmarkStatusId, toolTipText: d.additionalText,
}));
export const trendNoData: PerformanceTrendDetails = { ...revenueTrend, performanceTrendDetailList: [] };
