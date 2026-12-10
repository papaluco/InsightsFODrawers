import { describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal, IntervalResult } from '../types';
import {
  getBaselineText,
  getCannotMeetLine,
  getCardActions,
  getCardVariant,
  getGapText,
  getIntervalsLeft,
  getRangeGapText,
  getRequirementLine,
  getIndividualHeadline,
  getIntervalTooltip,
  getRangeLine,
  getRecurringLines,
  getRevisionNote,
  getScaleDomain,
  getScopeLine,
  getUnableToEvaluateNote,
  INTERVAL_STRIP_MAX,
  PROGRESS_FOR_VARIANT,
  scalePosition,
  shouldShowIntervalStrip,
  type CardVariant,
} from './goalCardView';

const goal = (id: string): Goal => {
  const g = MOCK_GOALS.find(x => x.id === id);
  if (!g) throw new Error(id);
  return g;
};

describe('getCardVariant', () => {
  const expected: Record<string, CardVariant> = {
    G1: 'finalRateBeforeWindow',
    G2: 'recurringIndividual',
    G3: 'recurring',
    G4: 'recurring',
    G5: 'recurring',
    G6: 'finalRate',
    G7: 'recurring',
    G8: 'finalRate',
    G9: 'finalTotal',
    G10: 'finalEndpoint',
    G11: 'range',
    G12: 'draft',
    G13: 'recurring',
    G14: 'finalTotal',
    G15: 'recurringIndividual',
    G16: 'draft',
    G17: 'recurring',
  };

  for (const [id, variant] of Object.entries(expected)) {
    it(`${id} → ${variant}`, () => expect(getCardVariant(goal(id))).toBe(variant));
  }

  it('agrees with the progress data shape for every goal', () => {
    for (const g of MOCK_GOALS) expect(g.results.progress.variant, g.id).toBe(PROGRESS_FOR_VARIANT[getCardVariant(g)]);
  });

  it('G1 switches to the rate variant once its window opens', () => {
    expect(getCardVariant(goal('G1'), '2027-05-03')).toBe('finalRate');
  });
});

describe('gap text (direction-neutral)', () => {
  it('met: beat target, for At least and At most', () => {
    expect(getGapText(0.9, { kind: 'atLeast', value: 30 }, 'percent')).toEqual({ text: 'Beat target by 0.9 pts', favorable: true });
    expect(getGapText(-0.9, { kind: 'atMost', value: 8 }, 'percent')).toEqual({ text: 'Beat target by 0.9 pts', favorable: true });
    expect(getGapText(140, { kind: 'atLeast', value: 1000 }, 'dollars')).toEqual({ text: 'Beat target by $140', favorable: true });
  });
  it('not met: short of target (At least), over limit (At most)', () => {
    expect(getGapText(-0.4, { kind: 'atLeast', value: 29.5 }, 'percent')).toEqual({ text: '0.4 pts short of target', favorable: false });
    expect(getGapText(-2100, { kind: 'atLeast', value: 50000 }, 'dollars')).toEqual({ text: '$2,100 short of target', favorable: false });
    expect(getGapText(1850, { kind: 'atMost', value: 25000 }, 'dollars')).toEqual({ text: '$1,850 over limit', favorable: false });
  });
  it('zero is on target; no actual means no gap; ranges use the band wording', () => {
    expect(getGapText(0, { kind: 'atLeast', value: 30 }, 'percent')).toEqual({ text: 'On target', favorable: true });
    expect(getGapText(null, { kind: 'atLeast', value: 30 }, 'percent')).toBeNull();
    expect(getRangeGapText(11.8, 10, 14, 'days')).toEqual({ text: 'Inside band', favorable: true });
    expect(getRangeGapText(15.2, 10, 14, 'days')).toEqual({ text: '1.2 days above band', favorable: false });
    expect(getRangeGapText(9.2, 10, 14, 'days')).toEqual({ text: '0.8 days below band', favorable: false });
  });
});

