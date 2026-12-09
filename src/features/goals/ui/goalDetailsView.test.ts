import { describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal } from '../types';
import {
  DEFAULT_INDIVIDUAL_SORT,
  formatContribution,
  formatSignedAmount,
  getContributionBarWidths,
  getDataAsOfText,
  getDataStatusNote,
  getDefaultIntervalSiteId,
  getDefinitionAnswers,
  getIndividualTableRows,
  getIntervalTableRows,
  getMeasurementWindowText,
  getStillNeededCell,
  getSummaryTiles,
  isContributionFavorable,
  nextIndividualSort,
  sortIndividualRows,
  splitIntervalRows,
} from './goalDetailsView';

const goal = (id: string): Goal => {
  const g = MOCK_GOALS.find(x => x.id === id);
  if (!g) throw new Error(id);
  return g;
};
const tiles = (id: string) => getSummaryTiles(goal(id)).map(t => `${t.label}: ${t.value}${t.detail ? ` (${t.detail})` : ''}`);

describe('summary tiles by variant', () => {
  it('recurring, running (G4)', () => {
    expect(tiles('G4')).toEqual(['Weeks met: 13 of 15 (87%) (1 awaiting data)', 'More needed: 2 (3 weeks left)', 'Requirement: 80% · 15 of 18 weeks', 'Timing: 9 days left']);
  });
  it('recurring, every interval, no awaiting data (G17)', () => {
    expect(tiles('G17')).toEqual(['Weeks met: 5 of 5 (100%)', 'More needed: All 6 remaining', 'Requirement: Every week · 11 weeks', 'Timing: 51 days left']);
  });
  it('recurring, completed (G5) and cancelled (G13)', () => {
    expect(tiles('G5')).toEqual(['Weeks met: 8 of 10 (80%) (2 awaiting data)', 'Requirement: 80% · 10 of 12 weeks', 'Outcome: Unable to evaluate (Ended Nov 6, 2026)']);
    expect(tiles('G13')).toEqual(['Months met: 1 of 2 (50%)', 'Requirement: Every month · 10 months', 'Outcome: Cancelled (Oct 15, 2026)']);
  });
  it('final rate, open (G8) and completed (G6)', () => {
    const g8 = getSummaryTiles(goal('G8'));
    // The gap sits under the Target tile; Current shows the value, Partial and "through" only.
    expect(g8[0]).toEqual({ label: 'Current', value: '29.1%', partial: true, detail: 'through Dec 8' });
    expect(g8[1]).toMatchObject({ label: 'Target', value: '≥ 29.5%', detail: '0.4 pts short of target', tone: 'unfavorable' });
    expect(tiles('G8').slice(2)).toEqual(['Baseline: 28.2% (Nov 2025 – Jan 2026)', 'Timing: 51 days left']);
    expect(tiles('G6')).toEqual(['Result: 7.1%', 'Target: ≤ 8% (Beat target by 0.9 pts)', 'Baseline: 8.6% (Oct 2025)', 'Outcome: Achieved (Ended Oct 30, 2026)']);
  });
  it('before the window (G1, G9) and cumulative total (G14)', () => {
    expect(tiles('G1')).toEqual(['Measurement starts: May 3, 2027', 'Target: ≥ 30%', 'Baseline: 29.4% (SY 2025–26)', 'Timing: 170 days left']);
    expect(tiles('G9')[0]).toBe('Measurement starts: Jan 4, 2027');
    expect(tiles('G9')[3]).toBe('Timing: Starts in 26 days');
    expect(tiles('G14')[0]).toBe('Result: 1,236,410 (Target reached)');
  });
  it('endpoint (G10)', () => {
    expect(tiles('G10')).toEqual(['Latest snapshot: $26,850 (Nov 30)', 'Limit: ≤ $25,000', 'Gap: $1,850 over limit', 'Measured on: Dec 18, 2026 (9 days remaining)']);
  });
  it('individual, running (G2) and completed (G15)', () => {
    expect(tiles('G2')).toEqual(['Sites meeting: 3 of 5', 'Can no longer meet: 1', 'Requirement: 8 of 10 months (per site)', 'Timing: 170 days left']);
    expect(tiles('G15')).toEqual(['Sites met: 2 of 3', 'Requirement: 8 of 10 months (per site)', 'Outcome: Not achieved (Ended May 29, 2026)']);
  });
  it('range (G11) and draft (G12)', () => {
    expect(tiles('G11')[0]).toBe('Latest: 11.8 days (Nov 2026 · Inside band)');
    expect(tiles('G11')[1]).toBe('Band: 10–14 days');
    expect(tiles('G12')).toEqual(['Status: Draft', 'Setup: 2 items missing (Measurement pattern, Target)', 'Planned dates: Aug 17, 2026 – May 28, 2027']);
    expect(getSummaryTiles(goal('G16'))[1]).toEqual({ label: 'Setup', value: 'Ready to activate', tone: 'favorable' });
  });
  it('every goal gets 3 or 4 tiles', () => {
    for (const g of MOCK_GOALS) expect(getSummaryTiles(g).length, g.id).toBeGreaterThanOrEqual(3);
    for (const g of MOCK_GOALS) expect(getSummaryTiles(g).length, g.id).toBeLessThanOrEqual(4);
  });
});

