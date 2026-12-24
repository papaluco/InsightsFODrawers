import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { RevenuePerMeqPayload } from '../../../../types';
import { fmtCount, fmtPct, fmtUSD, toPdfTextParts } from '../formatters';
import { buildRevenuePerMeqSummary } from '../../../../utility/kpiSummaries';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

// NXT-80220. Mirrors RevenuePerMeqDetails: the same overview, wording and breakdown rows.
const EM_DASH = '—';

export class RevenuePerMeqExportAdapter implements IKpiExportAdapter {
  private breakdownRows(d: RevenuePerMeqPayload): string[][] {
    const hasMeqs = d.totalMeqs > 0;
    const perMeq = (revenue: number) => (hasMeqs ? fmtUSD(revenue / d.totalMeqs) : EM_DASH);
    const pct = (revenue: number) => (d.totalRevenue !== 0 ? fmtPct((revenue / d.totalRevenue) * 100) : EM_DASH);
    const meqs = fmtCount(d.totalMeqs);
    const row = (label: string, revenue: number) => [label, fmtUSD(revenue), '÷', meqs, '=', perMeq(revenue), pct(revenue)];
    return [
      row('Student Meals', d.totalStudentMealSales + d.totalStudentMealReimbursement),
      row('Adult', d.adult),
      row('A la Carte', d.totalAlaCarte),
      row('Other', d.totalOther),
      [
        'Total', fmtUSD(d.totalRevenue), '÷', meqs, '=',
        hasMeqs ? fmtUSD(d.totalRevenue / d.totalMeqs) : EM_DASH,
        d.totalRevenue !== 0 || d.totalMeqs !== 0 ? '100%' : EM_DASH,
      ],
    ];
  }

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as RevenuePerMeqPayload;
    const status = getExportStatus(d.benchmarkStatusId);
    const hasMeqs = d.totalMeqs > 0;
    const hasBenchmark = d.benchmark > 0;
    const actual = hasMeqs ? d.totalRevenue / d.totalMeqs : null;
    const difference = actual !== null && hasBenchmark ? actual - d.benchmark : null;

    return {
      kpiName: 'Revenue per MEQ',
      kpiValue: actual !== null ? fmtUSD(actual) : EM_DASH,
      benchmark: fmtUSD(d.benchmark),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        {
          type: 'grid' as const,
          title: 'Revenue per MEQ Overview',
          columns: 3,
          showSeparators: true,
          subtitleParts: toPdfTextParts(
            buildRevenuePerMeqSummary({
              actual,
              benchmark: d.benchmark,
              hasBenchmark,
              totalRevenue: d.totalRevenue,
              studentMealSales: d.totalStudentMealSales,
              studentMealReimbursement: d.totalStudentMealReimbursement,
              totalMeqs: d.totalMeqs,
              formatCurrency: fmtUSD,
              formatCount: fmtCount,
            }),
            status,
          ),
          items: [
            { label: 'ACTUAL REVENUE PER MEQ', value: actual !== null ? fmtUSD(actual) : EM_DASH, status },
            { label: 'BENCHMARK', value: fmtUSD(d.benchmark) },
            {
              label: 'DIFFERENCE',
              value: difference !== null ? formatSignedDifference(difference, fmtUSD) : EM_DASH,
              subValue:
                difference !== null
                  ? `(${formatSignedDifference((difference / d.benchmark) * 100, fmtPct)})`
                  : undefined,
              status,
            },
          ],
        },
        {
          type: 'table' as const,
          title: 'Revenue per MEQ Breakdown',
          headers: ['Revenue Source', 'Revenue', '', 'Total MEQs', '', 'Per MEQ', '% of Total'],
          grandTotalRows: [4],
          unbanded: true,
          rows: this.breakdownRows(d),
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as RevenuePerMeqPayload;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    return [
      {
        label: 'Revenue per MEQ Breakdown (.csv)',
        fileName: `RevenuePerMEQ_Breakdown_${base}.csv`,
        headers: ['Revenue Source', 'Revenue', 'Total MEQs', 'Per MEQ', '% of Total'],
        rows: this.breakdownRows(d).map(([source, revenue, , meqs, , perMeq, pct]) => [source, revenue, meqs, perMeq, pct]),
      },
    ];
  }
}
