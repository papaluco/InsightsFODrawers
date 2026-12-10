import { describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import { buildGoalStatement } from './goalStatement';
import { getGoalTimingLabel } from './goalTiming';
import { formatGoalAmount, formatGoalDateRange, formatGoalRange, formatGoalTarget, formatGoalValue, formatNeeded } from './goalFormat';

const goal = (id: string) => {
  const found = MOCK_GOALS.find(g => g.id === id);
  if (!found) throw new Error(id);
  return found;
};

describe('buildGoalStatement', () => {
  const expected: Record<string, string> = {
    G1: 'Increase Lunch participation from 29.4% to at least 30% during May 3–28, 2027 across All Sites',
    G2: 'Increase Lunch participation to at least 60% in at least 80% of months during Aug 17, 2026 – May 28, 2027 at each site in Selected Elementary Sites',
    G3: 'Keep Lunch participation at or above 60% in at least 80% of months during Aug 17, 2026 – May 28, 2027 across Selected Elementary Sites',
    G4: 'Increase Revenue from $940 to at least $1,000 per week in at least 80% of weeks during Aug 17 – Dec 18, 2026 at Roosevelt High',
    G5: 'Increase A La Carte from $462 to at least $500 per week in at least 80% of weeks during Aug 17 – Nov 6, 2026 at Adams Middle',
    G6: 'Reduce Waste from 8.6% to at most 8% during Oct 1–30, 2026 across Middle Sites',
    G7: 'Increase Meals per Labor Hour (MPLH) from 15.80 to at least 16.00 every month during Aug 17 – Nov 30, 2026 at Hamilton High',
    G8: 'Increase Breakfast participation from 28.2% to at least 29.5% during Nov 2, 2026 – Jan 29, 2027 across Elementary Sites',
    G9: 'Increase Revenue from $47,320 to at least $50,000 during Jan 4 – May 28, 2027 at Jackson Middle',
    G10: 'Reduce Inventory Value from $28,400 to at most $25,000 on Dec 18, 2026 at District Central Office',
    G11: 'Bring Inventory Turnover Rate from 15.2 days to within 10–14 days every month during Aug 17 – Dec 18, 2026 at District Central Office',
    G12: 'Reduce Eligible Not Participating (ENP) during Aug 17, 2026 – May 28, 2027 across High Sites',
    G13: 'Increase Snack participation from 13.8% to at least 15% every month during Aug 17, 2026 – May 28, 2027 at Child Care Sites',
    G14: 'Increase Meals from 1,174,880 to at least 1,200,000 during Aug 18, 2025 – May 29, 2026 across All Sites',
    G15: 'Increase Lunch participation to at least 55% in at least 80% of months during Aug 18, 2025 – May 29, 2026 at each site in Selected High Sites',
    G16: 'Increase Lunch participation to at least 31% during May 1–26, 2028 across All Sites',
    G17: 'Increase Meal Equivalents (MEQs) from 1,960 to at least 2,000 every week during Nov 2, 2026 – Jan 29, 2027 at Garfield Elementary',
  };

  for (const [id, statement] of Object.entries(expected)) {
    it(id, () => expect(buildGoalStatement(goal(id).definition)).toBe(statement));
  }

  it('never says "per week every week" (Phase 10 review)', () => {
    for (const g of MOCK_GOALS) expect(buildGoalStatement(g.definition)).not.toMatch(/per (day|week|month|quarter|semester) every /);
    const g4 = goal('G4').definition;
    const every = { ...g4, pattern: { kind: 'recurring' as const, cadence: 'weekly' as const, successRequirement: { kind: 'everyInterval' as const } } };
    expect(buildGoalStatement(every)).toBe('Increase Revenue from $940 to at least $1,000 every week during Aug 17 – Dec 18, 2026 at Roosevelt High');
    expect(buildGoalStatement(g4)).toContain('at least $1,000 per week in at least 80% of weeks');
  });

  it('grows as answers are given (guided setup)', () => {
    const empty = { kpi: null, measure: null, target: null, pattern: null, sites: null, scope: null, dates: null, baseline: null };
    expect(buildGoalStatement(empty)).toBe('');
    expect(buildGoalStatement({ ...empty, kpi: 'Lunch' })).toBe('Lunch participation');
    const g1 = goal('G1').definition;
    expect(buildGoalStatement({ ...empty, kpi: 'Lunch', sites: g1.sites, scope: 'combined' })).toBe('Lunch participation across All Sites');
  });
});

describe('getGoalTimingLabel (DEMO_TODAY = Dec 9, 2026)', () => {
  const expected: Record<string, string | null> = {
    G1: '170 days remaining',
    G2: '170 days remaining',
    G3: '170 days remaining',
    G4: '9 days remaining',
    G5: 'Ended Nov 6, 2026',
    G6: 'Ended Oct 30, 2026',
    G7: 'Ended Nov 30, 2026',
    G8: '51 days remaining',
    G9: 'Starts in 26 days',
    G10: '9 days remaining',
    G11: '9 days remaining',
    G12: null,
    G13: 'Cancelled Oct 15, 2026',
    G14: 'Ended May 29, 2026',
    G15: 'Ended May 29, 2026',
    G16: 'Starts in 250 days',
    G17: '51 days remaining',
  };

  for (const [id, label] of Object.entries(expected)) {
    it(id, () => expect(getGoalTimingLabel(goal(id))).toBe(label));
  }

  it('says "Ends today" on the last day and uses singular day', () => {
    expect(getGoalTimingLabel(goal('G4'), '2026-12-18')).toBe('Ends today');
    expect(getGoalTimingLabel(goal('G4'), '2026-12-17')).toBe('1 day remaining');
    expect(getGoalTimingLabel(goal('G9'), '2027-01-03')).toBe('Starts in 1 day');
  });
});

describe('goal formatting', () => {
  it('formats values in their units', () => {
    expect(formatGoalValue(29.4, 'percent')).toBe('29.4%');
    expect(formatGoalValue(30, 'percent')).toBe('30.0%');
    expect(formatGoalTarget(30, 'percent')).toBe('30%');
    expect(formatGoalRange(10, 14, 'days')).toBe('10–14 days');
    expect(formatGoalAmount(-0.4, 'percent')).toBe('0.4 pts');
    expect(formatGoalValue(1850, 'dollars')).toBe('$1,850');
    expect(formatGoalValue(1236410, 'count')).toBe('1,236,410');
    expect(formatGoalValue(16, 'mplh')).toBe('16.00');
    expect(formatGoalValue(12.1, 'days')).toBe('12.1 days');
    expect(formatNeeded(10, 12)).toBe('10 of 12 needed');
  });

  it('formats date ranges compactly', () => {
    expect(formatGoalDateRange('2027-05-03', '2027-05-28')).toBe('May 3–28, 2027');
    expect(formatGoalDateRange('2026-08-17', '2026-12-18')).toBe('Aug 17 – Dec 18, 2026');
    expect(formatGoalDateRange('2026-08-17', '2027-05-28')).toBe('Aug 17, 2026 – May 28, 2027');
  });
});
