/**
 * @paired InventoryTooltip.tsx
 * Columns must mirror exactly what InventoryTooltip renders.
 * When adding/removing a row from that tooltip, update this extractor too.
 */
import { NormalizedTrendPoint, KPI } from '../../../../../../types';
import { formatKPIValue } from '../../../../../../utility';
import type { ITrendColumnExtractor, TableShape } from '../../../columnExtractors/ITrendColumnExtractor';


export class InventoryValueColumnExtractor implements ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[], kpi?: KPI): TableShape {
    const fmt = (v: number | null | undefined) =>{
      const formattedValue = kpi ? formatKPIValue(v, kpi) : (v?.toLocaleString('en-US') ?? '');
      return formattedValue;
    }
    return {
      headers: [
        'Period',
        'Total Inventory',
        'Food Inventory',
        'Non-Food Inventory',
        'Commodity',
        'Non-Commodity',
      ],
      rows: data.map(p => [
        p.name,
        fmt(p.raw?.totalInventoryValue),
        fmt(p.raw?.foodInventoryValue),
        fmt(p.raw?.nonFoodInventoryValue),
        fmt(p.raw?.commodityInventoryValue),
        fmt(p.raw?.nonCommodityInventoryValue),
      ]),
    };
  }
}
