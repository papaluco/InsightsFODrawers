import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { PhysicalInventoryDiscrepancyResponse, PhysicalInventoryDiscrepancyItem } from '../../../../types';
import { fmtUSD, fmtUSDAccounting, toPdfTextParts } from '../formatters';
import { buildPhysicalInventoryDiscrepancySummary } from '../../../../utility/kpiSummaries';

const ITEM_HEADERS = ['Item Description', 'Item Category', 'Discrepancy Quantity', 'Discrepancy Amount'];

// Equal widths — ~119pt of usable width per column clears the longest header
// ("Discrepancy Quantity", ~106pt), so all four stay on one line.
const ITEM_PDF_FLEXES = [1, 1, 1, 1];

const itemPdfRows = (items: PhysicalInventoryDiscrepancyItem[]) =>
  items.map(i => [
    i.itemDescription,
    i.itemCategory,
    `${i.totalDiscrepancyQty} ${i.purchaseUnitDescription}`,
    fmtUSDAccounting(i.discrepancyAmount),
  ]);

const itemCsvRows = (items: PhysicalInventoryDiscrepancyItem[]) =>
  items.map(i => [
    i.itemDescription,
    i.itemCategory,
    `${i.totalDiscrepancyQty} ${i.purchaseUnitDescription}`,
    fmtUSD(i.discrepancyAmount),
  ]);

/** Each list is capped at the five most extreme items — surfaced next to the heading. */
const TOP_5_NOTE = '(Top 5)';

export class PhysicalInventoryExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as PhysicalInventoryDiscrepancyResponse;
    const status: ExportStatus =
      d.benchmarkStatusId === 2 ? 'bad' : d.benchmarkStatusId === 1 ? 'good' : 'neutral';
    // Matches the drawer's toPercent — the API already rounds these.
    const pct = (v?: number) => `${v ?? 0}%`;
    return {
      kpiName: 'Inv. Discr.',
      kpiValue: fmtUSDAccounting(d.totalNetDiscrepancy),
      benchmark: fmtUSDAccounting(d.totalNetDiscrepancyByBenchmark),
      status,
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        {
          type: 'grid' as const,
          title: 'Inv. Discr. Overview',
          showSeparators: false,
          columns: 3,
          // Same wording as the drawer's overview sentence.
          subtitleParts: toPdfTextParts(
            buildPhysicalInventoryDiscrepancySummary({
              reconciledPhysicalInventories: d.reconciledPhysicalInventories,
              positiveDiscrepancy: d.positiveDiscrepancy,
              negativeDiscrepancy: d.negativeDiscrepancy,
              totalNetDiscrepancy: d.totalNetDiscrepancy,
              netDiscrepancyPercentage: d.discrepancyPercentageOfTotalInv,
              totalAbsoluteDiscrepancy: d.totalAbsoluteDiscrepancy,
              absoluteDiscrepancyPercentage: d.absoluteDiscrepancyPercentageOfTotalInv,
              totalInventoryValue: d.totalInventoryValue,
              formatCurrency: fmtUSDAccounting,
              formatPercent: pct,
            }),
            status,
          ),
          items: [
            { label: 'Reconciled Physical Inventories', value: String(d.reconciledPhysicalInventories ?? 0) },
            { label: 'Positive Discrepancy',            value: fmtUSDAccounting(d.positiveDiscrepancy) },
            { label: 'Negative Discrepancy',            value: fmtUSDAccounting(d.negativeDiscrepancy) },
            { label: 'Total Net Discrepancy',           value: fmtUSDAccounting(d.totalNetDiscrepancy),           subValue: `(${d.discrepancyPercentageOfTotalInv ?? 0}% of Inv)`,
              subValueParts: [{ text: '(' }, { text: `${d.discrepancyPercentageOfTotalInv ?? 0}%`, status }, { text: ' of Inv)' }], status },
            { label: 'Total Absolute Discrepancy',      value: fmtUSDAccounting(d.totalAbsoluteDiscrepancy),      subValue: `(${d.absoluteDiscrepancyPercentageOfTotalInv ?? 0}% of Inv)` },
            { label: 'Total Inventory value',      value: fmtUSDAccounting(d.totalInventoryValue) },
          ],
        },
        {
          type: 'table' as const,
          title: 'Items with High Negative Discrepancy',
          titleNote: TOP_5_NOTE,
          subtitle: '(Physical count is less than expected - potential waste, loss, or unrecorded usage)',
          headers: ITEM_HEADERS,
          columnFlexes: ITEM_PDF_FLEXES,
          unbanded: true,
          rows: itemPdfRows(d.highNegativeDiscrepancyItemList ?? []),
        },
        {
          type: 'table' as const,
          title: 'Items with High Positive Discrepancy',
          titleNote: TOP_5_NOTE,
          subtitle: '(Physical count is more than expected - possible data entry or receiving issues)',
          headers: ITEM_HEADERS,
          columnFlexes: ITEM_PDF_FLEXES,
          unbanded: true,
          rows: itemPdfRows(d.highPositiveDiscrepancyItemList ?? []),
        },
        {
          type: 'table' as const,
          title: 'Items with High Absolute Discrepancy',
          titleNote: TOP_5_NOTE,
          subtitle: '(Total discrepancy, regardless of positive or negative)',
          headers: ITEM_HEADERS,
          columnFlexes: ITEM_PDF_FLEXES,
          unbanded: true,
          rows: itemPdfRows(d.highAbsoluteDiscrepancyItemList ?? []),
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as PhysicalInventoryDiscrepancyResponse;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    return [
      {
        label: 'High Negative Discrepancy (.csv)',
        fileName: `PhysicalInventory_HighNegative_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.highNegativeDiscrepancyItemList ?? []),
      },
      {
        label: 'High Positive Discrepancy (.csv)',
        fileName: `PhysicalInventory_HighPositive_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.highPositiveDiscrepancyItemList ?? []),
      },
      {
        label: 'High Absolute Discrepancy (.csv)',
        fileName: `PhysicalInventory_HighAbsolute_${base}.csv`,
        headers: ITEM_HEADERS,
        rows: itemCsvRows(d.highAbsoluteDiscrepancyItemList ?? []),
      },
    ];
  }
}
