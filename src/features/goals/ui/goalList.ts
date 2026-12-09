/**
 * Goals page list helpers (NXT-78505, BRD §4.2; selection rules for NXT-78518/78519).
 * Pure functions: filtering, ordering and counting goals already loaded from goalsMockService.
 * They don't calculate goal results.
 */

import { KPI_DEFINITIONS } from '../../../constants/kpiDefinitions';
import { ALL_SITES_ID, resolveSiteScope, type SiteSelection } from '../../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import type { Goal, GoalState } from '../types';
import { getGoalKpiSubject } from './goalStatement';

/** Lifecycle labels (§8.1). */
export const GOAL_STATE_LABELS: Record<GoalState, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  active: 'Active',
  achieved: 'Achieved',
  notAchieved: 'Not Achieved',
  unableToEvaluate: 'Unable to Evaluate',
  cancelled: 'Cancelled',
};

/** Default card order (§4.2): running first, then finished, then cancelled. Also the status summary order. */
export const GOAL_STATE_ORDER: readonly GoalState[] = ['active', 'scheduled', 'draft', 'unableToEvaluate', 'notAchieved', 'achieved', 'cancelled'];

/** Goals with an outcome. Cancelled goals are excluded from achievement totals (§8.4). */
const COMPLETED_STATES: readonly GoalState[] = ['achieved', 'notAchieved', 'unableToEvaluate'];

export interface GoalFilters {
  statuses: GoalState[];
  kpis: ComparisonKpiKey[];
  /** Site picker selection; empty = no site filter. */
  sites: SiteSelection;
}

export const NO_GOAL_FILTERS: GoalFilters = { statuses: [], kpis: [], sites: [] };

export function hasActiveFilters(filters: GoalFilters): boolean {
  return filters.statuses.length > 0 || filters.kpis.length > 0 || filters.sites.length > 0;
}

/** A goal matches the Sites filter when it contains any selected site (§4.2). All Sites matches everything. */
function matchesSites(goal: Goal, sites: SiteSelection): boolean {
  if (sites.length === 0 || sites.includes(ALL_SITES_ID)) return true;
  const selected = new Set(resolveSiteScope(sites));
  return goal.definition.sites.siteIds.some(id => selected.has(id));
}

/**
 * Goals matching every active filter (filters combine). `ignoreStatus` leaves the Status
 * filter out, for the status summary counts, which must still show the statuses not selected.
 */
export function filterGoals(goals: readonly Goal[], filters: GoalFilters, options: { ignoreStatus?: boolean } = {}): Goal[] {
  return goals.filter(
    goal =>
      (options.ignoreStatus || filters.statuses.length === 0 || filters.statuses.includes(goal.state)) &&
      (filters.kpis.length === 0 || filters.kpis.includes(goal.definition.kpi)) &&
      matchesSites(goal, filters.sites),
  );
}

/** Lifecycle order, then end date ascending; goals without dates last, then catalog id. */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  const rank = (g: Goal) => GOAL_STATE_ORDER.indexOf(g.state);
  const end = (g: Goal) => g.definition.dates?.end ?? '9999-12-31';
  return [...goals].sort(
    (a, b) => rank(a) - rank(b) || end(a).localeCompare(end(b)) || a.id.localeCompare(b.id, 'en', { numeric: true }),
  );
}

export interface StateCount {
  state: GoalState;
  label: string;
  count: number;
}

/** One count per lifecycle state that has goals, in display order. */
export function countGoalsByState(goals: readonly Goal[]): StateCount[] {
  return GOAL_STATE_ORDER.map(state => ({ state, label: GOAL_STATE_LABELS[state], count: goals.filter(g => g.state === state).length })).filter(
    c => c.count > 0,
  );
}

/** "Achieved 1 of 3 completed": completed = Achieved + Not Achieved + Unable to Evaluate; Cancelled excluded. */
export function getAchievementSummary(goals: readonly Goal[]): { achieved: number; completed: number } {
  return {
    achieved: goals.filter(g => g.state === 'achieved').length,
    completed: goals.filter(g => COMPLETED_STATES.includes(g.state)).length,
  };
}

export type BulkUpdateEligibility = { eligible: true } | { eligible: false; reason: string };

/**
 * Bulk Update (NXT-78519, §13): Draft, Scheduled and Active goals only, and never range targets.
 * Measure compatibility across the selection is checked in the Bulk Update flow itself.
 */
export function getBulkUpdateEligibility(goal: Goal): BulkUpdateEligibility {
  if (goal.state !== 'draft' && goal.state !== 'scheduled' && goal.state !== 'active') {
    return { eligible: false, reason: `${GOAL_STATE_LABELS[goal.state]} goals can't be updated` };
  }
  if (goal.definition.target?.kind === 'range') return { eligible: false, reason: 'range targets can’t be bulk updated' };
  return { eligible: true };
}

/** Short name for a goal in lists and tooltips: "Lunch participation, All Sites". */
export function getGoalShortName(goal: Goal): string {
  return `${getGoalKpiSubject(goal.definition.kpi)}, ${goal.definition.sites.label}`;
}

/**
 * KPI filter options (§4.2): KPIs that have goals this year first (with their count), then every
 * other KPI in KPI_DEFINITIONS order.
 */
export function getKpiFilterOptions(goals: readonly Goal[]): Array<{ value: ComparisonKpiKey; label: string }> {
  const counts = new Map<ComparisonKpiKey, number>();
  for (const g of goals) counts.set(g.definition.kpi, (counts.get(g.definition.kpi) ?? 0) + 1);
  const withGoals = KPI_DEFINITIONS.filter(d => counts.has(d.key)).map(d => ({ value: d.key, label: `${d.name} (${counts.get(d.key)})` }));
  const rest = KPI_DEFINITIONS.filter(d => !counts.has(d.key)).map(d => ({ value: d.key, label: d.name }));
  return [...withGoals, ...rest];
}
