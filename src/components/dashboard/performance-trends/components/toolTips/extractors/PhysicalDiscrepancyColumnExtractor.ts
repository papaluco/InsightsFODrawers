/**
 * @paired physicalInvDispensaryTooltip.tsx
 * Columns must mirror exactly what PhysicalInvDispensaryTooltip renders.
 * When adding/removing a row from that tooltip, update this extractor too.
 */
import { NormalizedTrendPoint } from "../../../../../../types";
import {
  formatCurrencyWithParentheses,
  toPercent,
} from "../../../../../../utility";
import type {
  ITrendColumnExtractor,
  TableShape,
} from "../../../columnExtractors/ITrendColumnExtractor";

export class PhysicalDiscrepancyColumnExtractor implements ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[]): TableShape {
    return {
      headers: [
        "Period",
        "Reconciled Physical Inventories",
        "Positive Discrepancy",
        "Negative Discrepancy",
        "Total Net Discrepancy",
        "Net Discrepancy % of Inv",
        "Total Absolute Discrepancy",
        "Absolute % of Inv",
        "Total Inv. Value",
      ],
      rows: data.map((p) => [
        p.name,
        p.raw?.reconciledPhysicalInventories ?? "0",
        formatCurrencyWithParentheses(p.raw?.positiveDiscrepancy ?? 0),
        formatCurrencyWithParentheses(p.raw?.negativeDiscrepancy ?? 0),
        formatCurrencyWithParentheses(p.raw?.totalNetDiscrepancy ?? 0),
        `(${toPercent(p.raw?.discrepancyPercentageOfTotalInv)} of Inv)`,
        formatCurrencyWithParentheses(p.raw?.totalAbsoluteDiscrepancy ?? 0),
        `(${toPercent(p.raw?.absoluteDiscrepancyPercentageOfTotalInv)} of Inv)`,
        formatCurrencyWithParentheses(p.raw?.totalInventoryValue ?? 0),
      ]),
    };
  }
}