describe('recurring text', () => {
  const recurring = (id: string) => {
    const p = goal(id).results.progress;
    if (p.variant !== 'recurring' && p.variant !== 'range') throw new Error(id);
    return p.recurring;
  };
  it('evaluated and awaiting lines', () => {
    expect(getRecurringLines(recurring('G4'))).toEqual({ evaluated: '13 of 15 evaluated weeks met · 87%', awaiting: '1 awaiting data' });
    expect(getRecurringLines(recurring('G17'))).toEqual({ evaluated: '5 of 5 evaluated weeks met · 100%', awaiting: null });
  });
  it('weeks left = eligible intervals not yet evaluated (awaiting data, in progress, pending)', () => {
    expect(getIntervalsLeft(recurring('G4'))).toBe(3); // 1 awaiting + 1 in progress + 1 pending
    expect(getIntervalsLeft(recurring('G3'))).toBe(6); // Dec in progress + Jan–May pending
    expect(getIntervalsLeft(recurring('G17'))).toBe(6); // excluded weeks are not eligible
  });
  it('requirement line replaces "X of Y needed"', () => {
    expect(getRequirementLine(goal('G4'))?.text).toBe('2 more successful weeks needed · 3 weeks left');
    expect(getRequirementLine(goal('G3'))?.text).toBe('5 more successful months needed · 6 months left');
    expect(getRequirementLine(goal('G17'))?.text).toBe('Every week must meet the target');
    expect(getRequirementLine(goal('G11'))?.text).toBe('Every month must meet the target');
    expect(getRequirementLine(goal('G2'))?.text).toBe('Each site needs 8 of 10 months');
    for (const id of ['G5', 'G7', 'G13', 'G15']) expect(getRequirementLine(goal(id)), id).toBeNull();
  });
  it('G11 range line', () => {
    const g = goal('G11');
    expect(getRangeLine(g.definition.target!, g.definition.pattern, recurring('G11'), 'days')).toBe('Within 10–14 days every month · 4 of 4 met');
  });
  it('individual headlines and the cannot-meet line', () => {
    expect(getIndividualHeadline(3, 5, 'active')).toBe('3 of 5 sites meeting requirement so far');
    expect(getIndividualHeadline(2, 3, 'notAchieved')).toBe('2 of 3 sites met the requirement');
    expect(getCannotMeetLine(1)).toBe('1 site can no longer meet it');
    expect(getCannotMeetLine(0)).toBeNull();
  });
  it('Unable to Evaluate note (G5)', () => {
    expect(getUnableToEvaluateNote(goal('G5'))).toBe('2 weeks are still missing data. 10 met weeks are needed, so the missing weeks could change the outcome.');
  });
});

describe('interval strip', () => {
  const weeks = (n: number): IntervalResult[] => Array.from({ length: n }, () => (goal('G4').results.intervals as IntervalResult[])[0]);
  it(`shows up to ${INTERVAL_STRIP_MAX} intervals and collapses above that`, () => {
    expect(shouldShowIntervalStrip(weeks(18))).toBe(true);
    expect(shouldShowIntervalStrip(weeks(26))).toBe(true);
    expect(shouldShowIntervalStrip(weeks(27))).toBe(false);
    expect(shouldShowIntervalStrip([])).toBe(false);
    expect(shouldShowIntervalStrip(null)).toBe(false);
  });
  it('tooltips carry dates, actual vs target and proration', () => {
    const thanksgiving = (goal('G4').results.intervals as IntervalResult[]).find(i => i.start === '2026-11-23')!;
    expect(getIntervalTooltip(thanksgiving, 'dollars', 'atLeast')).toBe('Week of Nov 23 · Nov 23–27, 2026 · Met: $455 vs ≥ $400 · Prorated (2 operating days)');
    const excluded = (goal('G17').results.intervals as IntervalResult[]).find(i => i.result === 'excluded')!;
    expect(getIntervalTooltip(excluded, 'count', 'atLeast')).toBe('Week of Dec 21 · Dec 21–25, 2026 · Excluded — no operating days');
  });
});

describe('card text', () => {
  it('baselines, with no nested parentheses for any goal', () => {
    expect(getBaselineText(goal('G1'))).toBe('Baseline 29.4% (SY 2025–26)');
    expect(getBaselineText(goal('G17'))).toBe('Baseline 1,960 per week (same weeks, SY 2025–26)');
    expect(getBaselineText(goal('G10'))).toBe('Baseline $28,400 (May 29, 2026, end of SY 2025–26)');
    for (const g of MOCK_GOALS) expect(getBaselineText(g), g.id).not.toMatch(/\([^)]*\(/);
    expect(getBaselineText(goal('G16'))).toBe('Baseline unavailable');
    expect(getBaselineText(goal('G2'))).toBe('Baselines 57.2%–63.1% by site (SY 2025–26)');
    expect(getBaselineText(goal('G12'))).toBe('Baseline not set');
  });
  it('scope lines omit Individual/Combined for one site', () => {
    expect(getScopeLine(goal('G1'))).toBe('All Sites · 18 sites · Combined');
    expect(getScopeLine(goal('G2'))).toBe('Selected Elementary Sites · 5 sites · Individual');
    expect(getScopeLine(goal('G4'))).toBe('Roosevelt High · 1 site');
  });
  it('revision note (G8)', () => {
    expect(getRevisionNote(goal('G8'))).toBe('Target changed from ≥ 30% to ≥ 29.5% on Dec 1, 2026. Results use the revised target.');
    expect(getRevisionNote(goal('G1'))).toBeNull();
  });
  it('actions: Edit and Cancel only while Draft, Scheduled or Active', () => {
    expect(getCardActions(goal('G4'))).toEqual(['view', 'edit', 'clone', 'cancel']);
    expect(getCardActions(goal('G12'))).toEqual(['view', 'edit', 'clone', 'cancel']);
    expect(getCardActions(goal('G6'))).toEqual(['view', 'clone']);
    expect(getCardActions(goal('G13'))).toEqual(['view', 'clone']);
  });
  it('scale keeps every value off the edges', () => {
    const d = getScaleDomain([28.2, 29.5, 29.1]);
    for (const v of [28.2, 29.5, 29.1]) {
      expect(scalePosition(v, d)).toBeGreaterThan(5);
      expect(scalePosition(v, d)).toBeLessThan(95);
    }
  });
});
