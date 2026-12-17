/**
 * @paired inventoryTurnoverRate.tsx
 * Columns must mirror exactly what InventoryTurnoverRate tooltip renders.
 * When adding/removing a row from that tooltip, update this extractor too.
 */
import { NormalizedTrendPoint  } from "../../../../../../types";
import { currencyFormate } from "../../../../../../utility";
import type {
  ITrendColumnExtractor,
  TableShape,
} from "../../../columnExtractors/ITrendColumnExtractor";

export class InventoryTurnoverColumnExtractor implements ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[]): TableShape {
    return {
      headers: [
        "Period",
        "Beginning Inventory",
        "Purchases",
        "Ending Inventory",
        "Usage",
        "Turnover Rate",
        "Target Turnover Rate:",
      ],
      rows: data.map((p) => [
        p.name,
        `${currencyFormate(p.raw?.beginningInventoryValue ?? 0)}`,
        `${currencyFormate(p.raw?.purchases ?? 0)}`,
        `${currencyFormate(p.raw?.endingInventoryValue ?? 0)}`,
        `${currencyFormate(p.raw?.usage ?? 0)}`,
        `${p.raw?.inventoryTurnoverRate ?? 0} (${p.raw?.inventoryTurnoverRateDays ?? 0} days)`,
        !Number.isFinite(Number(p.raw?.benchmark))
          ? "Varies by site"
          : `${p.raw?.benchmark} (${p.raw?.benchmarkDays ?? 0} days)`,
      ]),
    };
  }
}
