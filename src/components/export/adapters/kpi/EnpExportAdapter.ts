import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { EnpDetailsResponse, EnpMealTypeRow } from '../../../../types/dashboard';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { buildEnpSummary } from '../../../../utility/kpiSummaries';
import { fmtPct, toPdfTextParts } from '../formatters';

const MEAL_TYPE_HEADERS = [
  'Meal Type',
  'Free Eligible',
  'Reduced Eligible',
  'Total Eligible',
  'Free Part.',
  'Reduced Part.',
  'Total Part.',
  'Free NP',
  'Reduced NP',
  'Total ENP',
];

// Ten columns leave ~45pt each on A4 portrait, so the PDF uses explicit line breaks
// instead of letting the renderer wrap mid-label into the neighbouring column.
const MEAL_TYPE_PDF_HEADERS = [
  'Meal\nType',
  'Free\nEligible',
  'Reduced\nEligible',
  'Total\nEligible',
  'Free\nPart.',
  'Reduced\nPart.',
  'Total\nPart.',
  'Free\nNP',
  'Reduced\nNP',
  'Total\nENP',
];

// Label column only needs room for meal names ("Grand Total"), so keep it modest
// and give the nine data columns equal width.
const MEAL_TYPE_PDF_FLEXES = [1.5, ...Array(9).fill(1)];

const SCHOOL_HEADERS = ['School', 'Enrollment', 'F/R Eligible', 'Serving Days', 'ENP', 'ENP %', 'ENP Target', 'Diff'];

const num = (n: number | undefined) => (n ?? 0).toLocaleString();
const pct = (n: number | undefined) => `${(n ?? 0).toFixed(2)}%`;
const signedPct = (n: number | undefined) => `${(n ?? 0) >= 0 ? '+' : ''}${(n ?? 0).toFixed(2)}%`;

/** Count over percentage — matches the two-line cell rendering in EnpDetails */
const stacked = (count: number | undefined, percentage: number | undefined, sep: string) =>
  `${num(count)}${sep}${pct(percentage)}`;

const mealTypeCells = (row: EnpMealTypeRow, label: string, sep: string) => [
  label,
  stacked(row.freeEligibleCount, row.freeEligiblePercentage, sep),
  stacked(row.reducedEligibleCount, row.reducedEligiblePercentage, sep),
  stacked(row.totalEligibleCount, row.totalEligiblePercentage, sep),
  stacked(row.freeParticipationCount, row.freeParticipationPercentage, sep),
  stacked(row.reducedParticipationCount, row.reducedParticipationPercentage, sep),
  stacked(row.totalParticipationCount, row.totalParticipationPercentage, sep),
  stacked(row.freeNonParticipationCount, row.freeNonParticipationPercentage, sep),
  stacked(row.reducedNonParticipationCount, row.reducedNonParticipationPercentage, sep),
  stacked(row.totalNonParticipationCount, row.totalNonParticipationPercentage, sep),
];

