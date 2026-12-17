import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { InventoryRateOverviewResponse, InventoryTurnoverRateItem } from '../../../../types';
import { fmtUSD, fmtUSDAccounting, toPdfTextParts } from '../formatters';
import { buildInventoryTurnoverSummary } from '../../../../utility/kpiSummaries';

const itemCsvRows = (items: InventoryTurnoverRateItem[]) =>
  items.map(i => [
    i.itemDescription,
    i.itemCategoryDescription,
    Number(i.inventoryTurnoverRate ?? 0).toFixed(2),
    Number(i.daysOnShelf ?? 0).toLocaleString('en-US'),
    fmtUSD(i.inventoryValue),
  ]);

const ITEM_HEADERS = ['Item Description', 'Item Category', 'Turnover Rate', 'Days on Shelf', 'Inv. Value'];

/** Each list is capped at the five most extreme items — surfaced next to the heading. */
const TOP_5_NOTE = '(Top 5)';

export class InventoryTurnoverExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as InventoryRateOverviewResponse;
    const ov = d.inventoryTurnoverRateOverview;

    // Mirrors the drawer: raw rate, no period suffix, and accounting-style currency.
    const rateLabel = `${ov?.inventoryTurnoverRate ?? 0}`;
    const benchmarkLabel = `${ov?.benchmark ?? 0}`;
    const periodDays = ov?.timePeriodInDays ?? 0;
    const zeroTurnoverHelperText = `(Turnover rate is 0, meaning this item was not used. Days on Shelf is shown as ≥ ${periodDays} day(s) of full reporting period)`;

    const status: ExportStatus =
      ov?.benchmarkStatusId === 2 ? 'bad' : ov?.benchmarkStatusId === 1 ? 'good' : 'neutral';

    // Card figures, formatted once and reused by the summary sentence below the grid.
    const cardValues = {
      beginningInventory: fmtUSDAccounting(ov?.beginningInventoryValue),
      purchases: fmtUSDAccounting(ov?.purchases),
      endingInventory: fmtUSDAccounting(ov?.endingInventoryValue),
      usage: fmtUSDAccounting(ov?.usage),
    };

    // Same cell formatting as the AnalyticsTable columns in the drawer.
    const itemRows = (items: InventoryTurnoverRateItem[]) =>
      items.map(i => [
        i.itemDescription,
        i.itemCategoryDescription,
        Number(i.inventoryTurnoverRate ?? 0).toFixed(2),
        Number(i.daysOnShelf ?? 0).toLocaleString('en-US'),
        fmtUSD(i.inventoryValue),
      ]);

    return {
      kpiName: 'Turnover',
      kpiValue: rateLabel,
      benchmark: benchmarkLabel,
      status,
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        {
          type: 'grid' as const,
          title: 'Turnover Overview',
          columns: 3,
          // Same wording as the drawer's Turnover Overview.
          subtitleParts: toPdfTextParts(
            buildInventoryTurnoverSummary({
              turnoverRate: rateLabel,
              targetTurnoverRate: benchmarkLabel,
              days: periodDays,
              beginningInventory: cardValues.beginningInventory,
              purchases: cardValues.purchases,
              usage: cardValues.usage,
              endingInventory: cardValues.endingInventory,
            }),
            status,
          ),
          items: [
            { label: 'Beginning Inventory',  value: cardValues.beginningInventory },
            { label: 'Purchases',            value: cardValues.purchases },
            { label: 'Ending Inventory',     value: cardValues.endingInventory },
            { label: 'Usage',                value: cardValues.usage },
            { label: 'Turnover Rate',        value: rateLabel, status: ov?.benchmarkStatusId === 2 ? 'bad' : ov?.benchmarkStatusId === 1 ? 'good' : undefined },
            { label: 'Target Turnover Rate', value: benchmarkLabel },
          ],
        },
        {
          type: 'table' as const,
          title: 'Fast Moving Items',
          titleNote: TOP_5_NOTE,
          headers: ITEM_HEADERS,
          unbanded: true,
          rows: itemRows(d.fastMovingItems ?? []),
        },
        {
          type: 'table' as const,
          title: 'Slow Moving Items',
          titleNote: TOP_5_NOTE,
          headers: ITEM_HEADERS,
          unbanded: true,
          rows: itemRows(d.slowMovingItems ?? []),
        },
        {
          type: 'table' as const,
          title: 'Items with Zero Turnover Rate',
          titleNote: TOP_5_NOTE,
          subtitle: zeroTurnoverHelperText,
          headers: ITEM_HEADERS,
          unbanded: true,
          rows: itemRows(d.zeroTurnoverRateItems ?? []),
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as InventoryRateOverviewResponse;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    return [
      {
        label: 'Fast Moving Items (.csv)',
        fileName: `InventoryTurnover_FastMoving_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.fastMovingItems ?? []),
      },
      {
        label: 'Slow Moving Items (.csv)',
        fileName: `InventoryTurnover_SlowMoving_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.slowMovingItems ?? []),
      },
      {
        label: 'Items with Zero Turnover (.csv)',
        fileName: `InventoryTurnover_ZeroTurnover_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.zeroTurnoverRateItems ?? []),
      },
    ];
  }
}
