import type {
  InventoryRateOverviewResponse, InventoryTurnoverRateItem, InventoryValuePayload,
  PhysicalInventoryDiscrepancyItem, PhysicalInventoryDiscrepancyResponse,
} from "../types";
import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED, type Scenario } from "./_common";

/** Inventory Value has no benchmark/status (it is a "noBenchmark" KPI). */
export const inventoryValue: Scenario<InventoryValuePayload> = (() => {
  const base: InventoryValuePayload = {
    inventoryValue: 412350.8,
    foodInventoryValue: 301200.4, foodInventoryPercentage: 73.05,
    nonFoodInventoryValue: 111150.4, nonFoodInventoryPercentage: 26.95,
    commodityInventoryValue: 98400.0, commodityInventoryPercentage: 23.86,
    nonCommodityInventoryValue: 313950.8, nonCommodityInventoryPercentage: 76.14,
    foodInventoryDetails: [{
      foodInventoryItems: [
        { itemStorageCategory: "Dry Storage", foodInventoryValue: 142300.2, foodInventoryPercentage: 47.24 },
        { itemStorageCategory: "Freezer", foodInventoryValue: 98200.1, foodInventoryPercentage: 32.6 },
        { itemStorageCategory: "Refrigerated", foodInventoryValue: 60700.1, foodInventoryPercentage: 20.15 },
      ],
      totalFoodInventoryValue: 301200.4, totalFoodInventoryPercentageValue: 100,
    }],
    nonFoodInventoryDetails: [{
      nonFoodInventoryItems: [
        { itemStorageCategory: "Paper Goods", nonFoodInventoryValue: 70120.2, nonFoodInventoryPercentage: 63.09 },
        { itemStorageCategory: "Cleaning Supplies", nonFoodInventoryValue: 41030.2, nonFoodInventoryPercentage: 36.91 },
      ],
      totalNonFoodInventoryValue: 111150.4, totalNonFoodInventoryPercentageValue: 100,
    }],
    messageText: "",
  };
  return { favorable: base, unfavorable: base, notConfigured: base, noData: undefined };
})();

const tItem = (id: number, d: string, c: string, r: number, days: number, v: number): InventoryTurnoverRateItem =>
  ({ itemId: id, itemDescription: d, itemCategoryDescription: c, inventoryTurnoverRate: r, daysOnShelf: days, inventoryValue: v });
const turnover = (benchmark: string, status: number, rate: number): InventoryRateOverviewResponse => ({
  inventoryTurnoverRateOverview: {
    beginningInventoryValue: 398000.5, endingInventoryValue: 412350.8, purchases: 1250400.25, usage: 1236050.0,
    benchmark, benchmarkStatusId: status, inventoryTurnoverRate: rate, timePeriodInDays: 170,
  },
  fastMovingItems: [tItem(1001, "Chicken Nuggets, Whole Grain", "Protein", 14.2, 12, 8200.4), tItem(1002, "Milk, 1% 8oz", "Dairy", 12.8, 14, 6100.1)],
  slowMovingItems: [tItem(1003, "Canned Peaches, #10", "Fruit", 1.2, 140, 3200.0), tItem(1004, "Brown Rice, 25lb", "Grain", 1.6, 105, 2100.75)],
  zeroTurnoverRateItems: [tItem(1005, "Seasonal Pumpkin Puree", "Vegetable", 0, 170, 410.2)],
});
export const inventoryTurnover: Scenario<InventoryRateOverviewResponse> = {
  favorable: turnover("10.00", ACHIEVED, 11.4),
  unfavorable: turnover("14.00", NOT_ACHIEVED, 11.4),
  notConfigured: turnover("0", NOT_CONFIGURED, 11.4),
  noData: undefined,
};

const dItem = (id: number, d: string, cat: string, qty: number, unit: string, net: number, neg: number, pos: number): PhysicalInventoryDiscrepancyItem =>
  ({ itemId: id, itemDescription: d, itemCategory: cat, totalDiscrepancyQty: qty, purchaseUnitDescription: unit, discrepancyAmount: net, negativeDiscrepancyAmount: neg, positiveDiscrepancyAmount: pos });
const disc = (benchmark: number, status: number): PhysicalInventoryDiscrepancyResponse => ({
  reconciledPhysicalInventories: 7, positiveDiscrepancy: 1820.4, negativeDiscrepancy: -2410.9, totalNetDiscrepancy: -590.5,
  totalNetDiscrepancyByBenchmark: -590.5, totalAbsoluteDiscrepancy: 4231.3, totalInventoryValue: 412350.8,
  discrepancyPercentageOfTotalInv: -0.14, absoluteDiscrepancyPercentageOfTotalInv: 1.03, benchmark, benchmarkStatusId: status,
  highPositiveDiscrepancyItemList: [dItem(2001, "Tortillas, 8in", "Grain", 12, "Case", 240.5, 0, 240.5)],
  highAbsoluteDiscrepancyItemList: [dItem(2002, "Cheese, Shredded", "Dairy", -20, "Case", -620.0, -620.0, 0), dItem(2001, "Tortillas, 8in", "Grain", 12, "Case", 240.5, 0, 240.5)],
  highNegativeDiscrepancyItemList: [dItem(2002, "Cheese, Shredded", "Dairy", -20, "Case", -620.0, -620.0, 0)],
});
export const physicalInventoryDiscrepancy: Scenario<PhysicalInventoryDiscrepancyResponse> = {
  favorable: disc(2, ACHIEVED), unfavorable: disc(0.1, NOT_ACHIEVED), notConfigured: disc(0, NOT_CONFIGURED), noData: undefined,
};