describe('summary notes', () => {
  it('measurement window for final goals only', () => {
    expect(getMeasurementWindowText(goal('G1'))).toBe('Measurement window: May 3–28, 2027');
    expect(getMeasurementWindowText(goal('G10'))).toBeNull(); // already in the tiles
    expect(getMeasurementWindowText(goal('G4'))).toBeNull();
  });
  it('data as of, and the Awaiting Data / Unable to Evaluate note when relevant', () => {
    expect(getDataAsOfText(goal('G4'))).toBe('Data as of Dec 9, 2026, 5:30 AM');
    expect(getDataAsOfText(goal('G12'))).toBeNull();
    expect(getDataStatusNote(goal('G4'))).toMatch(/^Awaiting Data:/);
    expect(getDataStatusNote(goal('G5'))).toMatch(/Unable to Evaluate:/);
    expect(getDataStatusNote(goal('G3'))).toBeNull();
  });
});

describe('definition answers', () => {
  it('asks the scope question only for multi-site goals, and the frequency only for recurring goals', () => {
    expect(getDefinitionAnswers(goal('G4')).map(a => a.question)).not.toContain('How should the sites be measured?');
    expect(getDefinitionAnswers(goal('G1')).map(a => a.question)).not.toContain('How often must it be met?');
    expect(getDefinitionAnswers(goal('G2')).map(a => a.question)).toEqual([
      'What are you measuring?',
      'Which sites?',
      'How should the sites be measured?',
      'When does the goal run?',
      'How is success measured?',
      "What's the target?",
      'How often must it be met?',
      "What's the starting point?",
      'Why is this goal important?',
    ]);
  });
  it('words the answers in plain language', () => {
    const g4 = Object.fromEntries(getDefinitionAnswers(goal('G4')).map(a => [a.question, a.answer]));
    expect(g4["What's the target?"]).toBe('At least $1,000 per week');
    expect(g4['How often must it be met?']).toBe('At least 80% of weeks');
    expect(g4["What's the starting point?"]).toBe('$940 per week (same weeks, SY 2025–26)');
  });
  it('names the measure only when it adds to the KPI name', () => {
    const measuring = (id: string) => getDefinitionAnswers(goal(id))[0].answer;
    expect(measuring('G2')).toBe('Lunch: Participation rate (%)');
    expect(measuring('G6')).toBe('Waste (% of food cost)');
    expect(measuring('G17')).toBe('Meal Equivalents (MEQs)');
    expect(measuring('G7')).toBe('Meals per Labor Hour (MPLH)');
  });
  it('drafts show Not set for missing answers (G12)', () => {
    const missing = getDefinitionAnswers(goal('G12')).filter(a => a.missing).map(a => a.question);
    expect(missing).toEqual(['How is success measured?', "What's the target?", "What's the starting point?"]);
  });
});

describe('individual sites table', () => {
  it('defaults to status, worst first; one column sorted at a time', () => {
    const rows = sortIndividualRows(getIndividualTableRows(goal('G2')), DEFAULT_INDIVIDUAL_SORT);
    expect(rows.map(r => r.achievement)).toEqual(['cannotMeet', 'belowStillAchievable', 'meeting', 'meeting', 'meeting']);
    expect(rows[0].latest).toEqual({ actual: 59.3, label: 'Nov 2026' });
    expect(nextIndividualSort(DEFAULT_INDIVIDUAL_SORT, 'status')).toEqual({ key: 'status', direction: 'desc' });
    expect(nextIndividualSort(DEFAULT_INDIVIDUAL_SORT, 'site')).toEqual({ key: 'site', direction: 'asc' });
  });
  it('default interval site: first that can no longer meet, or did not meet', () => {
    expect(getDefaultIntervalSiteId(goal('G2'))).toBe(5); // Franklin Elementary
    expect(getDefaultIntervalSiteId(goal('G15'))).toBe(14); // Hamilton High
  });
});

