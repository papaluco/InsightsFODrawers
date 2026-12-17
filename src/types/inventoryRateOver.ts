export interface turnoverRateOverview {
  // totalDaysInPeriod: number;
  beginningInventoryValue: number;
  endingInventoryValue: number;
  purchases: number;
  usage: number;
  benchmark: string;
  benchmarkStatusId: number;
  inventoryTurnoverRate: number;
  timePeriodInDays?: number;
}

export interface InventoryTurnoverRateItem {
  itemId: number;
  itemDescription: string;
  itemCategoryDescription: string;
  inventoryTurnoverRate: number;
  daysOnShelf: number;
  inventoryValue: number;
}

export interface InventoryRateOverviewResponse {
  inventoryTurnoverRateOverview: turnoverRateOverview;
  fastMovingItems: InventoryTurnoverRateItem[];
  slowMovingItems: InventoryTurnoverRateItem[];
  zeroTurnoverRateItems: InventoryTurnoverRateItem[];
  sideId?: number;
}

export interface MultiSelectReq {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  dateRangeId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
}


export interface PhysicalInventoryDiscrepancyItem {
  itemId: number;
  itemDescription: string;
  itemCategory: string;

  totalDiscrepancyQty: number;

  purchaseUnitDescription: string;

  discrepancyAmount: number;
  negativeDiscrepancyAmount: number;
  positiveDiscrepancyAmount: number;
}

export interface DiscrepancyTableProps {
  title: string;
  subtitle: string;
  items: PhysicalInventoryDiscrepancyItem[];
  darkMode: boolean;
}

export interface StatCardProps {
  label: string;
  value: string;
  subValue?: string;
  darkMode: boolean;
  textColor?: string;
}

export interface PhysicalInventoryDiscrepancyResponse {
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

  highPositiveDiscrepancyItemList: PhysicalInventoryDiscrepancyItem[];
  highAbsoluteDiscrepancyItemList: PhysicalInventoryDiscrepancyItem[];
  highNegativeDiscrepancyItemList: PhysicalInventoryDiscrepancyItem[];
}

export interface TurnoverTableProps {
  title: string;
  items: InventoryTurnoverRateItem[];
  darkMode: boolean;
}
