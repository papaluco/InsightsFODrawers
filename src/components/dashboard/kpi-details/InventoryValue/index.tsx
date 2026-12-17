import React from "react";
import { InventoryValuePayload } from "../../../../types";
import { useStore } from "../../../../store/useStore";
import AnalyticsTable from "../../../common/analytics-table/AnalyticsTable";
import ReportSection from "../../../common/reports/ReportSection";
import MetricsGrid from "../../../common/reports/MetricsGrid";
import KpiSummaryText from "../shared/KpiSummaryText";
import { buildInventoryValueSummary } from "../../../../utility/kpiSummaries";
import { getTextColor } from "../../../../utility/benchmarkStatusColor";
import { BENCHMARKS_STATUS } from "../../../../constants";

interface InventoryValueDetailsProps {
  inventoryDetails: InventoryValuePayload;
}

const formatCurrency = (value?: number) =>
  value?.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) ?? "0.00";

const formatPercent = (value?: number) =>
  value?.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) ?? "0.00";

const inventoryColumns = (type: "food" | "nonFood") => [
  {
    key: "itemStorageCategory",
    label: "Storage Category",
    // The bold/tinted treatment comes from AnalyticsTable's isTotalRow, so the whole
    // row reads as an aggregate instead of just this cell.
    render: (row: any) => (row.isTotal ? "Total" : row.itemStorageCategory),
  },
  {
    key: "inventoryValue",
    label: "Inv. Value ($)",
    align: "right",
    render: (row: any) =>
      `$${formatCurrency(
        type === "food" ? row.foodInventoryValue : row.nonFoodInventoryValue,
      )}`,
  },
  {
    key: "inventoryPercent",
    label: "% of Inventory",
    align: "right",
    render: (row: any) =>
      `${formatPercent(
        type === "food"
          ? row.foodInventoryPercentage
          : row.nonFoodInventoryPercentage,
      )}%`,
  },
];

export const InventoryValueDetails: React.FC<InventoryValueDetailsProps> = ({
  inventoryDetails,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const foodInventory = inventoryDetails?.foodInventoryDetails?.[0];
  const nonFoodInventory = inventoryDetails?.nonFoodInventoryDetails?.[0];

  const overviewStats = [
    {
      label: "Inventory Total",
      value: `$${formatCurrency(inventoryDetails?.inventoryValue)}`,
      // No benchmark: the headline uses the Neutral preference colour, like the KPI card
      textColor: getTextColor(BENCHMARKS_STATUS.NOT_CONFIGURED, darkMode),
    },
    {
      label: "Food Inventory",
      value: `$${formatCurrency(inventoryDetails?.foodInventoryValue)}`,
      subValue: `(${formatPercent(
        inventoryDetails?.foodInventoryPercentage,
      )}%)`,
    },
    {
      label: "Non Food Inventory",
      value: `$${formatCurrency(inventoryDetails?.nonFoodInventoryValue)}`,
      subValue: `(${formatPercent(
        inventoryDetails?.nonFoodInventoryPercentage,
      )}%)`,
    },
    {
      label: "Commodity Inventory",
      value: `$${formatCurrency(inventoryDetails?.commodityInventoryValue)}`,
      subValue: `(${formatPercent(
        inventoryDetails?.commodityInventoryPercentage,
      )}%)`,
    },
    {
      label: "Non Commodity Inventory",
      value: `$${formatCurrency(inventoryDetails?.nonCommodityInventoryValue)}`,
      subValue: `(${formatPercent(
        inventoryDetails?.nonCommodityInventoryPercentage,
      )}%)`,
    },
    {
      label: "Target Value",
      value: "Not Applicable",
      subValue: "No benchmark for this KPI",
    },
  ];

  /* Add total rows */
  const foodItems = foodInventory?.foodInventoryItems ?? [];

  const foodData =
    foodItems.length > 0
      ? [
          ...foodItems,
          {
            itemStorageCategory: "Total",
            foodInventoryValue: foodInventory?.totalFoodInventoryValue,
            foodInventoryPercentage:
              foodInventory?.totalFoodInventoryPercentageValue,
            isTotal: true,
          },
        ]
      : [];

  const nonFoodItems = nonFoodInventory?.nonFoodInventoryItems ?? [];

  const nonFoodData =
    nonFoodItems.length > 0
      ? [
          ...nonFoodItems,
          {
            itemStorageCategory: "Total",
            nonFoodInventoryValue: nonFoodInventory?.totalNonFoodInventoryValue,
            nonFoodInventoryPercentage:
              nonFoodInventory?.totalNonFoodInventoryPercentageValue,
            isTotal: true,
          },
        ]
      : [];

  // Wording is shared with InventoryValueExportAdapter; the figures render semibold.
  const summaryParts = buildInventoryValueSummary({
    inventoryValue: inventoryDetails?.inventoryValue,
    foodInventoryPercentage: inventoryDetails?.foodInventoryPercentage,
    commodityInventoryValue: inventoryDetails?.commodityInventoryValue,
    nonCommodityInventoryValue: inventoryDetails?.nonCommodityInventoryValue,
    nonFoodInventoryPercentage: inventoryDetails?.nonFoodInventoryPercentage,
    formatCurrency: (v) => `$${formatCurrency(v)}`,
    formatPercent: (v) => `${formatPercent(v)}%`,
  });

  return (
    <div className="space-y-6">
      {/* Overview Section */}
      <ReportSection title="Inv. Value Overview" darkMode={darkMode}>
        <MetricsGrid metrics={overviewStats} darkMode={darkMode} />
        <div className="mt-4">
          <KpiSummaryText parts={summaryParts} darkMode={darkMode} />
        </div>
      </ReportSection>

      {/* Food Inventory Table */}
      <AnalyticsTable
        title="Food Inventory"
        columns={inventoryColumns("food")}
        data={foodData}
        darkMode={darkMode}
        isTotalRow={(row) => Boolean(row.isTotal)}
      />

      {/* Non Food Inventory Table */}
      <AnalyticsTable
        title="Non-Food Inventory"
        columns={inventoryColumns("nonFood")}
        data={nonFoodData}
        darkMode={darkMode}
        isTotalRow={(row) => Boolean(row.isTotal)}
      />
    </div>
  );
};
