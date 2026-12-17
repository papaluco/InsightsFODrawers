import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { MplhDetailsResponse } from '../../../../types/dashboard';
import { buildMplhSummary } from '../../../../utility/kpiSummaries';
import { getExportStatus } from '../../../../utility/benchmarkStatusColor';
import { buildMeqBreakdown } from '../../../dashboard/kpi-details/MplhDetails/utils/mealEquivalents';
import { EMPTY_OVERVIEW_TEXT, includesSupperMeals } from '../../../dashboard/kpi-details/MplhDetails/constants';
import { formatMplh, formatMplhDifference, formatMplhHours, formatMplhValue } from '../../../../utility/formatMplh';
import { rowStatuses, toPdfTextParts } from '../formatters';

/** SITE_TYPE_COLUMNS / SCHOOL_COLUMNS in the drawer — same order, same labels. */
const BASE_BREAKDOWN_HEADERS = [
  'Site Type', 'Breakfast', 'Lunch', 'Snack', 'A La Carte',
  'Other', 'MEQs', 'Hours', 'MPLH', 'Benchmark', 'Difference',
] as const;

/** MeqBreakdown's columns — the two operator columns are label-free on screen too. */
const MEQ_HEADERS = ['Meal Categories', '', 'Conversion Factors', '', 'MEQ'];
const MEQ_COLUMN_FLEXES = [3, 0.4, 1.4, 0.4, 1];
const MEQ_COLUMN_ALIGNS = ['left', 'center', 'center', 'center', 'right'] as const;

/** Label column gets the slack; long headers (A La Carte, Benchmark, Difference) get extra room over short ones. */
const BASE_COLUMN_FLEXES = [2.3, 1.05, 1, 0.85, 1.15, 0.85, 1.1, 1, 0.9, 1.3, 1.3];
/** The drawer's Supper column (PrimeroEdge only) sits right after Snack. */
const SUPPER_COLUMN = 4;
const SUPPER_FLEX = 0.95;
/** Base positions of MPLH and Difference — the status-coloured columns in both tables. */
const BASE_MPLH_COLUMN = 8;
const BASE_DIFFERENCE_COLUMN = 10;

const withSupper = <T>(values: readonly T[], supper: T): T[] =>
  [...values.slice(0, SUPPER_COLUMN), supper, ...values.slice(SUPPER_COLUMN)];

/** Column layout for both tables, widened by the Supper column when the drawer shows it. */
const tableLayout = (showSupper: boolean) => {
  const shift = showSupper ? 1 : 0;
  const breakdownHeaders = showSupper ? withSupper(BASE_BREAKDOWN_HEADERS, 'Supper') : [...BASE_BREAKDOWN_HEADERS];
  const columnCount = breakdownHeaders.length;
  const mplhColumn = BASE_MPLH_COLUMN + shift;
  return {
    showSupper,
    breakdownHeaders,
    schoolHeaders: ['School', ...breakdownHeaders.slice(1)],
    columnCount,
    columnFlexes: showSupper ? withSupper(BASE_COLUMN_FLEXES, SUPPER_FLEX) : BASE_COLUMN_FLEXES,
    /** SITE_TYPE_COLUMNS / SCHOOL_COLUMNS aligns — explicit, since '-' defeats auto-detection. */
    columnAligns: ['left', ...Array<'right'>(columnCount - 1).fill('right')] as ('left' | 'right')[],
    statusColumns: [mplhColumn, BASE_DIFFERENCE_COLUMN + shift],
    /** The drawer centres the '-' placeholder (MPLH exactly 0); print centres it under the MPLH label. */
    mplhCellAligns: (mplh?: number | null) =>
      Array.from({ length: columnCount }, (_, i) => (i === mplhColumn && mplh === 0 ? 'headerCenter' as const : null)),
  };
};
type TableLayout = ReturnType<typeof tableLayout>;


