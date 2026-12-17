import type { IKpiExportAdapter } from '../IKpiExportAdapter';
import type { ExportContext, ExportStatus, ICSVData, IPDFKpiData } from '../../contracts/ExportContracts';
import type { MealEquivalentResponse } from '../../../../types';
import { buildMeqsSummary } from '../../../../utility/kpiSummaries';
import { toPdfTextParts } from '../formatters';
import { getExportStatus, resolveBenchmarkStatusId } from '../../../../utility/benchmarkStatusColor';
import { formatSignedDifference } from '../../../../utility/kpiDifference';

export class MeqsExportAdapter implements IKpiExportAdapter {
  

  toPDFData(ctx: ExportContext): IPDFKpiData {
    const d = ctx.rawData as MealEquivalentResponse;

    // ─── Summary header inputs — mirror MeqsOverview in the drawer ──
    const meq = (v: number) => `${Math.round(v).toLocaleString()} MEQ`;
    const actual = Number(d.totalMEQ ?? 0);
    const benchmark = Number(d.benchmark ?? 0);
    // 0 is a real benchmark and is shown; only a missing one prints "—". Status is unchanged.
    const hasBenchmark = d.benchmark != null;
    const difference = actual - benchmark;
    // The backend owns the verdict — trust its status, not the sign of the gap.
    const status: ExportStatus = hasBenchmark
      ? getExportStatus(resolveBenchmarkStatusId(d.benchmarkStatusId))
      : 'neutral';

    // Same wording as the drawer's MeqsOverview. The sentence names the unit itself,
    // so its figures print bare while the cards keep the "MEQ" suffix.
    const meqCount = (v: number) => Math.round(v).toLocaleString();
    const summaryParts = toPdfTextParts(
      buildMeqsSummary({
        actual,
        benchmark,
        difference,
        hasBenchmark,
        format: meqCount,
      }),
      status,
    );

    return {
      kpiName: 'Meal Equivalents (MEQs)',
      kpiValue: meq(actual),
      benchmark: hasBenchmark ? meq(benchmark) : '—',
      status,
      dateRange: ctx.dateRange,
      siteName: ctx.siteName,
      generatedAt: new Date().toISOString(),
      hideTopSummary: true,
      sections: [
        // ─── MEQs Overview — mirrors KpiOverviewPanel (3 cards + separators) ──
        {
          type: 'grid' as const,
          title: 'MEQs Overview',
          columns: 3,
          showSeparators: true,
          subtitleParts: summaryParts,
          items: [
            { label: 'ACTUAL MEQS', value: meq(actual), status },
            { label: 'BENCHMARK',   value: hasBenchmark ? meq(benchmark) : '—' },
            { label: 'DIFFERENCE',  value: hasBenchmark ? formatSignedDifference(difference, meq, 0) : '—', status },
          ],
        },
        // ─── Mirrors UI table: Meal Category | × | Conversion Factor | = | MEQ ──
        {
          type: 'table',
          title: 'Meal Equivalents (MEQ)',
          // Operator columns are label-free — the symbols stay in the row calculations
          headers: ['Meal Categories', '', 'Conversion Factors', '', 'MEQ'],
          // Conversion column widened so its two-word header stays on one line, keeping the
          // category column at ~half the table like the UI's w-1/2
          columnFlexes: [3, 0.4, 1.4, 0.4, 1],
          columnAligns: ['left', 'center', 'center', 'center', 'right'],
          // Matches the drawer: MEQ values in the brand accent, category and MEQ
          // columns semibold, and the × / = operators de-emphasised
          accentColumns: [4],
          boldColumns: [0, 4],
          mutedColumns: [1, 3],
          // Rows untinted with the Total on gray-50, like Inv. Value's AnalyticsTable
          unbanded: true,
          highlightRows: [d.mealEquivalentList.length],
          rows: [
            ...d.mealEquivalentList.map(m => [
              m.mealCategory,
              m.symbolText,
              m.mealEquivalentFactor,
              '=',
              `${Math.round(m.meq).toLocaleString()} MEQ`,
            ]),
            ['Total', '', '', '', `${d.totalMEQ.toLocaleString()} MEQ`],
          ],
        },
      ],
    };
  }

  toCSVData(ctx: ExportContext): ICSVData[] {
    const d = ctx.rawData as MealEquivalentResponse;
    return [{
      label: 'Meal Equivalents (.csv)',
      fileName: `MEQs_${ctx.siteName}_${new Date().toISOString().split('T')[0]}.csv`,
      headers: ['Meal Categories', 'Conversion Factors', 'MEQ'],
      rows: [
        ...d.mealEquivalentList.map(m => [
          m.mealCategory,
          m.mealEquivalentFactor,
          `${Math.round(m.meq).toLocaleString()} MEQ`,
        ]),
        ['Total', '', `${d.totalMEQ.toLocaleString()} MEQ`],
      ],
    }];
  }
}
