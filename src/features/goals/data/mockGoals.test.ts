/**
 * Checks that the precomputed Goals mock data agrees with itself and with the spec's
 * card numbers (goals spec §3). These are consistency checks on hardcoded data, not an engine.
 */

import { describe, expect, it } from 'vitest';
import { getSiteById } from '../../../data/siteRegistry';
import type { Goal, IntervalResult, IntervalResultStatus, RecurringSummary } from '../types';
import { MOCK_GOALS } from './mockGoals';

const goal = (id: string): Goal => {
  const found = MOCK_GOALS.find(g => g.id === id);
  if (!found) throw new Error(`No mock goal ${id}`);
  return found;
};

const count = (intervals: IntervalResult[], result: IntervalResultStatus) => intervals.filter(i => i.result === result).length;

function recurringOf(g: Goal): RecurringSummary {
  const p = g.results.progress;
  if (p.variant === 'recurring' || p.variant === 'range') return p.recurring;
  throw new Error(`${g.id} has no recurring summary`);
}

/** Every string anywhere in a value. */
function allStrings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(allStrings);
  return [];
}

describe('Goals mock catalog', () => {
  it('has the 17 catalog goals, split by school year', () => {
    expect(MOCK_GOALS.map(g => g.id).sort()).toEqual(Array.from({ length: 17 }, (_, i) => `G${i + 1}`).sort());
    const byYear = (y: number) => MOCK_GOALS.filter(g => g.definition.schoolYear === y).map(g => g.id);
    expect(byYear(2026)).toHaveLength(14);
    expect(byYear(2025)).toEqual(['G14', 'G15']);
    expect(byYear(2027)).toEqual(['G16']);
  });

  it('uses real demo sites and keeps site IDs in step with the label scope', () => {
    for (const g of MOCK_GOALS) {
      for (const id of g.definition.sites.siteIds) expect(getSiteById(id), `${g.id} site ${id}`).toBeDefined();
      if (g.definition.sites.siteIds.length === 1) expect(g.definition.scope, `${g.id} single site has no scope`).toBeNull();
    }
  });

  it('says Sites, never schools, in any text (school year is fine)', () => {
    for (const g of MOCK_GOALS) {
      for (const text of allStrings(g)) expect(text, g.id).not.toMatch(/\bschools?\b(?! year)/i);
    }
  });

  it('keeps recurring summaries consistent with their intervals', () => {
    for (const g of MOCK_GOALS) {
      if (!g.results.intervals) continue;
      const r = recurringOf(g);
      const intervals = g.results.intervals;
      expect(count(intervals, 'met'), `${g.id} met`).toBe(r.metCount);
      expect(count(intervals, 'notMet'), `${g.id} notMet`).toBe(r.notMetCount);
      expect(count(intervals, 'awaitingData'), `${g.id} awaiting`).toBe(r.awaitingDataCount);
      expect(r.evaluatedCount, `${g.id} evaluated`).toBe(r.metCount + r.notMetCount);
      expect(r.achievedPercent, `${g.id} achieved %`).toBe(Math.round((r.metCount / r.evaluatedCount) * 100));
      expect(r.requiredCount, `${g.id} required`).toBe(Math.ceil((r.eligibleCount * r.requiredPercent) / 100));
      if (g.state !== 'cancelled') {
        expect(intervals.filter(i => i.result !== 'excluded'), `${g.id} one interval per eligible`).toHaveLength(r.eligibleCount);
        expect(count(intervals, 'inProgress') + count(intervals, 'pending'), `${g.id} remaining`).toBe(r.remainingCount);
      }
      // Every met / not met interval agrees with its actual and target.
      for (const i of intervals.filter(x => x.result === 'met' || x.result === 'notMet')) {
        const actual = i.actual as number;
        const meets = i.target.kind === 'value' ? (g.definition.target?.kind === 'atMost' ? actual <= i.target.value : actual >= i.target.value) : actual >= i.target.min && actual <= i.target.max;
        expect(meets ? 'met' : 'notMet', `${g.id} ${i.label}`).toBe(i.result);
      }
    }
  });

  it('G4: 16 completed weeks = 13 met + 2 not met + 1 awaiting data, prorated short weeks', () => {
    const intervals = goal('G4').results.intervals as IntervalResult[];
    const completed = intervals.filter(i => i.end < '2026-12-07');
    expect(completed).toHaveLength(16);
    expect([count(completed, 'met'), count(completed, 'notMet'), count(completed, 'awaitingData')]).toEqual([13, 2, 1]);
    expect(intervals.find(i => i.start === '2026-11-30')?.result).toBe('awaitingData');
    expect(intervals.find(i => i.start === '2026-12-07')?.result).toBe('inProgress');
    expect(intervals.find(i => i.start === '2026-12-14')?.result).toBe('pending');
    const labor = intervals.find(i => i.start === '2026-09-07');
    expect(labor).toMatchObject({ isProrated: true, operatingDays: 4, target: { kind: 'value', value: 800 } });
    const thanksgiving = intervals.find(i => i.start === '2026-11-23');
    expect(thanksgiving).toMatchObject({ isProrated: true, operatingDays: 2, actual: 455, target: { kind: 'value', value: 400 }, result: 'met' });
    expect(recurringOf(goal('G4'))).toMatchObject({ eligibleCount: 18, requiredCount: 15, evaluatedCount: 15, achievedPercent: 87 });
  });

  it('G17: 11 eligible weeks (2 excluded for winter break), every week required, 5 of 5 met', () => {
    const g = goal('G17');
    const intervals = g.results.intervals as IntervalResult[];
    expect(intervals).toHaveLength(13);
    const excluded = intervals.filter(i => i.result === 'excluded');
    expect(excluded.map(i => i.start)).toEqual(['2026-12-21', '2026-12-28']);
    for (const i of excluded) expect(i).toMatchObject({ operatingDays: 0, actual: null });
    expect(intervals.find(i => i.start === '2026-11-23')).toMatchObject({ isProrated: true, operatingDays: 2, actual: 845, target: { kind: 'value', value: 800 } });
    expect(intervals.find(i => i.start === '2026-12-07')?.result).toBe('inProgress');
    expect(count(intervals, 'pending')).toBe(5);
    expect(recurringOf(g)).toMatchObject({ eligibleCount: 11, requiredCount: 11, metCount: 5, evaluatedCount: 5, remainingCount: 6, stillNeededCount: 6 });
    expect(g.definition.scope).toBeNull();
  });

  it('carries "needed" counts: G5 10 of 12, G4 15 of 18, and per site for individual goals', () => {
    expect(recurringOf(goal('G5'))).toMatchObject({ requiredCount: 10, eligibleCount: 12 });
    expect(recurringOf(goal('G4'))).toMatchObject({ requiredCount: 15, eligibleCount: 18 });
    for (const id of ['G2', 'G15']) {
      const b = goal(id).results.siteBreakdown;
      if (b?.kind !== 'individual') throw new Error(id);
      for (const row of b.rows) expect([row.requiredCount, row.eligibleCount], `${id} site ${row.siteId}`).toEqual([8, 10]);
    }
  });

  it('G5: 8 met of 10 evaluated, 2 awaiting data, 10 needed: the missing weeks could change the outcome', () => {
    const r = recurringOf(goal('G5'));
    expect(r).toMatchObject({ eligibleCount: 12, metCount: 8, evaluatedCount: 10, awaitingDataCount: 2, requiredCount: 10 });
    expect(r.metCount + r.awaitingDataCount).toBeGreaterThanOrEqual(r.requiredCount);
    expect(r.metCount).toBeLessThan(r.requiredCount);
  });

  it('G2 site series agree with the site rows and the card', () => {
    const g = goal('G2');
    const series = g.results.siteSeries ?? [];
    const breakdown = g.results.siteBreakdown;
    if (breakdown?.kind !== 'individual') throw new Error('G2 needs an individual breakdown');
    for (const row of breakdown.rows) {
      const s = series.find(x => x.siteId === row.siteId);
      if (!s) throw new Error(`G2 has no series for site ${row.siteId}`);
      expect(count(s.intervals, 'met'), `site ${row.siteId}`).toBe(row.metCount);
      expect(count(s.intervals, 'met') + count(s.intervals, 'notMet')).toBe(row.evaluatedCount);
      const open = count(s.intervals, 'inProgress') + count(s.intervals, 'pending');
      const canReach = row.metCount + open >= row.requiredCount;
      const onTrack = row.metCount / row.evaluatedCount >= 0.8;
      const expected = !canReach ? 'cannotMeet' : onTrack ? 'meeting' : 'belowStillAchievable';
      expect(row.achievement, `site ${row.siteId}`).toBe(expected);
    }
    const p = g.results.progress;
    if (p.variant !== 'recurringIndividual') throw new Error('G2 progress variant');
    expect(p.sitesMeetingCount).toBe(breakdown.rows.filter(r => r.achievement === 'meeting').length);
    expect(p.sitesCannotMeetCount).toBe(breakdown.rows.filter(r => r.achievement === 'cannotMeet').length);
    expect([p.sitesMeetingCount, p.sitesCannotMeetCount, p.siteCount]).toEqual([3, 1, 5]);
  });

  it('G3 combined months are the G2 site months weighted by eligible students', () => {
    const students: Record<number, number> = { 1: 420, 2: 380, 3: 210, 4: 450, 5: 640 };
    const total = Object.values(students).reduce((a, b) => a + b, 0);
    const g2 = goal('G2').results.siteSeries ?? [];
    const g3 = (goal('G3').results.intervals ?? []).slice(0, 4);
    g3.forEach((combined, i) => {
      const weighted = g2.reduce((sum, s) => sum + (s.intervals[i].actual as number) * students[s.siteId], 0) / total;
      expect(Math.round(weighted * 10) / 10, combined.label).toBe(combined.actual);
    });
    expect(recurringOf(goal('G3'))).toMatchObject({ metCount: 3, evaluatedCount: 4, achievedPercent: 75, requiredCount: 8, remainingCount: 6, stillNeededCount: 5 });
  });

  it('combined breakdowns: in every period, shares and gap contributions add up to the group result', () => {
    for (const g of MOCK_GOALS) {
      const b = g.results.siteBreakdown;
      if (b?.kind !== 'combined') continue;
      expect(b.periods.map(p => p.id), `${g.id} default period`).toContain(b.defaultPeriodId);
      for (const period of b.periods) {
        const at = `${g.id} ${period.id}`;
        const shares = period.rows.reduce((sum, r) => sum + r.shareOfGroupPercent, 0);
        expect(Math.abs(shares - 100), `${at} shares`).toBeLessThanOrEqual(0.2);
        const volume = period.rows.reduce((sum, r) => sum + r.volume, 0);
        if (period.rows.every(r => r.contributionToGap !== null)) {
          // Contributions sum to the group's difference from target, within rounding (§10.2): the group shows
          // 1 decimal (±0.05) and each row's contribution 2 decimals (±0.005).
          const contributions = period.rows.reduce((sum, r) => sum + (r.contributionToGap as number), 0);
          const rounding = 0.05 + period.rows.length * 0.005 + 1e-9;
          expect(Math.abs(contributions - (period.groupActual - period.target)), `${at} contributions`).toBeLessThanOrEqual(rounding);
          const weighted = period.rows.reduce((sum, r) => sum + (r.actual as number) * r.volume, 0) / volume;
          expect(Math.round(weighted * 10) / 10, `${at} weighted actual`).toBe(period.groupActual);
        } else {
          expect(period.rows.reduce((sum, r) => sum + (r.actual as number), 0), `${at} total`).toBe(period.groupActual);
        }
      }
    }
  });

  it('G3: goal to date first, then each completed month; group values match the intervals', () => {
    const b = goal('G3').results.siteBreakdown;
    if (b?.kind !== 'combined') throw new Error('G3 breakdown');
    expect(b.defaultPeriodId).toBe('to-date');
    const months = (goal('G3').results.intervals ?? []).filter(i => i.result === 'met' || i.result === 'notMet');
    expect(b.periods.slice(1).map(p => p.groupActual)).toEqual(months.map(m => m.actual));
  });

  it('G3: Franklin contributes most to the October gap, though Monroe has the lowest %', () => {
    const b = goal('G3').results.siteBreakdown;
    if (b?.kind !== 'combined') throw new Error('G3 breakdown');
    const oct = b.periods.find(p => p.id === '2026-10')!;
    const byContribution = [...oct.rows].sort((x, y) => (x.contributionToGap as number) - (y.contributionToGap as number));
    const byActual = [...oct.rows].sort((x, y) => (x.actual as number) - (y.actual as number));
    expect(byContribution[0].siteName).toBe('Franklin Elementary');
    expect(byActual[0].siteName).toBe('Monroe Elementary');
  });

  it('multi-site goals without results say when the breakdown will be available', () => {
    for (const id of ['G1', 'G12', 'G16']) expect(goal(id).results.siteBreakdown?.kind, id).toBe('notYetAvailable');
  });

  it('G14: monthly meals and site totals both add up to 1,236,410', () => {
    const g = goal('G14');
    const monthly = (g.results.trend?.points ?? []).reduce((sum, p) => sum + (p.actual as number), 0);
    expect(monthly).toBe(1236410);
    expect(g.results.progress).toMatchObject({ variant: 'finalTotal', runningTotal: 1236410, remainingToTarget: 0 });
  });

  it('G15: 2 of 3 sites met 8 of 10 months', () => {
    const g = goal('G15');
    const met = (g.results.siteSeries ?? []).map(s => count(s.intervals, 'met'));
    expect(met).toEqual([9, 8, 6]);
    expect(g.results.progress).toMatchObject({ variant: 'recurringIndividual', sitesMeetingCount: 2, siteCount: 3 });
  });

  it('G8 is revised from 30% to 29.5% and keeps the original definition', () => {
    const g = goal('G8');
    expect(g.isRevised).toBe(true);
    expect(g.originalDefinition?.target).toEqual({ kind: 'atLeast', value: 30 });
    expect(g.definition.target).toEqual({ kind: 'atLeast', value: 29.5 });
  });

  it('keeps history newest first', () => {
    for (const g of MOCK_GOALS) {
      const times = g.results.history.map(h => h.at);
      expect(times, g.id).toEqual([...times].sort().reverse());
    }
  });
});
