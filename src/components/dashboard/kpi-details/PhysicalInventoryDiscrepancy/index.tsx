import React from "react";
import { useStore } from "../../../../store/useStore";
import { PhysicalInventoryDiscrepancyResponse } from "../../../../types";
import AnalyticsTable from "../../../common/analytics-table/AnalyticsTable";
import MetricsGrid from "../../../common/reports/MetricsGrid";
import ReportSection from "../../../common/reports/ReportSection";
import { getTextColor } from "../../../../utility/benchmarkStatusColor";
import { buildPhysicalInventoryDiscrepancySummary } from "../../../../utility/kpiSummaries";
import KpiSummaryText from "../shared/KpiSummaryText";

interface PhysicalInventoryDiscrepancyDetailsProps {
  details: PhysicalInventoryDiscrepancyResponse | undefined;
}

const toPercent = (value: number | undefined): string => {
  const safeValue = value ?? 0;
  return `${safeValue}%`;
};

const formatCurrencyWithParentheses = (value: number | undefined): string => {
  const safeValue = value ?? 0;
  const absValue = Math.abs(safeValue);
  const formatted = absValue.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safeValue < 0 ? `($${formatted})` : `$${formatted}`;
};

const columns = [
  { key: "itemDescription", label: "Item Description" },
  { key: "itemCategory", label: "Item Category" },
  {
    key: "qty",
    label: "Discrepancy Quantity",
    align: "right",
    render: (row: any) =>
      `${row.totalDiscrepancyQty} ${row.purchaseUnitDescription}`,
  },
  {
    key: "amount",
    label: "Discrepancy Amount",
    align: "right",
    render: (row: any) =>
      `${formatCurrencyWithParentheses(row.discrepancyAmount)}`,
  },
];

/** Only the five largest items are returned per list — surfaced in each section heading. */
const TOP_5_NOTE = "(Top 5)";

const PhysicalInventoryDiscrepancyDetails = ({
  details,
}: PhysicalInventoryDiscrepancyDetailsProps) => {
  const darkMode = useStore((state) => state.darkMode);
  const statusColor = getTextColor(details?.benchmarkStatusId, darkMode);

  const overviewStats = [
    {
      label: "Reconciled Physical Inventories",
      value: `${details?.reconciledPhysicalInventories ?? 0}`,
    },
    {
      label: "Positive Discrepancy",
      value: formatCurrencyWithParentheses(details?.positiveDiscrepancy ?? 0),
    },
    {
      label: "Negative Discrepancy",
      value: formatCurrencyWithParentheses(details?.negativeDiscrepancy),
    },
    {
      label: "Total Net Discrepancy",
      value: formatCurrencyWithParentheses(details?.totalNetDiscrepancy ?? 0),
      subValue: (
        <>
          (<span className={statusColor}>{toPercent(details?.discrepancyPercentageOfTotalInv)}</span> of Inv)
        </>
      ),
      textColor: statusColor,
    },
    {
      label: "Total Absolute Discrepancy",
      value: formatCurrencyWithParentheses(
        details?.totalAbsoluteDiscrepancy ?? 0,
      ),
      subValue: `(${toPercent(details?.absoluteDiscrepancyPercentageOfTotalInv)} of Inv)`,
    },
    {
      label: "Total Inventory value",
      value: formatCurrencyWithParentheses(details?.totalInventoryValue ?? 0),
    },
  ];

  const reconciledCount = details?.reconciledPhysicalInventories ?? 0;
  const netPercentage = details?.discrepancyPercentageOfTotalInv ?? 0;
  const benchmark = details?.benchmark ?? 0;
  const hasBenchmark = benchmark > 0;
  const neutralColor = darkMode ? "text-gray-100" : "text-gray-900";

  // Wording is shared with PhysicalInventoryExportAdapter; every figure below is one of
  // the six overview cards, so no extra call is made for the sentence.
  const summaryParts = buildPhysicalInventoryDiscrepancySummary({
    reconciledPhysicalInventories: details?.reconciledPhysicalInventories,
    positiveDiscrepancy: details?.positiveDiscrepancy,
    negativeDiscrepancy: details?.negativeDiscrepancy,
    totalNetDiscrepancy: details?.totalNetDiscrepancy,
    netDiscrepancyPercentage: details?.discrepancyPercentageOfTotalInv,
    totalAbsoluteDiscrepancy: details?.totalAbsoluteDiscrepancy,
    absoluteDiscrepancyPercentage: details?.absoluteDiscrepancyPercentageOfTotalInv,
    totalInventoryValue: details?.totalInventoryValue,
    formatCurrency: formatCurrencyWithParentheses,
    formatPercent: toPercent,
  });

  const overviewDescription = (
    <>
      Across{" "}
      <span className={`font-semibold ${neutralColor}`}>{reconciledCount}</span>
      {` reconciled physical ${reconciledCount === 1 ? "inventory" : "inventories"}, the net discrepancy was `}
      <span className={`font-semibold ${statusColor}`}>
        {formatCurrencyWithParentheses(details?.totalNetDiscrepancy ?? 0)}
      </span>
      {" — "}
      <span className={`font-semibold ${statusColor}`}>
        {toPercent(netPercentage)}
      </span>
      {" of the "}
      <span className={`font-semibold ${neutralColor}`}>
        {formatCurrencyWithParentheses(details?.totalInventoryValue ?? 0)}
      </span>
      {" total inventory value"}
      {hasBenchmark && (
        <>
          {", against a benchmark of "}
          <span className={`font-semibold ${neutralColor}`}>
            {toPercent(benchmark)}
          </span>
        </>
      )}
      {". Counting overages and shortages together, the total absolute discrepancy was "}
      <span className={`font-semibold ${neutralColor}`}>
        {formatCurrencyWithParentheses(details?.totalAbsoluteDiscrepancy ?? 0)}
      </span>
      {" ("}
      {toPercent(details?.absoluteDiscrepancyPercentageOfTotalInv)}
      {" of inventory)."}
    </>
  );

  return (
    <div className="space-y-8">
      {/* Overview Section */}
      <ReportSection title="Inv. Discr. Overview" darkMode={darkMode}>
        <MetricsGrid
          metrics={overviewStats}
          darkMode={darkMode}
          columns={3}
          // description={overviewDescription}
        />
        <div className="mt-4">
          <KpiSummaryText
            parts={summaryParts}
            benchmarkStatusId={details?.benchmarkStatusId}
            darkMode={darkMode}
          />
        </div>
      </ReportSection>

      <AnalyticsTable
        title="Items with High Negative Discrepancy"
        titleNote={TOP_5_NOTE}
        subtitle="(Physical count is less than expected - potential waste, loss, or unrecorded usage)"
        columns={columns}
        data={details?.highNegativeDiscrepancyItemList ?? []}
        darkMode={darkMode}
      />

      <AnalyticsTable
        title="Items with High Positive Discrepancy"
        titleNote={TOP_5_NOTE}
        subtitle="(Physical count is more than expected - possible data entry or receiving issues)"
        columns={columns}
        data={details?.highPositiveDiscrepancyItemList ?? []}
        darkMode={darkMode}
      />

      <AnalyticsTable
        title="Items with High Absolute Discrepancy"
        titleNote={TOP_5_NOTE}
        subtitle="(Total discrepancy, regardless of positive or negative)"
        columns={columns}
        data={details?.highAbsoluteDiscrepancyItemList ?? []}
        darkMode={darkMode}
      />
    </div>
  );
};

export default PhysicalInventoryDiscrepancyDetails;
