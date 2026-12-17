import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type {
  ExportContext,
  ExportStatus,
  ICSVData,
  IPDFKpiData,
  IPDFSummaryItem,
} from '../../contracts/ExportContracts';
import type { MealsEligibility } from '../../../distribution/order-details/types';
import { buildMealsSummary } from '../../../../utility/kpiSummaries';
import { toPdfTextParts } from '../formatters';
import { getExportStatus, resolveBenchmarkStatusId } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';
import {
  getMealServiceBreakdown,
  IMealCounts,
  isSnpOnlyMealService,
  SNP_PROGRAM_CODE,
  toMealCounts,
} from '../../../../utility/mealServiceBreakdown';

/** The Meals detail response plus the program card selected in the drawer, if any */
export type MealsExportData = MealsEligibility & { selectedProgram?: string | null };

const count = (v?: number) => (v ?? 0).toLocaleString();
// Meals Overview rounds like the drawer's MealsOverview
const whole = (v?: number) => Math.round(v ?? 0).toLocaleString();
// Matches the drawer, which prints the returned percentage unrounded
const pct = (v?: number) => `${v ?? 0}%`;

/** Count over percentage on two lines — the PDF renderer splits cells on newlines. */
const stacked = (value?: number, percentage?: number) => `${count(value)}\n${pct(percentage)}`;

const pdfCells = (c: IMealCounts) => [
  stacked(c.free, c.freePercentage),
  stacked(c.reduced, c.reducedPercentage),
  stacked(c.paid, c.paidPercentage),
  count(c.total),
];

const csvCells = (c: IMealCounts) => [
  count(c.free),
  pct(c.freePercentage),
  count(c.reduced),
  pct(c.reducedPercentage),
  count(c.paid),
  pct(c.paidPercentage),
  count(c.total),
];

export class MealsExportAdapter implements IKpiExportAdapter {
  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as MealsExportData;
    // SchoolCafé exports SNP alone; otherwise the program selected in the drawer, if any.
    const { isGroupedByProgram, isSnpOnly, isFiltered, programs, totals } = getMealServiceBreakdown(d, {
      snpOnly: isSnpOnlyMealService(),
      programName: d.selectedProgram,
    });

    // 0 is a real benchmark and is shown; only a missing one prints "—".
    const hasBenchmark = d.benchmark != null;
    // Same verdict as MealTypeDetails: status id; only a missing benchmark is neutral.
    const status: ExportStatus = hasBenchmark
      ? getExportStatus(resolveBenchmarkStatusId(d.benchmarkStatusId))
      : 'neutral';

    // ─── Meals Overview inputs — mirror MealsOverview; always district-wide ──
    const actual = Number(d.totalMealCount ?? 0);
    const benchmark = Number(d.benchmark ?? 0);
    const difference = actual - benchmark;
    const summaryParts = toPdfTextParts(
      buildMealsSummary({
        actual,
        benchmark,
        hasBenchmark,
        freePercentage: d.totalFreeMealCountPercentage ?? 0,
        reducedPercentage: d.totalReducedMealCountPercentage ?? 0,
        paidPercentage: d.totalPaidMealCountPercentage ?? 0,
        format: whole,
        formatPercent: pct,
      }),
      status,
    );

    // ─── Meal Service Overview cards — mirror the drawer; a selected program shows alone ──
    const cards: IPDFSummaryItem[] = isSnpOnly
      ? [{ label: SNP_PROGRAM_CODE, value: count(totals.total), subValue: 'Meals served' }]
      : isFiltered
      ? programs.map((program) => ({
          label: program.name.toUpperCase(),
          value: count(program.counts.total),
          subValue: `${pct(program.sharePercentage)} of total meals`,
        }))
      : [
          {
            label: 'ALL PROGRAMS',
            value: count(totals.total),
            subValue: 'Meals served',
          },
          ...(isGroupedByProgram
            ? programs.map((program) => ({
                label: program.name.toUpperCase(),
                value: count(program.counts.total),
                subValue: `${pct(program.sharePercentage)} of total meals`,
              }))
            : []),
        ];

    // ─── Grid rows: program row, then its meal types; grand total last ──
    const rows: string[][] = [];
    const highlightRows: number[] = [];

    programs.forEach((program) => {
      if (isGroupedByProgram) {
        highlightRows.push(rows.length);
        const label =
          program.description && program.description !== program.name
            ? `${program.name} — ${program.description}`
            : program.name;
        rows.push([label, ...pdfCells(program.counts)]);
      }
      program.mealTypes.forEach((mealType) => {
        rows.push([
          isGroupedByProgram ? `    ${mealType.mealType}` : mealType.mealType,
          ...pdfCells(toMealCounts(mealType)),
        ]);
      });
    });

    // Narrowed to one program: its row is the total, and the all-programs verdict doesn't apply.
    if (!isFiltered) {
      highlightRows.push(rows.length);
      rows.push(['Total', ...pdfCells(totals)]);
    }

    return {
      kpiName: 'Meals',
      kpiValue: count(d.totalMealCount),
      benchmark: hasBenchmark ? count(d.benchmark) : '—',
      status,
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        // ─── Meals Overview — mirrors KpiOverviewPanel (3 cards + separators) ──
        {
          type: 'grid' as const,
          title: 'Meals Overview',
          columns: 3,
          showSeparators: true,
          subtitleParts: summaryParts,
          items: [
            { label: 'ACTUAL MEALS', value: whole(actual), status },
            { label: 'BENCHMARK',    value: hasBenchmark ? whole(benchmark) : '—' },
            { label: 'DIFFERENCE',   value: hasBenchmark ? formatSignedDifference(difference, whole, 0) : '—', status },
          ],
        },
        {
          type: 'grid' as const,
          title: 'Meal Service Overview',
          columns: 2,
          items: cards,
        },
        {
          type: 'table',
          title: isGroupedByProgram ? 'Meals by Program' : 'Meals by Meal Type',
          highlightRows,
          headers: [isGroupedByProgram ? 'Program / Meal Type' : 'Meal Type', 'Free', 'Reduced', 'Paid', 'Total'],
          // Only the Total row's total is coloured on screen, by the benchmark verdict
          cellStatuses: rows.map((_, index) =>
            !isFiltered && index === rows.length - 1
              ? [null, null, null, null, status]
              : [null, null, null, null, null],
          ) as (ExportStatus | null)[][],
          // Stacked cells aren't detected as numeric, so pin the alignment explicitly
          columnAligns: ['left', 'right', 'right', 'right', 'right'],
          unbanded: true,
          rows,
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as MealsExportData;
    const { isFiltered, programs, totals } = getMealServiceBreakdown(d, {
      snpOnly: isSnpOnlyMealService(),
      programName: d.selectedProgram,
    });

    return [{
      label: 'Meal Service Overview (.csv)',
      fileName: `Meals_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
      headers: ['Program', 'Meal Type', 'Free', 'Free %', 'Reduced', 'Reduced %', 'Paid', 'Paid %', 'Total'],
      rows: [
        ...programs.flatMap((program) => [
          ...program.mealTypes.map((mealType) => [
            program.name,
            mealType.mealType,
            ...csvCells(toMealCounts(mealType)),
          ]),
          ...(program.name ? [[program.name, 'Program Total', ...csvCells(program.counts)]] : []),
        ]),
        // Narrowed to one program: its "Program Total" row already carries the total.
        ...(isFiltered ? [] : [['All Programs', 'Total', ...csvCells(totals)]]),
      ],
    }];
  }
}