const fmtInt = (v?: number) => Number(v ?? 0).toLocaleString('en-US');
const fmtDec = (v?: number | null) =>
  Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** The measure columns shared by both tables, in UI order. */
const measureCells = (r: {
  breakfastMeals?: number; lunchMeals?: number; snackMeals?: number; supperMeals?: number;
  alaCarteSaleAmount?: number; others?: number; totalMealEquivalent?: number;
  actualHour?: number; mplh?: number | null; benchmark?: number | null; difference?: number | null;
}, showSupper: boolean, fmtMplh: (v?: number | null) => string = formatMplh): string[] => [
  fmtInt(r.breakfastMeals),
  fmtInt(r.lunchMeals),
  fmtInt(r.snackMeals),
  ...(showSupper ? [fmtInt(r.supperMeals)] : []),
  fmtDec(r.alaCarteSaleAmount),
  // On screen the adult split lives in a hover tooltip; print carries the aggregate it shows
  fmtInt(r.others),
  fmtDec(r.totalMealEquivalent),
  formatMplhHours(r.actualHour),
  fmtMplh(r.mplh),
  fmtDec(r.benchmark ?? 0),
  formatMplhDifference(r.difference),
];

export class MplhExportAdapter implements IKpiExportAdapter {

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as MplhDetailsResponse;
    // Same PrimeroEdge-only Supper column the drawer shows
    const layout = tableLayout(includesSupperMeals());
    // The payload carries `mplh`, not `actualMplh` — same field the drawer reads.
    const actualMplh = d.mplh ?? 0;
    const benchmarkVal = d.benchmark ?? 0;
    const differenceVal = d.difference ?? 0;
    // Mirrors the drawer's `siteId === 0`: both breakdown tables are district-only there
    const isDistrictView = !ctx.isSingleSite;
    // Same three-way switch the drawer's getTextColor uses — an unconfigured
    // benchmark stays neutral instead of printing green.
    const status: ExportStatus = getExportStatus(d.benchmarkStatusId);
    // A period with no meals served still returns a well-formed payload of zeros —
    // same test the drawer makes before it describes the figures.
    const hasOverviewData = isDistrictView
      ? (d.sitePage?.sites?.length ?? 0) > 0 || (d.siteTypeSummaryList?.length ?? 0) > 0
      : (d.sitePage?.sites?.length ?? 0) > 0;
    // Same wording as the drawer's MPLH overview.
    const summaryParts = hasOverviewData
      ? toPdfTextParts(
        buildMplhSummary({
          actual: actualMplh,
          benchmark: benchmarkVal,
          difference: differenceVal,
          isDistrictView,
          format: (v) => v.toFixed(2),
        }),
        status,
      )
      : toPdfTextParts([{ text: EMPTY_OVERVIEW_TEXT }], 'neutral');

    const breakdownRows = this.breakdownRows(d, layout);
    const schoolRows = this.schoolRows(d, layout);
    const meqRows = this.meqRows(d, isDistrictView);
    const siteRow = d.sitePage?.sites?.[0];
    // The drawer shows "No data available" instead of a lone Total row
    const hasSiteTypeTotal = !!d.siteTypeSummaryTotal && (d.siteTypeSummaryList?.length ?? 0) > 0;
    const hasSchoolTotal = !!d.sitePage?.siteSummary && this.sites(d).length > 0;