describe('combined breakdown', () => {
  it('formats signed differences and contributions', () => {
    expect(formatSignedAmount(1.4, 'percent')).toBe('+1.4 pts');
    expect(formatSignedAmount(-0.6, 'percent')).toBe('−0.6 pts');
    expect(formatContribution(-0.91, 'percent')).toBe('−0.91 pts');
  });
  it('favorable direction depends on the condition', () => {
    expect(isContributionFavorable(0.28, { kind: 'atLeast', value: 60 })).toBe(true);
    expect(isContributionFavorable(-0.3, { kind: 'atMost', value: 8 })).toBe(true);
  });
  it('bar widths scale to the largest contribution', () => {
    const b = goal('G3').results.siteBreakdown;
    if (b?.kind !== 'combined') throw new Error('G3');
    const widths = getContributionBarWidths(b.periods.find(p => p.id === '2026-10')!.rows);
    expect(widths.get(5)).toBe(100); // Franklin, the largest
    expect(widths.get(3)!).toBeLessThan(100);
  });
  it('contributions sum to the group difference in every period (within rounding)', () => {
    for (const g of MOCK_GOALS) {
      const b = g.results.siteBreakdown;
      if (b?.kind !== 'combined') continue;
      for (const p of b.periods) {
        if (p.rows.some(r => r.contributionToGap === null)) continue;
        const sum = p.rows.reduce((s, r) => s + (r.contributionToGap as number), 0);
        expect(Math.abs(sum - (p.groupActual - p.target)), `${g.id} ${p.id}`).toBeLessThanOrEqual(0.05 + p.rows.length * 0.005 + 1e-9);
      }
    }
  });
});

describe('interval table rows', () => {
  it('prorated tag, data status only when it matters, excluded rows', () => {
    const g17 = goal('G17');
    const rows = getIntervalTableRows(g17, g17.results.intervals!);
    expect(rows.find(r => r.key === '2026-11-23')).toMatchObject({
      target: '≥ 800',
      proratedTag: 'Prorated · 2 of 5 days',
      proratedNote: 'Target adjusted for 2 of 5 operating days',
      actual: '845',
      resultLabel: 'Met',
      secondary: null,
    });
    expect(rows.find(r => r.key === '2026-12-21')).toMatchObject({ target: '—', resultLabel: 'Excluded — no operating days', secondary: null });
    expect(rows.find(r => r.key === '2026-12-07')).toMatchObject({ resultLabel: 'In progress', secondary: 'Partial data' });
    const g4 = goal('G4');
    expect(getIntervalTableRows(g4, g4.results.intervals!).find(r => r.key === '2026-11-30')).toMatchObject({ resultLabel: 'Awaiting Data', secondary: 'Sales data not received' });
  });

  it('shows the 6 most recent completed intervals and the one in progress; earlier and pending are hidden', () => {
    const g4 = goal('G4');
    const split = splitIntervalRows(getIntervalTableRows(g4, g4.results.intervals!));
    expect(split.earlierCount).toBe(10);
    expect(split.recent.map(r => r.key)).toEqual(['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']);
    expect(split.pendingCount).toBe(1);
    const g17 = goal('G17');
    const s17 = splitIntervalRows(getIntervalTableRows(g17, g17.results.intervals!));
    expect([s17.earlierCount, s17.recent.length, s17.pendingCount, s17.upcomingExcludedCount]).toEqual([0, 6, 5, 2]);
  });

  it("individual sites: Can't reach with the numbers on hover", () => {
    const b = goal('G2').results.siteBreakdown;
    if (b?.kind !== 'individual') throw new Error('G2');
    expect(getStillNeededCell(b.rows.find(r => r.siteId === 5)!, 'month')).toEqual({ text: "Can't reach", title: '7 needed, 6 months left' });
    expect(getStillNeededCell(b.rows.find(r => r.siteId === 3)!, 'month')).toEqual({ text: '5', title: null });
  });
});
