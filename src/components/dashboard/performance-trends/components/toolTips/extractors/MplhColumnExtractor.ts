/**
 * @paired mplh.tsx
 * Columns must mirror exactly what the Mplh tooltip renders.
 * When adding/removing a row from that tooltip, update this extractor too.
 */
import { NormalizedTrendPoint } from '../../../../../../types';
import type { ITrendColumnExtractor, TableShape } from '../../../columnExtractors/ITrendColumnExtractor';

export class MplhColumnExtractor implements ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[]): TableShape {
    const hasServingDays = data.some(p => p.raw?.isServingDaysVisible);

    const headers = [
      'Period',
      'Actual',
      'MEQs',
      'Hours',
      'Benchmark',
      'Difference',
      ...(hasServingDays ? ['Serving Days'] : []),
    ];

    const rows = data.map(p => [
      p.name,
      p.raw?.value               ?? 0,
      p.raw?.meQs                ?? 0,
      p.raw?.hours               ?? 0,
      p.raw?.benchmark           ?? 0,
      p.raw?.benchmarkDifference ?? 0,
      ...(hasServingDays ? [p.raw?.isServingDaysVisible ? (p.raw?.servingDays ?? 0) : ''] : []),
    ]);

    return { headers, rows };
  }
}
