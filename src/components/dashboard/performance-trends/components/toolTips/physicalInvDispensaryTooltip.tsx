/**
 * @paired extractors/PhysicalDiscrepancyColumnExtractor.ts
 * If you add or remove rows here, update that extractor to match.
 */
import {
  currencyFormate,
  formatCurrencyWithParentheses,
  toPercent,
} from "../../../../../utility";
import TooltipRow from "./tooltipRow";

const PhysicalInvDispensaryTooltip = ({ inventoryData, payload }: any) => {
  const rawId = payload[0]?.payload?.id;

  const row = inventoryData?.find((item: any) => item.id === rawId);

  if (!row) return null;
  const { raw } = row;

  const overviewStats = [
    {
      label: "Reconciled Physical Inventories",
      value: `${raw?.reconciledPhysicalInventories ?? 0}`,
    },
    {
      label: "Positive Discrepancy",
      value: currencyFormate(raw?.positiveDiscrepancy ?? 0),
    },
    {
      label: "Negative Discrepancy",
      value: formatCurrencyWithParentheses(raw?.negativeDiscrepancy),
    },
    {
      label: "Total Net Discrepancy",
      value: formatCurrencyWithParentheses(raw?.totalNetDiscrepancy ?? 0),
      subValue: `(${toPercent(raw?.discrepancyPercentageOfTotalInv)} of Inv)`,
    },
    {
      label: "Total Absolute Discrepancy",
      value: formatCurrencyWithParentheses(raw?.totalAbsoluteDiscrepancy ?? 0),
      subValue: `(${toPercent(raw?.absoluteDiscrepancyPercentageOfTotalInv)} of Inv)`,
    },
    {
      label: "Total Inv. Value",
      value: formatCurrencyWithParentheses(raw?.totalInventoryValue ?? 0),
    },
    {
      label: "Benchmark",
      value: currencyFormate(raw?.totalNetDiscrepancyByBenchmark ?? 0),
      subValue: `(≤ ${toPercent(raw?.benchmarkForToolTip)} of Inv)`,
    },
  ];

  return (
    <div className="bg-white border rounded-lg p-3 text-sm shadow-md min-w-[340px]">
      <div className="font-semibold mb-2">
        {payload?.[0]?.payload?.toolTipText}
      </div>
      <div className="space-y-1">
        {overviewStats.map((item) => (
          <TooltipRow
            key={item.label}
            label={item.label}
            value={item.value}
            subValue={item.subValue}
          />
        ))}
      </div>
    </div>
  );
};

export default PhysicalInvDispensaryTooltip;
