import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { PnaDetailsResponse } from '../../../../types/dashboard';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { buildPnaSummary } from '../../../../utility/kpiSummaries';
import { toPdfTextParts } from '../formatters';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

/** Signed two-decimal percent, same as the drawer: +4.32% / -1.50% / 0.00% */
const signedPct = (v: number | undefined) => formatSignedDifference(v, (n) => `${n.toFixed(2)}%`);

export class PnaExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as PnaDetailsResponse;
    const sites = d.sitePage?.sites ?? [];
    const summary = d.sitePage?.siteSummary;
    const overallStatus: ExportStatus = getExportStatus(d.benchmarkStatusId);

    // Same wording as the drawer's PNA overview.
    const summaryParts = toPdfTextParts(
      buildPnaSummary({
        actual: d.actualPNAPercentage,
        benchmark: d.benchmarkPercentage,
        difference: d.differencePercentage,
        isDistrictView: !ctx.isSingleSite,
        format: (v) => `${v.toFixed(2)}%`,
      }),
      overallStatus,
    );

    // Per-row cell statuses: cols 3 (PNA %) and 5 (Difference) are coloured by benchmark status
    const siteRows = sites.map(s => [
      s.schoolName,
      (s.enrolled ?? 0).toLocaleString(),
      (s.pnaCount ?? 0).toLocaleString(),
      `${(s.pnaPercentage ?? 0).toFixed(2)}%`,
      `${(s.benchmarkPercentage ?? 0).toFixed(2)}%`,
      signedPct(s.differencePercentage),
    ]);

    const siteCellStatuses: (ExportStatus | null)[][] = sites.map(s => {
      const st: ExportStatus = getExportStatus(s.benchmarkStatusId);
      return [null, null, null, st, null, st];
    });

    // Aggregate "Total District" row — only in district view, mirrors DistrictAggregateRow
    const aggRow = !ctx.isSingleSite && summary && sites.length > 0 ? [
      'Total District',
      (summary.totalStudent ?? 0).toLocaleString(),
      (summary.pnaStudent ?? 0).toLocaleString(),
      `${(summary.pnaPercentage ?? 0).toFixed(2)}%`,
      `${(summary.benchmarkPercentage ?? 0).toFixed(2)}%`,
      signedPct(summary.differencePercentage),
    ] : null;

    const tableRows = aggRow ? [...siteRows, aggRow] : siteRows;
    // 'neutral' on col 0 keeps the indigo accent off the "Total District" label.
    const tableCellStatuses = aggRow
      ? [...siteCellStatuses, ['neutral', null, null, overallStatus, null, overallStatus] as (ExportStatus | null)[]]
      : siteCellStatuses;

    return {
      kpiName: 'Paid Not Applied (PNA)',
      kpiValue: `${d.actualPNAPercentage.toFixed(2)}%`,
      benchmark: `${d.benchmarkPercentage.toFixed(2)}%`,
      status: overallStatus,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        // ─── PNA Overview — mirrors KpiOverviewPanel (3 cards + vs/= separators + description) ──
        {
          type: 'grid' as const,
          title: 'PNA Overview',
          columns: 3,
          showSeparators: true,
          subtitleParts: summaryParts,
          items: [
            { label: 'ACTUAL PNA',  value: `${d.actualPNAPercentage.toFixed(2)}%`, status: overallStatus },
            { label: 'BENCHMARK',   value: `${d.benchmarkPercentage.toFixed(2)}%` },
            { label: 'DIFFERENCE',  value: signedPct(d.differencePercentage), status: overallStatus },
          ],
        },
        // ─── Details by School — mirrors UI table (6 columns, no Status column) ─
        {
          type: 'table' as const,
          title: 'Details by School',
          headers: ['School', 'Enrolled', 'PNA', 'PNA %', 'Benchmark', 'Difference'],
          rows: tableRows,
          cellStatuses: tableCellStatuses,
          highlightRows: aggRow ? [siteRows.length] : [],
          columnFlexes: [28, 12, 10, 12, 19, 19],
          accentColumns: [0],
          unbanded: true,
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as PnaDetailsResponse;
    const sites = d.sitePage?.sites ?? [];
    const summary = d.sitePage?.siteSummary;
    if (!sites.length && !summary) return [];

    const siteRows = sites.map(s => [
      s.schoolName,
      (s.enrolled ?? 0).toLocaleString(),
      (s.pnaCount ?? 0).toLocaleString(),
      `${(s.pnaPercentage ?? 0).toFixed(2)}%`,
      `${(s.benchmarkPercentage ?? 0).toFixed(2)}%`,
      signedPct(s.differencePercentage),
    ]);

    // Same gate as the PDF: no sites means no total, rather than a CSV of just zeroes.
    const summaryRow = !ctx.isSingleSite && summary && sites.length > 0 ? [
      'Total District',
      (summary.totalStudent ?? 0).toLocaleString(),
      (summary.pnaStudent ?? 0).toLocaleString(),
      `${(summary.pnaPercentage ?? 0).toFixed(2)}%`,
      `${(summary.benchmarkPercentage ?? 0).toFixed(2)}%`,
      signedPct(summary.differencePercentage),
    ] : null;

    return [{
      label: 'Details by School (.csv)',
      fileName: `PNA_Schools_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
      headers: ['School', 'Enrolled', 'PNA', 'PNA %', 'Benchmark', 'Difference'],
      rows: summaryRow ? [...siteRows, summaryRow] : siteRows,
    }];
  }
}