export class EnpExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = (ctx.rawData ?? {}) as EnpDetailsResponse;

    const actual = d.actualENPPercentage ?? 0;
    const benchmark = d.benchmarkPercentage ?? 0;
    const difference = d.differencePercentage ?? benchmark - actual;
    const avgEnrollment = d.avgEnrollment ?? 0;
    const avgFreeReducedEnrollment = d.avgFreeReducedEnrollment ?? 0;
    const enpCount = d.enpCount ?? 0;
    const servingDays = d.servingDays ?? 0;
    const overallStatus: ExportStatus = getExportStatus(d.benchmarkStatusId);

    const mealTypeRows = d.mealTypeDetails ?? [];
    const sites = d.sitePage?.sites ?? [];

    // Count over percentage on two lines — the PDF renderer splits cells on newlines
    const sep = '\n';
    const mealTypeTableRows = mealTypeRows.map(r => mealTypeCells(r, r.mealType, sep));
    // No rows means no total — mealTypeTotal still arrives zero-filled.
    if (d.mealTypeTotal && mealTypeRows.length > 0) {
      mealTypeTableRows.push(mealTypeCells(d.mealTypeTotal, 'Grand Total', sep));
    }

    const siteRows = sites.map(s => [
      s.schoolName ?? 'Unknown',
      num(s.avgEnrollment ?? s.enrollment),
      num(s.freeReducedEnrollment),
      num(s.servingDays),
      num(s.enpCount),
      pct(s.enpPercentage),
      pct(s.benchmarkPercentage),
      signedPct(s.differencePercentage),
    ]);

    // Mirrors the UI: only the ENP % and Diff columns take the site's benchmark-status colour.
    const siteCellStatuses: (ExportStatus | null)[][] = sites.map(s => {
      const st: ExportStatus = getExportStatus(s.benchmarkStatusId);
      return [null, null, null, null, null, st, null, st];
    });

    // Meal-type sub-values are always green in the UI (subValueColor), independent of benchmark status
    const mealTypeSubCellStatuses: (ExportStatus | null)[][] = mealTypeTableRows.map(() =>
      MEAL_TYPE_HEADERS.map((_, i) => (i === 0 ? null : 'good' as ExportStatus)),
    );

    return {
      kpiName: 'Eligible Not Participating (ENP)',
      kpiValue: pct(actual),
      benchmark: pct(benchmark),
      status: overallStatus,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        // ─── ENP Overview — mirrors KpiOverviewPanel (3 cards + separators + description) ──
        {
          type: 'grid' as const,
          title: 'ENP Overview',
          columns: 3,
          showSeparators: true,
          // Same wording as the drawer's ENP overview.
          subtitleParts: toPdfTextParts(
            buildEnpSummary({
              actual,
              benchmark,
              difference,
              avgEnrollment,
              avgFreeReducedEnrollment,
              enpCount,
              servingDays,
              isDistrictView: !ctx.isSingleSite,
              // fmtPct groups thousands like the drawer's fmt(); plain pct() would not
              format: fmtPct,
            }),
            overallStatus,
          ),
          items: [
            { label: 'ACTUAL ENP', value: pct(actual), status: overallStatus },
            { label: 'BENCHMARK',  value: pct(benchmark) },
            { label: 'DIFFERENCE', value: signedPct(difference), status: overallStatus },
          ],
        },
        // ─── ENP by Meal Type — mirrors UI table incl. Grand Total row ──
        ...(mealTypeTableRows.length ? [{
          type: 'table' as const,
          title: 'ENP by Meal Type',
          headers: MEAL_TYPE_PDF_HEADERS,
          rows: mealTypeTableRows,
          columnFlexes: MEAL_TYPE_PDF_FLEXES,
          // Stacked cells aren't detected as numeric, so pin the alignment explicitly
          columnAligns: MEAL_TYPE_PDF_HEADERS.map((_, i) => (i === 0 ? 'left' : 'right')) as ('left' | 'right')[],
          subCellStatuses: mealTypeSubCellStatuses,
          highlightRows: d.mealTypeTotal ? [mealTypeTableRows.length - 1] : [],
        }] : []),
        // ─── Details by School ──
        ...(siteRows.length ? [{
          type: 'table' as const,
          title: 'Details by School',
          headers: SCHOOL_HEADERS,
          rows: siteRows,
          columnAligns: SCHOOL_HEADERS.map((_, i) => (i === 0 ? 'left' : 'right')) as ('left' | 'right')[],
          cellStatuses: siteCellStatuses,
          // School names are the indigo links the UI renders
          accentColumns: [0],
        }] : []),
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = (ctx.rawData ?? {}) as EnpDetailsResponse;
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    const result: ICSVData[] = [];

    // CSV cells keep the stacked count/percentage look via an embedded newline
    const sep = '\n';

    const mealTypeRows = d.mealTypeDetails ?? [];
    if (mealTypeRows.length) {
      const rows = mealTypeRows.map(r => mealTypeCells(r, r.mealType, sep));
      if (d.mealTypeTotal) {
        rows.push(mealTypeCells(d.mealTypeTotal, 'Grand Total', sep));
      }
      result.push({
        label: 'ENP by Meal Type (.csv)',
        fileName: `ENP_MealType_${base}.csv`,
        headers: MEAL_TYPE_HEADERS,
        rows,
      });
    }

    const sites = d.sitePage?.sites ?? [];
    if (sites.length) {
      result.push({
        label: 'Details by School (.csv)',
        fileName: `ENP_Schools_${base}.csv`,
        headers: SCHOOL_HEADERS,
        rows: sites.map(s => [
          s.schoolName ?? 'Unknown',
          num(s.avgEnrollment ?? s.enrollment),
          num(s.freeReducedEnrollment),
          num(s.servingDays),
          num(s.enpCount),
          pct(s.enpPercentage),
          pct(s.benchmarkPercentage),
          signedPct(s.differencePercentage),
        ]),
      });
    }

    return result;
  }
}