    return {
      kpiName: 'MPLH',
      kpiValue: formatMplhValue(actualMplh),
      benchmark: benchmarkVal.toFixed(2),
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        // ─── MPLH Overview — mirrors KpiOverviewPanel (3 cards + separators) ──
        isDistrictView
          ? {
            type: 'grid' as const,
            title: 'MPLH Overview',
            columns: 3 as const,
            showSeparators: true,
            subtitleParts: summaryParts,
            items: [
              { label: 'Actual MPLH', value: formatMplhValue(actualMplh), status },
              { label: 'Benchmark',   value: benchmarkVal.toFixed(2) },
              { label: 'Difference',  value: formatMplhDifference(differenceVal), status },
            ],
          }
          : {
            // School view prints the formula itself: MEQs ÷ labor hours = MPLH
            type: 'grid' as const,
            title: 'MPLH Overview',
            columns: 3 as const,
            showSeparators: true,
            separatorLabels: ['÷', '='],
            subtitleParts: summaryParts,
            items: [
              { label: 'Total MEQs',  value: fmtInt(Math.round(siteRow?.totalMealEquivalent ?? 0)) },
              { label: 'Labor Hours', value: formatMplhHours(siteRow?.actualHour) },
              { label: 'Resulting MPLH', value: formatMplhValue(actualMplh), status },
            ],
          },
        // ─── Summary by Site Type — district view only; empty rows print "No data available" ─
        ...(isDistrictView ? [{
          type: 'table' as const,
          title: 'Summary by Site Type',
          headers: layout.breakdownHeaders,
          rows: breakdownRows,
          // 11 (12 with Supper) columns need the smaller type scale to stay legible without colliding
          compact: true,
          columnFlexes: layout.columnFlexes,
          unbanded: true,
          columnAligns: layout.columnAligns,
          // SiteTypeSummaryRow centres a zero MPLH on data rows and the Total District row alike
          cellAligns: [
            ...(d.siteTypeSummaryList ?? []).map(r => layout.mplhCellAligns(r.mplh)),
            ...(hasSiteTypeTotal ? [layout.mplhCellAligns(d.siteTypeSummaryTotal?.mplh)] : []),
          ],
          highlightRows: hasSiteTypeTotal ? [breakdownRows.length - 1] : [],
          // The UI colours the MPLH and Difference cells by the row's own benchmark status
          cellStatuses: [
            ...(d.siteTypeSummaryList ?? []).map(r => rowStatuses(r.benchmarkStatusId, layout.columnCount, layout.statusColumns)),
            ...(hasSiteTypeTotal && d.siteTypeSummaryTotal
              ? [rowStatuses(d.siteTypeSummaryTotal.benchmarkStatusId, layout.columnCount, layout.statusColumns)]
              : []),
          ],
        }] : []),
        // ─── Meal Equivalents (MEQ) — school view only, mirrors MeqBreakdown ──
        ...(meqRows.length ? [{
          type: 'table' as const,
          title: 'Meal Equivalents (MEQ)',
          headers: MEQ_HEADERS,
          rows: meqRows,
          columnFlexes: MEQ_COLUMN_FLEXES,
          columnAligns: [...MEQ_COLUMN_ALIGNS],
          // Same treatment MeqsExportAdapter gives this table: MEQ values in the brand
          // accent, category and MEQ columns semibold, x / = operators de-emphasised.
          accentColumns: [4],
          boldColumns: [0, 4],
          mutedColumns: [1, 3],
          unbanded: true,
          highlightRows: [meqRows.length - 1],
        }] : []),
        // ─── Details by School — district view only; empty rows print "No data available" ─
        ...(isDistrictView ? [{
          type: 'table' as const,
          title: 'Details by School',
          headers: layout.schoolHeaders,
          rows: schoolRows,
          compact: true,
          columnFlexes: layout.columnFlexes,
          unbanded: true,
          columnAligns: layout.columnAligns,
          // DistrictAggregateRow keeps its MPLH right-aligned, so only school rows centre
          cellAligns: this.sites(d).map(s => layout.mplhCellAligns(s.mplh)),
          highlightRows: hasSchoolTotal ? [schoolRows.length - 1] : [],
          cellStatuses: [
            ...this.sites(d).map(s => rowStatuses(s.benchmarkStatusId, layout.columnCount, layout.statusColumns)),
            // 'neutral' on the label keeps the indigo accent off the Total row
            ...(hasSchoolTotal
              ? [rowStatuses(d.benchmarkStatusId, layout.columnCount, layout.statusColumns).map((v, i) => (i === 0 ? 'neutral' as const : v))]
              : []),
          ],
          // School names are the indigo links the UI renders
          accentColumns: [0],
        }] : []),
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as MplhDetailsResponse;
    const layout = tableLayout(includesSupperMeals());
    const base = `${ctx.siteName}_${new Date().toISOString().split('T')[0]}`;
    const result: ICSVData[] = [];
    // Both breakdowns are district-only in the drawer, so a site view offers neither
    const isDistrictView = !ctx.isSingleSite;

    const breakdownRows = this.breakdownRows(d, layout);
    if (isDistrictView && breakdownRows.length) {
      result.push({
        label: 'Summary by Site Type (.csv)',
        fileName: `MPLH_SiteTypeBreakdown_${base}.csv`,
        headers: layout.breakdownHeaders,
        rows: breakdownRows,
      });
    }

    const meqRows = this.meqRows(d, isDistrictView);
    if (meqRows.length) {
      result.push({
        label: 'Meal Equivalents (MEQ) (.csv)',
        fileName: `MPLH_MealEquivalents_${base}.csv`,
        headers: MEQ_HEADERS,
        rows: meqRows,
      });
    }

    if (d.mplhMealEquivalentList?.length) {
      result.push({
        label: 'Meal Equivalent Breakdown (.csv)',
        fileName: `MPLH_MEQ_${base}.csv`,
        headers: ['Meal Type', 'Meal Equivalent'],
        rows: d.mplhMealEquivalentList.map(r => [
          r.mealType,
          fmtDec(Number(r.mealEquivalent)),
        ]),
      });
    }

    const schoolRows = this.schoolRows(d, layout);
    if (isDistrictView && schoolRows.length) {
      result.push({
        label: 'Details by School (.csv)',
        fileName: `MPLH_Schools_${base}.csv`,
        headers: layout.schoolHeaders,
        rows: schoolRows,
      });
    }

    return result;
  }

