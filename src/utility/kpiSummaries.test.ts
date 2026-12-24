import { describe, expect, it } from 'vitest';
import { buildRevenuePerMeqSummary } from './kpiSummaries';
import { formatCurrency, formatInteger } from '../components/dashboard/kpi-details/shared/utils/formatting';

// NXT-80220 summary text variants
const text = (args: {
  actual: number | null;
  benchmark: number;
  totalRevenue: number;
  totalMeqs: number;
  studentMealSales?: number;
  studentMealReimbursement?: number;
}) =>
  buildRevenuePerMeqSummary({
    studentMealSales: 0,
    studentMealReimbursement: 0,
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
  it.each([8.92, 6.74, 0])('names the two Student Meals sources (benchmark %s)', (benchmark) => {
    expect(
      text({
        actual: 6.74, benchmark, totalRevenue: 162719.81, totalMeqs: 24140,
        studentMealSales: 100000.5, studentMealReimbursement: 20000.25,
      }),
    ).toMatch(
      / MEQs\. Student Meals revenue of \$120,000\.75 combines \$100,000\.50 in meal sales and \$20,000\.25 in reimbursement\.$/,
    );
  });
  it('leaves the Student Meals sentence out when there is no student meal revenue', () => {
    expect(text({ actual: 6.74, benchmark: 8.92, totalRevenue: 162719.81, totalMeqs: 24140 })).not.toContain('Student Meals');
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
