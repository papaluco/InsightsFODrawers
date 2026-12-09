import { describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal } from '../types';
import {
  getDefinitionDiff,
  getDefinitionSummary,
  getDrawerSections,
  getHistoryItems,
  getHistorySummary,
  getRevisionHeader,
  getRevisionSummary,
  HISTORY_VISIBLE_COUNT,
} from './goalDrawerView';

const goal = (id: string): Goal => {
  const g = MOCK_GOALS.find(x => x.id === id);
  if (!g) throw new Error(id);
  return g;
};
const sections = (id: string) => getDrawerSections(goal(id)).map(s => `${s.id}:${s.defaultExpanded ? 'open' : 'closed'}`);

describe('drawer sections: order and default expansion', () => {
  it('results sections open, reference sections collapsed (G2, multi-site recurring)', () => {
    expect(sections('G2')).toEqual([
      'summary:open',
      'observations:open',
      'trend:open',
      'sitesBreakdown:open',
      'intervals:open',
      'definition:closed',
      'history:closed',
    ]);
    expect(getDrawerSections(goal('G2'))[0].collapsible).toBe(false);
  });
  it('revised goals add Original vs Current, collapsed (G8); final results have no interval section', () => {
    expect(sections('G8')).toEqual(['summary:open', 'observations:open', 'trend:open', 'sitesBreakdown:open', 'definition:closed', 'originalVsCurrent:closed', 'history:closed']);
  });
  it('single-site goals have no sites breakdown (G4)', () => {
    expect(sections('G4')).toEqual(['summary:open', 'observations:open', 'trend:open', 'intervals:open', 'definition:closed', 'history:closed']);
  });
  it('drafts hide Observations and Trend, and open Definition (G12)', () => {
    expect(sections('G12')).toEqual(['summary:open', 'sitesBreakdown:open', 'definition:open', 'history:closed']);
  });
  it('no goal keeps a placeholder section', () => {
    for (const g of MOCK_GOALS) for (const s of getDrawerSections(g)) expect(s.title, g.id).not.toMatch(/coming/i);
  });
});

describe('collapsed-section summaries', () => {
  it('Definition', () => {
    expect(getDefinitionSummary(goal('G2'))).toBe('Lunch participation · at least 60% · 80% of months');
    expect(getDefinitionSummary(goal('G4'))).toBe('Revenue · at least $1,000 per week · 80% of weeks');
    expect(getDefinitionSummary(goal('G17'))).toBe('Meal Equivalents (MEQs) · at least 2,000 per week · every week');
    expect(getDefinitionSummary(goal('G10'))).toBe('Inventory Value · at most $25,000 · on Dec 18, 2026');
  });
  it('Original vs Current and History', () => {
    expect(getRevisionSummary(goal('G8'))).toBe('Target lowered from ≥ 30% to ≥ 29.5% on Dec 1');
    expect(getRevisionSummary(goal('G4'))).toBeNull();
    expect(getHistorySummary(goal('G8'))).toBe('6 entries · last updated Dec 1, 2026');
  });
});

describe('Original vs Current', () => {
  it('lists only the fields that changed (G8: the target)', () => {
    expect(getDefinitionDiff(goal('G8'))).toEqual([{ field: 'Target', original: 'At least 30%', current: 'At least 29.5%' }]);
    expect(getDefinitionDiff(goal('G4'))).toEqual([]);
  });
  it('names who revised it and when', () => {
    expect(getRevisionHeader(goal('G8'))).toBe('Revised Dec 1, 2026 by Dana Whitfield. Results use the revised definition, including completed intervals.');
  });
});

describe('History', () => {
  it('is newest first, and shows 5 until "Show all"', () => {
    const all = getHistoryItems(goal('G8'), true);
    expect(all).toHaveLength(6);
    expect(all.map(h => h.action)).toEqual(['Revised', 'Edited', 'Activated', 'Edited', 'Baseline changed', 'Created']);
    expect(getHistoryItems(goal('G8'))).toHaveLength(HISTORY_VISIBLE_COUNT);
    for (const g of MOCK_GOALS) {
      const times = getHistoryItems(g, true).map(h => h.when);
      expect(times.length, g.id).toBeGreaterThan(0);
    }
  });
  it('every goal has a creation entry, and activated goals an Activated entry', () => {
    for (const g of MOCK_GOALS) {
      const actions = g.results.history.map(h => h.action);
      expect(actions.includes('Created') || actions.includes('Cloned from'), g.id).toBe(true);
      if (g.state !== 'draft') expect(actions, g.id).toContain('Activated');
    }
  });
  it('System outcome entries read "Evaluation completed — …" (G5)', () => {
    const system = getHistoryItems(goal('G5')).find(h => h.actor === 'System');
    expect(system?.label).toBe('Evaluation completed — Unable to Evaluate');
  });
  it('G16 links to G1; G13 shows its cancellation reason', () => {
    expect(getHistoryItems(goal('G16'))[0]).toMatchObject({ action: 'Cloned from', relatedGoalId: 'G1' });
    expect(getHistoryItems(goal('G13'))[0]).toMatchObject({ action: 'Cancelled', note: 'Snack program paused at child care sites.' });
  });
});
