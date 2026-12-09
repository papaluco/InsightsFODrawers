import { describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal, GoalTrend } from '../types';
import { getTrendChartModel, getTrendHeader } from './goalTrendView';

const goal = (id: string): Goal => {
  const g = MOCK_GOALS.find(x => x.id === id);
  if (!g) throw new Error(id);
  return g;
};

/** Every trend in the mock: the goal's own, or each site's for individual goals. */
function trendsOf(g: Goal): Array<[string, GoalTrend]> {
  if (g.results.siteSeries) return g.results.siteSeries.map(s => [`${g.id} ${s.siteName}`, s.trend]);
  return g.results.trend ? [[g.id, g.results.trend]] : [];
}

describe('trend labels agree with their direction (lower is better for At most)', () => {
  it('improving means the values moved the good way for the target; sentences say Up/Down to match', () => {
    for (const g of MOCK_GOALS) {
      const kind = g.definition.target?.kind;
      for (const [name, t] of trendsOf(g)) {
        if (t.label === 'notEnoughData') {
          expect(t.direction, name).toBeNull();
          continue;
        }
        if (t.label === 'stable') expect(t.direction, name).toBe('flat');
        const goodWay = kind === 'atMost' ? 'down' : 'up';
        if (t.label === 'improving') expect(t.direction, name).toBe(goodWay);
        if (t.label === 'worsening') expect(t.direction, name).not.toBe(goodWay);
        if (t.direction === 'down') expect(t.sentence, name).toMatch(/^Down /);
        if (t.direction === 'up') expect(t.sentence, name).toMatch(/^Up /);
      }
    }
  });
  it('lower-is-better goals that went down are Improving and favorable (G6 Waste, G10 Inventory Value)', () => {
    for (const id of ['G6', 'G10']) {
      expect(getTrendHeader(goal(id)), id).toMatchObject({ label: 'improving', direction: 'down', status: 'favorable' });
      expect(getTrendHeader(goal(id))?.sentence, id).toMatch(/^Down /);
    }
  });
  it('a higher-is-better site that went down is Worsening and unfavorable (G2 Franklin)', () => {
    expect(getTrendHeader(goal('G2'), 5)).toMatchObject({ label: 'worsening', direction: 'down', status: 'unfavorable' });
  });
  it('every non-draft goal has a sentence; drafts have no trend', () => {
    for (const g of MOCK_GOALS) {
      const header = getTrendHeader(g);
      if (g.state === 'draft') expect(header, g.id).toBeNull();
      else expect(header?.sentence.length, g.id).toBeGreaterThan(10);
    }
    expect(getTrendHeader(goal('G9'))?.sentence).toBe('Available once measurement starts.');
  });
});

describe('trend chart model', () => {
  it('totals are bars and the target is a step line that dips on prorated weeks (G4)', () => {
    const m = getTrendChartModel(goal('G4'))!;
    expect(m.mode).toBe('bars');
    expect(m.showTargetStep).toBe(true);
    const target = (label: string) => m.rows.find(r => r.label === label)?.target;
    expect([target('Sep 7'), target('Nov 23'), target('Nov 16')]).toEqual([800, 400, 1000]);
  });
  it('awaiting data is a placeholder at the axis, not a value (G4 Nov 30)', () => {
    const m = getTrendChartModel(goal('G4'))!;
    const row = m.rows.find(r => r.label === 'Nov 30')!;
    expect(row).toMatchObject({ actual: null, awaitingY: m.yDomain[0], status: 'awaitingData' });
  });
  it('excluded weeks leave a labeled gap (G17 winter break)', () => {
    const m = getTrendChartModel(goal('G17'))!;
    expect(m.shaded).toEqual([{ x1: 'Dec 21', x2: 'Dec 28', label: 'Winter break', kind: 'gap' }]);
    expect(m.rows.find(r => r.label === 'Dec 21')).toMatchObject({ actual: null, target: null });
  });
  it('range goals shade the band (G11); rates are lines', () => {
    const m = getTrendChartModel(goal('G11'))!;
    expect(m.mode).toBe('line');
    expect(m.band).toEqual({ y1: 10, y2: 14, label: '10–14 days' });
    expect(m.showTargetStep).toBe(false);
  });
  it('final results shade the measurement window (G1 May; G8 Nov–Jan)', () => {
    expect(getTrendChartModel(goal('G1'))!.shaded).toEqual([{ x1: 'May 2027', x2: 'May 2027', label: 'Measurement window', kind: 'window' }]);
    const g8 = getTrendChartModel(goal('G8'))!;
    expect(g8.shaded[0]).toMatchObject({ x1: 'Nov 2026', x2: 'Jan 2027' });
    expect(g8.rows.find(r => r.label === 'Dec 2026')?.isPartial).toBe(true);
    expect(g8.referenceLine?.label).toBe('Target ≥ 29.5%');
  });
  it('endpoint goals mark the measurement date and draw the limit (G10)', () => {
    const m = getTrendChartModel(goal('G10'))!;
    expect(m.markerX).toEqual({ x: 'Dec 18', label: 'Measured on Dec 18' });
    expect(m.referenceLine).toMatchObject({ y: 25000, label: 'Limit ≤ $25,000' });
  });
  it('individual goals chart the selected site (G2 Franklin vs Lincoln)', () => {
    const franklin = getTrendChartModel(goal('G2'), 5)!;
    const lincoln = getTrendChartModel(goal('G2'), 1)!;
    expect(franklin.rows[0].actual).toBe(59.4);
    expect(lincoln.rows[0].actual).toBe(62.4);
  });
  it('nothing to chart before measurement (G9) or for drafts', () => {
    expect(getTrendChartModel(goal('G9'))).toBeNull();
    expect(getTrendChartModel(goal('G12'))).toBeNull();
  });
});
