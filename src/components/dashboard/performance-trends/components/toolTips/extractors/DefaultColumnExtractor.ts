/**
 * @paired DefaultTooltip.tsx
 * Columns must mirror exactly what DefaultTooltip renders.
 * When adding/removing a row from that tooltip, update this extractor too.
 */
import { KPI, NormalizedTrendPoint } from '../../../../../../types';
import { formatKPIValue } from '../../../../../../utility';
import type { ITrendColumnExtractor, TableShape } from '../../../columnExtractors/ITrendColumnExtractor';


export class DefaultColumnExtractor implements ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[], kpi?: KPI): TableShape {
    const hasServingDays = data.some(p => p.raw?.isServingDaysVisible);
    const fmt = (v: number | null | undefined) =>
      kpi ? formatKPIValue(v, kpi) : (v?.toLocaleString('en-US') ?? '');
    const headers = [
      'Period',
      'Actual',
      ...(hasServingDays ? ['Daily Avg'] : []),
      'Benchmark',
      'Difference',
      ...(hasServingDays ? ['Serving Days'] : []),
    ];

    const rows = data.map(p => [
      p.name,
      fmt(p.raw?.value ?? p.value),
      ...(hasServingDays ? [fmt(p.raw?.dailyAverage)] : []),
      fmt(p.raw?.benchmark ?? p.benchmark),
      fmt(p.raw?.benchmarkDifference),
      ...(hasServingDays ? [p.raw?.isServingDaysVisible ? (p.raw?.servingDays ?? '') : ''] : []),
    ]);

    return { headers, rows };
  }
}
