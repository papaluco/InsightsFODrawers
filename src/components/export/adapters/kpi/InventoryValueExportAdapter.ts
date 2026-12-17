import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { InventoryValuePayload, FoodInventoryItem, NonFoodInventoryItem } from '../../../../types';
import { fmtUSD, toPdfTextParts } from '../formatters';
import { buildInventoryValueSummary } from '../../../../utility/kpiSummaries';

export class InventoryValueExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as InventoryValuePayload;
    const pct = (v?: number) =>
      `${(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

    const foodItems: FoodInventoryItem[] = d.foodInventoryDetails?.[0]?.foodInventoryItems ?? [];
    const nonFoodItems: NonFoodInventoryItem[] = d.nonFoodInventoryDetails?.[0]?.nonFoodInventoryItems ?? [];
    const foodTotal = d.foodInventoryDetails?.[0];
    const nonFoodTotal = d.nonFoodInventoryDetails?.[0];

    return {
      kpiName: 'Inv. Value',
      kpiValue: fmtUSD(d.inventoryValue),
      benchmark: ctx.benchmark,
      status: 'neutral',
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        {
          type: 'grid' as const,
          title: 'Inv. Value Overview',
          columns: 3,
          // Same wording as the drawer's overview sentence.
          subtitleParts: toPdfTextParts(
            buildInventoryValueSummary({
              inventoryValue: d.inventoryValue,
              foodInventoryPercentage: d.foodInventoryPercentage,
              commodityInventoryValue: d.commodityInventoryValue,
              nonCommodityInventoryValue: d.nonCommodityInventoryValue,
              nonFoodInventoryPercentage: d.nonFoodInventoryPercentage,
              formatCurrency: fmtUSD,
              formatPercent: pct,
            }),
            'neutral',
          ),
          items: [
            // Headline figure in the Neutral preference colour, like the dashboard card's border
            { label: 'Inventory Total',         value: fmtUSD(d.inventoryValue), status: 'noBenchmark' },
            { label: 'Food Inventory',          value: fmtUSD(d.foodInventoryValue),         subValue: `(${pct(d.foodInventoryPercentage)})` },
            { label: 'Non Food Inventory',       value: fmtUSD(d.nonFoodInventoryValue),      subValue: `(${pct(d.nonFoodInventoryPercentage)})` },
            { label: 'Commodity Inventory',     value: fmtUSD(d.commodityInventoryValue),    subValue: `(${pct(d.commodityInventoryPercentage)})` },
            { label: 'Non Commodity Inventory',  value: fmtUSD(d.nonCommodityInventoryValue), subValue: `(${pct(d.nonCommodityInventoryPercentage)})` },
            // Sixth card mirrors the drawer — Inv. Value has no benchmark to compare against
            { label: 'Target Value',             value: 'Not Applicable',                     subValue: 'No benchmark for this KPI' },
          ],
        },
        {
          type: 'table' as const,
          title: 'Food Inventory',
          headers: ['Storage Category', 'Inv. Value ($)', '% of Inventory'],
          unbanded: true,
          highlightRows: foodItems.length > 0 ? [foodItems.length] : [],
          rows: foodItems.length > 0 ? [
            ...foodItems.map(i => [i.itemStorageCategory, fmtUSD(i.foodInventoryValue), pct(i.foodInventoryPercentage)]),
            ['Total', fmtUSD(foodTotal?.totalFoodInventoryValue), pct(foodTotal?.totalFoodInventoryPercentageValue)],
          ] : [],
        },
        {
          type: 'table' as const,
          title: 'Non-Food Inventory',
          headers: ['Storage Category', 'Inv. Value ($)', '% of Inventory'],
          unbanded: true,
          highlightRows: nonFoodItems.length > 0 ? [nonFoodItems.length] : [],
          rows: nonFoodItems.length > 0 ? [
            ...nonFoodItems.map(i => [i.itemStorageCategory, fmtUSD(i.nonFoodInventoryValue), pct(i.nonFoodInventoryPercentage)]),
            ['Total', fmtUSD(nonFoodTotal?.totalNonFoodInventoryValue), pct(nonFoodTotal?.totalNonFoodInventoryPercentageValue)],
          ] : [],
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as InventoryValuePayload;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    const pct = (v?: number) => `${(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
    const foodItems: FoodInventoryItem[] = d.foodInventoryDetails?.[0]?.foodInventoryItems ?? [];
    const nonFoodItems: NonFoodInventoryItem[] = d.nonFoodInventoryDetails?.[0]?.nonFoodInventoryItems ?? [];
    const foodTotal = d.foodInventoryDetails?.[0];
    const nonFoodTotal = d.nonFoodInventoryDetails?.[0];

    return [
      {
        label: 'Food Inventory (.csv)',
        fileName: `InventoryValue_Food_${base}.csv`,
        headers: ['Storage Category', 'Inv. Value ($)', '% of Inventory'],
        rows: foodItems.length > 0 ? [
          ...foodItems.map(i => [i.itemStorageCategory, fmtUSD(i.foodInventoryValue), pct(i.foodInventoryPercentage)]),
          ['Total', fmtUSD(foodTotal?.totalFoodInventoryValue), pct(foodTotal?.totalFoodInventoryPercentageValue)],
        ] : [],
      },
      {
        label: 'Non-Food Inventory (.csv)',
        fileName: `InventoryValue_NonFood_${base}.csv`,
        headers: ['Storage Category', 'Inv. Value ($)', '% of Inventory'],
        rows: nonFoodItems.length > 0 ? [
          ...nonFoodItems.map(i => [i.itemStorageCategory, fmtUSD(i.nonFoodInventoryValue), pct(i.nonFoodInventoryPercentage)]),
          ['Total', fmtUSD(nonFoodTotal?.totalNonFoodInventoryValue), pct(nonFoodTotal?.totalNonFoodInventoryPercentageValue)],
        ] : [],
      },
    ];
  }
}
