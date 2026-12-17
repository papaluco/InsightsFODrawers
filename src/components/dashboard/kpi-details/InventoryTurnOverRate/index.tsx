import React from "react";
import {
  InventoryRateOverviewResponse,
  InventoryTurnoverRateItem,
} from "../../../../types";
import { useStore } from "../../../../store/useStore";
import { formatCurrencyWithParentheses } from "../../../../utility";

import AnalyticsTable, {
  Column,
} from "../../../common/analytics-table/AnalyticsTable";
import ReportSection from "../../../common/reports/ReportSection";
import MetricsGrid from "../../../common/reports/MetricsGrid";
import { getTextColor } from "../../../../utility/benchmarkStatusColor";
import { buildInventoryTurnoverSummary } from "../../../../utility/kpiSummaries";
import KpiSummaryText from "../shared/KpiSummaryText";

interface InventoryTurnoverRateDetailsProps {
  turnoverDetails: InventoryRateOverviewResponse | undefined;
}

const columns: Column[] = [
  { key: "itemDescription", label: "Item Description" },
  { key: "itemCategoryDescription", label: "Item Category" },
  {
    key: "inventoryTurnoverRate",
    label: "Turnover Rate",
    align: "right",
    render: (row: InventoryTurnoverRateItem) => Number(row.inventoryTurnoverRate ?? 0).toFixed(2),
  },
  {
    key: "daysOnShelf",
    label: "Days on Shelf",
    align: "right",
    render: (row: InventoryTurnoverRateItem) => Number(row.daysOnShelf ?? 0).toLocaleString("en-US"),
  },
  {
    key: "inventoryValue",
    label: "Inv. Value",
    align: "right",
    render: (row: InventoryTurnoverRateItem) =>
      `$${Number(row.inventoryValue ?? 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
  },
];

/** Each list is capped at the five most extreme items — surfaced in the section headings. */
const TOP_5_NOTE = "(Top 5)";

const InventoryTurnoverRateDetails = ({
  turnoverDetails,
}: InventoryTurnoverRateDetailsProps) => {
  const darkMode = useStore((state) => state.darkMode);
  const overview = turnoverDetails?.inventoryTurnoverRateOverview;

  // Single source for the cards and the summary sentence below them, so the sentence
  // repeats the card figures rather than formatting them a second way.
  const cardValues = {
    beginningInventory: `${formatCurrencyWithParentheses(overview?.beginningInventoryValue ?? 0)}`,
    purchases: `${formatCurrencyWithParentheses(overview?.purchases ?? 0)}`,
    endingInventory: `${formatCurrencyWithParentheses(overview?.endingInventoryValue ?? 0)}`,
    usage: `${formatCurrencyWithParentheses(overview?.usage ?? 0)}`,
    turnoverRate: `${overview?.inventoryTurnoverRate ?? 0}`,
    targetTurnoverRate: `${overview?.benchmark ?? 0}`,
  };

  const overviewStats = [
    { label: "Beginning Inventory",  value: cardValues.beginningInventory },
    { label: "Purchases",            value: cardValues.purchases },
    { label: "Ending Inventory",     value: cardValues.endingInventory },
    { label: "Usage",                value: cardValues.usage },
    {
      label: "Turnover Rate",
      value: cardValues.turnoverRate,
      textColor: getTextColor(overview?.benchmarkStatusId, darkMode, "primary"),
    },
    { label: "Target Turnover Rate", value: cardValues.targetTurnoverRate },
  ];

  const periodDays = overview?.timePeriodInDays ?? 0;

  // Wording is shared with InventoryTurnoverExportAdapter.
  const summaryParts = buildInventoryTurnoverSummary({
    ...cardValues,
    days: periodDays,
  });

  const zeroTurnoverHelperText = `(Turnover rate is 0, meaning this item was not used. Days on Shelf is shown as ≥ ${periodDays} day(s) of full reporting period)`;

  return (
    <div className="space-y-8">
      {/* Overview Section */}
      <ReportSection title="Turnover Overview" darkMode={darkMode}>
        <MetricsGrid metrics={overviewStats} darkMode={darkMode} columns={3} />
        <div className="mt-4">
          <KpiSummaryText
            parts={summaryParts}
            benchmarkStatusId={overview?.benchmarkStatusId}
            darkMode={darkMode}
          />
        </div>
      </ReportSection>

      {/* Fast Moving Items */}
      <AnalyticsTable
        title="Fast Moving Items"
        titleNote={TOP_5_NOTE}
        columns={columns}
        data={turnoverDetails?.fastMovingItems ?? []}
        darkMode={darkMode}
      />

      {/* Slow Moving Items */}
      <AnalyticsTable
        title="Slow Moving Items"
        titleNote={TOP_5_NOTE}
        columns={columns}
        data={turnoverDetails?.slowMovingItems ?? []}
        darkMode={darkMode}
      />

      {/* Zero Turnover Items */}
      <AnalyticsTable
        title="Items with Zero Turnover Rate"
        titleNote={TOP_5_NOTE}
        columns={columns}
        data={turnoverDetails?.zeroTurnoverRateItems ?? []}
        darkMode={darkMode}
        subtitle={zeroTurnoverHelperText}
      />
    </div>
  );
};

export default InventoryTurnoverRateDetails;
