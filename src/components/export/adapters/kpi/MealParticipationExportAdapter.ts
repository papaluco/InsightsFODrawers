import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { MealADPDetailData } from '../../../../types';
import { buildMealParticipationSummary } from '../../../../utility/kpiSummaries';
import { toPdfTextParts } from '../formatters';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

/** Pull a number back out of an already-formatted KPI string (e.g. "62%" / "1,234" -> 62 / 1234). */
const parseFormatted = (value: string | undefined): number => {
  const numeric = Number(String(value ?? '').replace(/[^0-9.-]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
};

export class MealParticipationExportAdapter implements IKpiExportAdapter {
  

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as MealADPDetailData;

    // One entry per column in the participation table below
    const ITEM_COLUMN_COUNT_RANGE = [0, 1, 2, 3, 4, 5, 6];

    const rows = [
      { label: 'Free',    enrolled: d.freeEnrolled,    ada: d.freeADA,    meals: d.freeMeals,    adp: d.freeADP,    adpPct: d.freeADPPercentage,    partPct: d.freeParticipationPercentage },
      { label: 'Reduced', enrolled: d.reducedEnrolled, ada: d.reducedADA, meals: d.reducedMeals, adp: d.reducedADP, adpPct: d.reducedADPPercentage, partPct: d.reducedParticipationPercentage },
      { label: 'Paid',    enrolled: d.paidEnrolled,    ada: d.paidADA,    meals: d.paidMeals,    adp: d.paidADP,    adpPct: d.paidADPPercentage,    partPct: d.paidParticipationPercentage },
      { label: 'Total',   enrolled: d.totalEnrolled,   ada: d.totalADA,   meals: d.totalMeals,   adp: d.totalADP,   adpPct: d.totalADPPercentage,   partPct: d.totalParticipationPercentage },
    ];

    // ─── Summary header inputs — mirror MealParticipationOverview in the drawer ──
    // Prefer the raw numerics off the context so the difference matches the drawer
    // exactly; fall back to parsing the formatted strings for older callers.
    const actual = ctx.actualRaw ?? parseFormatted(ctx.kpiValue);
    const benchmark = ctx.benchmarkRaw ?? parseFormatted(ctx.benchmark);
    // 0 is a real benchmark and is shown; only a missing one prints "—". Status is unchanged.
    const hasBenchmark = ctx.hasBenchmark ?? benchmark > 0;
    const difference = actual - benchmark;
    // The drawer resolved this from the response's benchmarkStatusId (falling back to the
    // gap when the API omits it), so the PDF colours from that one decision rather than
    // re-deriving its own and risking a mismatch with the screen.
    // A zero benchmark is real, so only a missing one forces neutral.
    const status: ExportStatus = hasBenchmark ? ctx.status : 'neutral';
    // Matches percentageFormatStrategy in the drawer, so PDF text reads identically.
    const pct = (v: number) => `${Math.round(v)}%`;

    // Same wording as the drawer's MealParticipationOverview.
    const summaryParts = toPdfTextParts(
      buildMealParticipationSummary({
        mealType: ctx.kpiName,
        actual,
        benchmark,
        hasBenchmark,
        meals: d.totalMeals,
        totalADA: d.totalADA,
        servingDays: d.servingDays,
        attendanceFactor: d.attendanceFactor,
        format: pct,
      }),
      status,
    );

    return {
      kpiName: ctx.kpiName,
      kpiValue: pct(actual),
      benchmark: hasBenchmark ? pct(benchmark) : '—',
      status,
      hideTopSummary: true,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      sections: [
        // ─── {Meal} Overview — mirrors KpiOverviewPanel (3 cards + separators) ──
        {
          type: 'grid' as const,
          title: `${ctx.kpiName} Overview`,
          columns: 3,
          showSeparators: true,
          subtitleParts: summaryParts,
          items: [
            { label: `ACTUAL ${ctx.kpiName.toUpperCase()}`, value: pct(actual), status },
            { label: 'BENCHMARK',  value: hasBenchmark ? pct(benchmark) : '—' },
            { label: 'DIFFERENCE', value: hasBenchmark ? formatSignedDifference(difference, pct, 0) : '—', status },
          ],
        },
        {
          type: 'table' as const,
          title: 'Participation Overview',
          headers: ['Students', 'Enrolled', 'ADA', 'Meals', 'ADP', 'ADP %', 'Participation %'],
          // Give extra width to the last two percentage columns so they don't crowd each other
          columnFlexes: [1.5, 1, 1, 1, 1, 1.2, 1.5],
          highlightRows: [3],
          unbanded: true,
          // Colour the Total row's ADP % against the benchmark, matching the drawer
          cellStatuses: rows.map((r, i) =>
            ITEM_COLUMN_COUNT_RANGE.map(c =>
              i === rows.length - 1 && c === 5 ? status : null,
            ),
          ),
          rows: rows.map(r => [
            r.label,
            (r.enrolled ?? 0).toLocaleString(),
            (r.ada     ?? 0).toLocaleString(),
            (r.meals   ?? 0).toLocaleString(),
            (r.adp     ?? 0).toLocaleString(),
            `${r.adpPct  ?? 0}%`,
            `${r.partPct ?? 0}%`,
          ]),
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as MealADPDetailData;
    return [{
      label: `${ctx.kpiName} Participation (.csv)`,
      fileName: `${ctx.kpiName}_Participation_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
      headers: ['Students', 'Enrolled', 'ADA', 'Meals', 'ADP', 'ADP %', 'Participation %'],
      rows: [
        ['Free',    (d.freeEnrolled ?? 0).toLocaleString(),    (d.freeADA ?? 0).toLocaleString(),    (d.freeMeals ?? 0).toLocaleString(),    (d.freeADP ?? 0).toLocaleString(),    `${d.freeADPPercentage ?? 0}%`,    `${d.freeParticipationPercentage ?? 0}%`],
        ['Reduced', (d.reducedEnrolled ?? 0).toLocaleString(), (d.reducedADA ?? 0).toLocaleString(), (d.reducedMeals ?? 0).toLocaleString(), (d.reducedADP ?? 0).toLocaleString(), `${d.reducedADPPercentage ?? 0}%`, `${d.reducedParticipationPercentage ?? 0}%`],
        ['Paid',    (d.paidEnrolled ?? 0).toLocaleString(),    (d.paidADA ?? 0).toLocaleString(),    (d.paidMeals ?? 0).toLocaleString(),    (d.paidADP ?? 0).toLocaleString(),    `${d.paidADPPercentage ?? 0}%`,    `${d.paidParticipationPercentage ?? 0}%`],
        ['Total',   (d.totalEnrolled ?? 0).toLocaleString(),   (d.totalADA ?? 0).toLocaleString(),   (d.totalMeals ?? 0).toLocaleString(),   (d.totalADP ?? 0).toLocaleString(),   `${d.totalADPPercentage ?? 0}%`,   `${d.totalParticipationPercentage ?? 0}%`],
      ],
    }];
  }
}
