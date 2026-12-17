/**
 * @paired extractors/InventoryTurnoverColumnExtractor.ts
 * If you add or remove rows here, update that extractor to match.
 */
import { currencyFormate } from '../../../../../utility';
import TooltipRow from './tooltipRow';

export const InventoryTurnoverRate = ({
  payload,
  inventoryData,
}: {
  inventoryData: any[];
  payload?: any;
}) => {
  const rawId = payload[0]?.payload?.id;

  const row = inventoryData?.find((item: any) => item.id === rawId);
  if (!row) return null;
  const { raw } = row;
  const overviewStats = [
    {
      label: 'Beginning Inventory:',
      value: `${currencyFormate(raw.beginningInventoryValue ?? 0)}`,
    },
    {
      label: 'Purchases:',
      value: `${currencyFormate(raw.purchases ?? 0)}`,
    },
    {
      label: 'Ending Inventory:',
      value: `${currencyFormate(raw.endingInventoryValue ?? 0)}`,
    },
    {
      label: 'Usage:',
      value: `${currencyFormate(raw.usage ?? 0)}`,
    },
    {
      label: 'Turnover Rate:',
      value: `${raw.inventoryTurnoverRate ?? 0} (${raw.inventoryTurnoverRateDays ?? 0} days)`,
    },
    {
      label: 'Target Turnover Rate:',
      value: !Number.isFinite(Number(raw.benchmark))
        ? 'Varies by site'
        : `${raw.benchmark} (${raw.benchmarkDays ?? 0} days)`,
    },
  ];

  return (
    <div className="inline-block min-w-[220px] max-w-xs bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm shadow-lg">
      <div className="text-sm font-semibold text-gray-900 mb-3">
        {raw.toolTipText}
      </div>

      <div className="space-y-2">
        {overviewStats.map(item => (
          <TooltipRow key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
    </div>
  );
};

export default InventoryTurnoverRate;
