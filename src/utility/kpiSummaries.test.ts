import { describe, expect, it } from 'vitest';
import { buildRevenuePerMeqSummary } from './kpiSummaries';
import { formatCurrency, formatInteger } from '../components/dashboard/kpi-details/shared/utils/formatting';

// NXT-80220 summary text variants
const text = (args: { actual: number | null; benchmark: number; totalRevenue: number; totalMeqs: number }) =>
  buildRevenuePerMeqSummary({
    ...args,
    hasBenchmark: args.benchmark > 0,
    formatCurrency,
    formatCount: formatInteger,
  })
    .map((p) => p.text)
    .join('');

describe('buildRevenuePerMeqSummary', () => {
  it('below benchmark', () => {
    expect(text({ actual: 6.74, benchmark: 8.92, totalRevenue: 162719.81, totalMeqs: 24140 })).toBe(
      'Revenue per MEQ is $6.74, which is $2.18 lower than the benchmark of $8.92. Total revenue of $162,719.81 was earned across 24,140 MEQs.',
    );
  });
  it('above benchmark', () => {
    expect(text({ actual: 6.74, benchmark: 5.5, totalRevenue: 162719.81, totalMeqs: 24140 })).toContain(
      'which is $1.24 higher than the benchmark of $5.50.',
    );
  });
  it('at benchmark (equal at displayed precision)', () => {
    expect(text({ actual: 162719.81 / 24140, benchmark: 6.74, totalRevenue: 162719.81, totalMeqs: 24140 })).toContain(
      'which meets the benchmark of $6.74.',
    );
  });
  it('no data', () => {
    expect(text({ actual: null, benchmark: 8.92, totalRevenue: 0, totalMeqs: 0 })).toBe(
      'No revenue or meal equivalents were recorded for the selected period.',
    );
  });
  it('revenue but zero MEQs', () => {
    expect(text({ actual: null, benchmark: 8.92, totalRevenue: 100, totalMeqs: 0 })).toBe(
      "Revenue per MEQ can't be calculated because no meal equivalents were recorded.",
    );
  });
});
