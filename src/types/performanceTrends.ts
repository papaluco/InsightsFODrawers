import { KPI } from "./kpi.type";

export interface PerformanceTrendsProps {
  kpis: KPI[];
  selectedSchool: number;
  dateRange: { start: Date; end: Date };
  setBenchmarkId: (id: number) => void;
  benchmarkId?: number;
  onKpiChange?: (kpiName: string) => void;
  shouldWaitForSchoolPerformance?: boolean;
  // Ask Schoolie on the trend currently shown: that KPI's id plus the chart points.
  onAskSchoolie?: (kpi: KPI | undefined, chartData: NormalizedTrendPoint[]) => void;
}

export interface NormalizedTrendPoint {
  id?: number | string;
  name: string;
  value: number;
  negativeValue?: number;
  benchmark?: number;
  benchmarkStatusId?: number;
  toolTipText?: string;
  raw?: any;
  isBenchmarkDisabled?:boolean;
}

export interface PerformanceTrendDetail {
  name: string;
  value: number;
  additionalText: string;
  benchmark: number;
  benchmarkStatusId?: number;
}

export interface KPIPerformancePayload {
  benchmarkId: number;
  benchmarkName: string;
  yAxis: string;
  xAxis: string;
}

export interface Trends {
  toolTipText: string;
  periodName: string;
  periodId: number;
  periodStartDate: string;
  periodEndDate: string;
}

export interface PerformanceTrendInventoryDetail extends Trends {
  totalInventoryValue: number;
  foodInventoryValue: number;
  nonFoodInventoryValue: number;
  commodityInventoryValue: number;
  nonCommodityInventoryValue: number;
}

export interface InvTurnoverRatePerformance extends Trends {
  beginningInventoryValue: number;
  purchases: number;
  endingInventoryValue: number;
  inventoryTurnoverRate: number | string;
  inventoryTurnoverRateDays: number | string;
  // numberOfDaysInventoryOnShelf: number;
  benchmarkTurnoverRate: string;
  usage: number;
  benchmark: string;
  benchmarkDays: string;
  benchmarkStatusId: number;
}

export interface PhysicalInvDispensary extends Trends {
  periodId: number;
  reconciledPhysicalInventories: number;
  positiveDiscrepancy: number;
  negativeDiscrepancy: number;
  totalNetDiscrepancy: number;
  totalNetDiscrepancyByBenchmark: number;
  totalAbsoluteDiscrepancy: number;
  totalInventoryValue: number;
  discrepancyPercentageOfTotalInv: number;
  absoluteDiscrepancyPercentageOfTotalInv: number;
  benchmark: number;
  benchmarkStatusId: number;
}

export interface TrendInterval {
  intervalId: number;
  intervalName: string;
}

export interface PerformanceTrendDetails extends KPIPerformancePayload {
  performanceTrendDetailList: PerformanceTrendDetail[];
  intervalList?: TrendInterval[];
}

export interface PerformanceTrendInventoryDetails extends KPIPerformancePayload {
  performanceTrendInventoryDetail: PerformanceTrendInventoryDetail[];
}

export interface PerformanceTrendInventoryTurnoverRate extends KPIPerformancePayload {
  benchmarkTurnoverRate: string;
  performanceTrendInventoryTurnoverRate: InvTurnoverRatePerformance[];
}

export interface PerformanceTrendsPhysicalDispensary extends KPIPerformancePayload {
  physicalInventoryDiscrepancyTrendList: PhysicalInvDispensary[];
}
export interface ChartMeta {
  xAxisLabel: string;
  yAxisLabel: string;
  intervalList?: TrendInterval[];
}

export interface PerformanceReqPayload {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  dateRangeId: number;
  benchmarkId: number;
}

export interface InventoryChartResult {
  data: NormalizedTrendPoint[];
  meta: ChartMeta;
}
