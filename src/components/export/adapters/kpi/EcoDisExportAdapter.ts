import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { EcoDisadvantage, EcoDisSchoolEligibility } from '../../../../types';
import { buildEcoDisSummary } from '../../../../utility/kpiSummaries';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { resolveEcoDisBenchmarkStatus } from '../../../../utility/mappers/ecoDis.mapper';
import { formatSignedDifference } from '../../../../utility/kpiDifference';
import { toPdfTextParts } from '../formatters';

const SCHOOL_HEADERS = ['School', 'Enrollment', 'Free', 'Reduced', 'Paid', 'Eco Dis', 'Target', 'Diff'];


/** Percentages arrive as bare numbers or as strings that may carry a "%" — normalise both. */
const toNumber = (v: number | string | undefined): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Table cells keep both decimals, matching formatPercentage() in the drawer. */
const pct2 = (v: number) => `${v.toFixed(2)}%`;

interface EcoDisExportData {
  ecoDis?: EcoDisadvantage;
  ecoDisSchoolEligibility?: EcoDisSchoolEligibility[];
}

export class EcoDisExportAdapter implements IKpiExportAdapter {


  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as EcoDisExportData;
    const eco = d.ecoDis;
    const schools = d.ecoDisSchoolEligibility ?? [];

    // ─── Summary header inputs — mirror EcoDisOverview in the drawer ──
    const pct = (v: number) => `${Number(v.toFixed(2))}%`;
    const actual = toNumber(eco?.ecoDisPercentageByDecimal ?? eco?.ecoDisPercentage);
    const benchmark = toNumber(eco?.benchmark);
    // 0 is a real benchmark and is shown; only a missing one prints "—". Status is unchanged.
    const hasBenchmark = eco?.benchmark != null;
    const difference = actual - benchmark;
    // Same resolver as the drawer's EcoDisOverview, so screen and PDF agree.
    const status: ExportStatus = getExportStatus(resolveEcoDisBenchmarkStatus(eco));
    // Same wording as the drawer's EcoDisOverview.
    const summaryParts = toPdfTextParts(
      buildEcoDisSummary({
        actual,
        benchmark,
        difference,
        hasBenchmark,
        totalEnrollment: eco?.totalEnrollment,
        freePercentage: toNumber(eco?.freeEligiblePercentage),
        reducedPercentage: toNumber(eco?.reducedEligiblePercentage),
        format: pct,
      }),
      status,
    );

    // ─── Eligibility Summary — the UI derives its single total row itself ──
    const totalFreeReduced = (eco?.freeEligible ?? 0) + (eco?.reducedEligible ?? 0);
    const totalFreeReducedPct = eco && eco.totalEnrollment > 0
      ? ((totalFreeReduced / eco.totalEnrollment) * 100).toFixed(1)
      : '0';

    // ─── Eligibility by School — mirrors transformSchoolRows in the drawer ──
    const schoolRows = schools.map(row => {
      const enrollment = row.totalEnrollment || 0;
      const paid = row.paid || 0;
      const free = row.freeEligible || 0;
      const reduced = row.reducedEligible || 0;
      const ecoDisCount = free + reduced;
      const share = (count: number, given?: number | string) =>
        given !== undefined ? toNumber(given) : (enrollment > 0 ? (count / enrollment) * 100 : 0);
      // Count on top, percentage stacked below — the same two-line cell the UI renders
      const stacked = (count: number, given?: number | string) =>
        `${count.toLocaleString()}\n${pct2(share(count, given))}`;
      return [
        row.siteName,
        enrollment.toLocaleString(),
        stacked(free, row.freeEligiblePercentage),
        stacked(reduced, row.reducedEligiblePercentage),
        stacked(paid, row.paidPercentage),
        stacked(ecoDisCount, row.ecoDisPercentage),
        row.benchmark !== undefined ? pct2(toNumber(row.benchmark)) : '—',
        row.differencePercentage !== undefined ? pct2(toNumber(row.differencePercentage)) : '—',
      ];
    });

