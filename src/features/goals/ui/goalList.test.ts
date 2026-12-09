import { describe, expect, it } from 'vitest';
import { SITE_TYPE_IDS } from '../../../data/siteRegistry';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal } from '../types';
import {
  countGoalsByState,
  filterGoals,
  getAchievementSummary,
  getBulkUpdateEligibility,
  getKpiFilterOptions,
  hasActiveFilters,
  NO_GOAL_FILTERS,
  sortGoals,
} from './goalList';

const sy2627 = MOCK_GOALS.filter(g => g.definition.schoolYear === 2026);
const byId = (id: string) => MOCK_GOALS.find(g => g.id === id) as Goal;
const ids = (goals: Goal[]) => goals.map(g => g.id);

describe('goal list helpers', () => {
  it('orders by lifecycle group, then end date', () => {
    expect(ids(sortGoals(sy2627))).toEqual([
      // Active, by end date: Dec 18 (G4, G10, G11), Jan 29 (G8, G17), May 28 (G1, G2, G3)
      'G4', 'G10', 'G11', 'G8', 'G17', 'G1', 'G2', 'G3',
      'G9', // Scheduled
      'G12', // Draft
      'G5', // Unable to Evaluate
      'G7', // Not Achieved
      'G6', // Achieved
      'G13', // Cancelled
    ]);
  });

  it('counts each state that has goals, and achievement out of completed goals', () => {
    expect(countGoalsByState(sy2627).map(c => `${c.label} ${c.count}`)).toEqual([
      'Active 8',
      'Scheduled 1',
      'Draft 1',
      'Unable to Evaluate 1',
      'Not Achieved 1',
      'Achieved 1',
      'Cancelled 1',
    ]);
    expect(getAchievementSummary(sy2627)).toEqual({ achieved: 1, completed: 3 });
  });

  it('combines filters; Sites matches goals containing any selected site', () => {
    expect(hasActiveFilters(NO_GOAL_FILTERS)).toBe(false);
    // Lincoln Elementary (1) is in G1 (All Sites), G2, G3 and G8 (Elementary Sites).
    expect(ids(filterGoals(sy2627, { ...NO_GOAL_FILTERS, sites: [1] }))).toEqual(['G1', 'G2', 'G3', 'G8']);
    expect(ids(filterGoals(sy2627, { ...NO_GOAL_FILTERS, sites: [SITE_TYPE_IDS.high] }))).toEqual(['G1', 'G4', 'G7', 'G12']);
    expect(ids(filterGoals(sy2627, { statuses: ['active'], kpis: ['Lunch'], sites: [5] }))).toEqual(['G1', 'G2', 'G3']);
    // ignoreStatus keeps the other filters.
    expect(ids(filterGoals(sy2627, { statuses: ['draft'], kpis: ['Lunch'], sites: [] }, { ignoreStatus: true }))).toEqual(['G1', 'G2', 'G3']);
  });

  it('Bulk Update: Draft, Scheduled and Active only, never range targets', () => {
    expect(getBulkUpdateEligibility(byId('G4')).eligible).toBe(true);
    expect(getBulkUpdateEligibility(byId('G9')).eligible).toBe(true);
    expect(getBulkUpdateEligibility(byId('G12')).eligible).toBe(true);
    expect(getBulkUpdateEligibility(byId('G11'))).toEqual({ eligible: false, reason: 'range targets can’t be bulk updated' });
    expect(getBulkUpdateEligibility(byId('G6'))).toEqual({ eligible: false, reason: "Achieved goals can't be updated" });
    expect(getBulkUpdateEligibility(byId('G13')).eligible).toBe(false);
  });

  it('lists KPIs with goals first, with counts, then the rest', () => {
    const options = getKpiFilterOptions(sy2627);
    expect(options[0]).toEqual({ value: 'Breakfast', label: 'Breakfast (1)' });
    expect(options.find(o => o.value === 'Lunch')?.label).toBe('Lunch (3)');
    expect(options).toHaveLength(17);
    expect(options[options.length - 1].label).not.toMatch(/\(\d+\)$/);
  });
});
