/**
 * @paired extractors/InventoryValueColumnExtractor.ts
 * If you add or remove rows here, update that extractor to match.
 */
import { formatKPIValue } from '../../../../../utility';
import { TooltipRow } from './DefaultTooltip';

export const InventoryTooltip = ({ inventoryData, kpi, payload }: any) => {
  if (!payload?.length) return null;
  
  const rawId = payload[0]?.payload?.id; 

  const row = inventoryData?.find((item: any) => item.id === rawId);
  
  if (!row) return null;
  const { raw } = row;

  return (
    <div className="bg-white border rounded-lg p-3 text-sm shadow-md min-w-[280px]">
      <div className="font-semibold mb-2">
        {payload?.[0]?.payload?.toolTipText}
      </div>

      <div className="space-y-1">
        <TooltipRow
          label="Total Inventory:"
          value={formatKPIValue(raw.totalInventoryValue, kpi)}
        />
        <TooltipRow
          label="Food Inventory:"
          value={formatKPIValue(raw.foodInventoryValue, kpi)}
        />
        <TooltipRow
          label="Non-Food Inventory:"
          value={formatKPIValue(raw.nonFoodInventoryValue, kpi)}
        />
        <TooltipRow
          label="Commodity:"
          value={formatKPIValue(raw.commodityInventoryValue, kpi)}
        />
        <TooltipRow
          label="Non-Commodity:"
          value={formatKPIValue(raw.nonCommodityInventoryValue, kpi)}
        />
      </div>
    </div>
  );
};
