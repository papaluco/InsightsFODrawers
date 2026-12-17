import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { WasteMetrics } from '../../../../types';
import { fmtCount, fmtPct, fmtUSD, toPdfTextParts } from '../formatters';
import { buildWasteSummary } from '../../../../utility/kpiSummaries';
import { isWasteInPercent } from '../../../../utility/wasteDisplay';
import { useStore } from '../../../../store/useStore';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

export class WasteExportAdapter implements IKpiExportAdapter {
  

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as WasteMetrics;
    const pct = (v?: number) => `${(v ?? 0).toLocaleString()}%`;
    const pctFixed = (v?: number) => `${(v ?? 0).toFixed(2)}%`;
    const num = (v?: number) => (v ?? 0).toLocaleString();

    // Same resolution as FoodWasteDetails: sign from the number, colour from the verdict
    const status = getExportStatus(d.benchmarkStatusId);
    const produced = (d.carryOverInPortion ?? 0) + (d.producedPortion ?? 0) - (d.carryoverPortion ?? 0);
    // District setting (isWasteBenchmarkInPercentage) wins; the API echo is missing on empty responses
    const isPercent = useStore.getState().wasteDisplayUnit === 'percent' || isWasteInPercent(d);
    const fmtWaste = isPercent ? fmtPct : fmtUSD;
    const actualWaste = isPercent ? d.totalWastePercentage : d.totalWasteValueDecimal;

    return {
      kpiName: 'Waste',
      kpiValue: fmtWaste(actualWaste),
      benchmark: fmtWaste(d.benchmark),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        // ─── Production Overview — mirrors UI 3-card horizontal layout ─────
        {
          type: 'grid' as const,
          title: 'Production Overview',
          columns: 3,
          showSeparators: true,
          // Same wording as the drawer's Waste overview.
          subtitleParts: toPdfTextParts(
            buildWasteSummary({
              producedPortions: produced,
              servedPortions: d.servedPortion,
              returnedPortions: d.returnToStockPortion,
              wastePortions: d.totalWastePortion,
              wastePercentage: d.totalWastePercentage,
              actualWaste: d.totalWasteValueDecimal,
              expectedWaste: d.benchmark,
              difference: d.wasteDifference,
              isPercent,
              formatCurrency: fmtUSD,
              formatPercent: fmtPct,
              // formatInteger's twin — the table's `num` follows the UI cells, which are unpinned
              formatCount: fmtCount,
            }),
            status,
          ),
          items: [
            { label: 'ACTUAL WASTE',   value: fmtWaste(actualWaste), status },
            { label: 'EXPECTED WASTE', value: fmtWaste(d.benchmark) },
            { label: 'DIFFERENCE', value: formatSignedDifference(d.wasteDifference, fmtWaste), subValue: isPercent ? undefined : `(${formatSignedDifference(d.wasteDifferencePercentage, fmtPct)})`, status },
          ],
        },
        // ─── Production table — mirrors UI Category | Portions | Percentage ─
        {
          type: 'table',
          title: 'Production Breakdown',
          headers: ['Category', 'Portions', 'Percentage'],
          unbanded: true,
          // The tab marks the "of Planned" / "of Produced" qualifier, which the renderer
          // prints smaller and muted — the text-xs span the UI puts after the percentage.
          rows: [
            ['Planned',           num(d.plannedPortion),       pct(d.plannedPercentage)],
            ['Produced',          num(produced),               `${pct(d.producedPercentage)}\tof Planned`],
            ['Served',            num(d.servedPortion),        `${pct(d.servedToPlannedPercentage)}\tof Planned\n${pct(d.servedToProducedPercentage)}\tof Produced`],
            ['Returned to Stock', num(d.returnToStockPortion), `${pctFixed(d.returnToStockPercentage)}\tof Produced`],
            ['Total Waste',       num(d.totalWastePortion),    `${pctFixed(d.totalWastePercentage)}\tof Produced`],
          ],
        },
        // ─── Financial Impact — mirrors UI callout card ────────────────────
        {
          type: 'summary' as const,
          title: 'Financial Impact',
          items: [
            { label: 'Total value of wasted food', value: fmtUSD(d.totalWasteValueDecimal) },
          ],
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as WasteMetrics;
    const pct = (v?: number) => `${(v ?? 0).toLocaleString()}%`;
    const pctFixed = (v?: number) => `${(v ?? 0).toFixed(2)}%`;
    const num = (v?: number) => (v ?? 0).toLocaleString();
    const produced = (d.carryOverInPortion ?? 0) + (d.producedPortion ?? 0) - (d.carryoverPortion ?? 0);
    return [{
      label: 'Production Breakdown (.csv)',
      fileName: `FoodWaste_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
      headers: ['Category', 'Portions', 'Percentage'],
      rows: [
        ['Planned',           num(d.plannedPortion),       pct(d.plannedPercentage)],
        ['Produced',          num(produced),               `${pct(d.producedPercentage)} of Planned`],
        ['Served',            num(d.servedPortion),        `${pct(d.servedToPlannedPercentage)} of Planned\n${pct(d.servedToProducedPercentage)} of Produced`],
        ['Returned to Stock', num(d.returnToStockPortion), `${pctFixed(d.returnToStockPercentage)} of Produced`],
        ['Total Waste',       num(d.totalWastePortion),    `${pctFixed(d.totalWastePercentage)} of Produced`],
      ],
    }];
  }
}