  /** The school view's "category x factor = MEQ" rows, plus the Total the UI shows. */
  private meqRows(d: MplhDetailsResponse, isDistrictView: boolean): string[][] {
    if (isDistrictView) return [];
    const siteRow = d.sitePage?.sites?.[0];
    const rows = buildMeqBreakdown(siteRow, d.mealEquivalentFactors).map(r => [
      r.mealCategory,
      r.symbolText,
      r.factor?.toFixed(2) ?? '',
      '=',
      `${fmtInt(Math.round(r.meq))} MEQ`,
    ]);
    if (!rows.length) return [];
    rows.push(['Total', '', '', '', `${fmtInt(Math.round(siteRow?.totalMealEquivalent ?? 0))} MEQ`]);
    return rows;
  }

  /** The drawer's Details by School reads sitePage.sites; `sites` is the older shape. */
  private sites(d: MplhDetailsResponse) {
    return d.sitePage?.sites?.length ? d.sitePage.sites : d.sites ?? [];
  }

  /** Site-type rows plus the Total District row, in UI order. */
  private breakdownRows(d: MplhDetailsResponse, layout: TableLayout): string[][] {
    const rows = (d.siteTypeSummaryList ?? []).map(r => [r.siteType, ...measureCells(r, layout.showSupper)]);
    if (d.siteTypeSummaryTotal && rows.length) {
      rows.push(['Total District', ...measureCells(d.siteTypeSummaryTotal, layout.showSupper)]);
    }
    return rows;
  }

  /** School rows plus the Total row the drawer renders under them. */
  private schoolRows(d: MplhDetailsResponse, layout: TableLayout): string[][] {
    const rows = this.sites(d).map(s => [
      s.siteName,
      ...measureCells({ ...s, difference: s.benchmarkDifference }, layout.showSupper),
    ]);
    const summary = d.sitePage?.siteSummary;
    if (summary && rows.length) {
      // DistrictAggregateRow prints MPLH as a plain decimal, not formatMplh's '-'
      rows.push(['Total', ...measureCells(summary, layout.showSupper, fmtDec)]);
    }
    return rows;
  }
}