    return {
      kpiName: 'Economically Disadvantaged',
      kpiValue: pct(actual),
      benchmark: hasBenchmark ? pct(benchmark) : '—',
      status,
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        // ─── Eco Dis Overview — mirrors KpiOverviewPanel (3 cards + separators + description) ──
        {
          type: 'grid' as const,
          title: 'Eco Dis Overview',
          columns: 3,
          showSeparators: true,
          subtitleParts: summaryParts,
          items: [
            { label: 'ACTUAL ECO DIS', value: pct(actual), status },
            { label: 'BENCHMARK',      value: hasBenchmark ? pct(benchmark) : '—' },
            { label: 'DIFFERENCE',     value: hasBenchmark ? formatSignedDifference(difference, pct) : '—', status },
          ],
        },
        // ─── Eligibility Summary — mirrors EcoDisDetails summary table ───────
        // UI: Category | Students | Percentage
        ...(eco ? [{
          type: 'table' as const,
          title: 'Eligibility Summary',
          headers: ['Category', 'Students', 'Percentage'],
          // Rows sit on the page like the UI's white tbody; the total takes gray-100
          unbanded: true,
          highlightRows: [3, 4],
          highlightTint: 'strong' as const,
          columnAligns: ['left', 'right', 'right'] as ('left' | 'right')[],
          rows: [
            ['Free Eligible',      eco.freeEligible.toLocaleString(),    `${eco.freeEligiblePercentage}%`],
            ['Reduced Eligible',   eco.reducedEligible.toLocaleString(), `${eco.reducedEligiblePercentage}%`],
            ['Paid',               eco.paid.toLocaleString(),            `${eco.paidPercentage}%`],
            ['Total Free/Reduced', totalFreeReduced.toLocaleString(),    `${totalFreeReducedPct}%`],
            ['Total Enrollment',   eco.totalEnrollment.toLocaleString(), '100%'],
          ],
        }] : []),
        // ─── Eligibility by School — district view only ───────────────────────
        // UI: School | Enrollment | Free | Reduced | Paid | Eco Dis | Target | Diff
        ...(schoolRows.length ? [{
          type: 'table' as const,
          title: 'Eligibility by School',
          headers: SCHOOL_HEADERS,
          // The UI leaves these rows untinted — no zebra striping
          unbanded: true,
          // Stacked cells aren't detected as numeric, so pin the alignment explicitly
          columnAligns: SCHOOL_HEADERS.map((_, i) => (i === 0 ? 'left' : 'right')) as ('left' | 'right')[],
          // School names are the indigo links the UI renders
          accentColumns: [0],
          // Eco Dis and Diff counts follow benchmarkStatusId
          cellStatuses: schools.map(row => {
            const st: ExportStatus = getExportStatus(row.benchmarkStatusId);
            const statuses: (ExportStatus | null)[] = [null, null, null, null, null, st, null, st];
            return statuses;
          }),
          // Free/Reduced/Paid percentages are green; Eco Dis and Diff follow benchmarkStatusId
          subCellStatuses: schools.map(row => {
            const st: ExportStatus = getExportStatus(row.benchmarkStatusId);
            const statuses: (ExportStatus | null)[] = [null, null, 'good' as ExportStatus, 'good' as ExportStatus, 'good' as ExportStatus, st, null, null];
            return statuses;
          }),
          rows: schoolRows,
        }] : []),
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as EcoDisExportData;
    const eco = d.ecoDis;
    const schools = d.ecoDisSchoolEligibility ?? [];
    const result: ICSVData[] = [];

    if (eco) {
      const totalFreeReduced = eco.freeEligible + eco.reducedEligible;
      const totalFreeReducedPct = eco.totalEnrollment > 0
        ? ((totalFreeReduced / eco.totalEnrollment) * 100).toFixed(1)
        : '0';
      result.push({
        label: 'Eligibility Summary (.csv)',
        fileName: `EcoDis_Summary_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
        headers: ['Category', 'Students', 'Percentage'],
        rows: [
          ['Free Eligible',      eco.freeEligible.toLocaleString(),      `${eco.freeEligiblePercentage}%`],
          ['Reduced Eligible',   eco.reducedEligible.toLocaleString(),   `${eco.reducedEligiblePercentage}%`],
          ['Paid',               eco.paid.toLocaleString(),               `${eco.paidPercentage}%`],
          ['Total Free/Reduced', totalFreeReduced.toLocaleString(),      `${totalFreeReducedPct}%`],
          ['Total Enrollment',   eco.totalEnrollment.toLocaleString(),   '100%'],
        ],
      });
    }

    if (schools.length) {
      const share = (count: number, enrollment: number, given?: number | string) =>
        given !== undefined ? toNumber(given) : (enrollment > 0 ? (count / enrollment) * 100 : 0);
      result.push({
        label: 'Eligibility by School (.csv)',
        fileName: `EcoDis_Schools_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
        // Percentages get their own column in CSV — the PDF stacks them under the count
        headers: ['School', 'Enrollment', 'Free', 'Free %', 'Reduced', 'Reduced %', 'Paid', 'Paid %', 'Eco Dis', 'Eco Dis %', 'Target', 'Diff'],
        rows: schools.map(row => {
          const enrollment = row.totalEnrollment || 0;
          const paid = row.paid || 0;
          const free = row.freeEligible || 0;
          const reduced = row.reducedEligible || 0;
          const ecoDisCount = free + reduced;
          return [
            row.siteName,
            enrollment.toLocaleString(),
            free.toLocaleString(),        pct2(share(free, enrollment, row.freeEligiblePercentage)),
            reduced.toLocaleString(),     pct2(share(reduced, enrollment, row.reducedEligiblePercentage)),
            paid.toLocaleString(),        pct2(share(paid, enrollment, row.paidPercentage)),
            ecoDisCount.toLocaleString(), pct2(share(ecoDisCount, enrollment, row.ecoDisPercentage)),
            row.benchmark !== undefined ? pct2(toNumber(row.benchmark)) : '—',
            row.differencePercentage !== undefined ? pct2(toNumber(row.differencePercentage)) : '—',
          ];
        }),
      });
    }

    return result;
  }
}
