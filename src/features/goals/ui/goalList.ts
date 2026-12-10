/**
 * Goals page list helpers (NXT-78505, BRD §4.2; selection rules for NXT-78518/78519).
 * Pure functions: filtering, ordering and counting goals already loaded from goalsMockService.
 * They don't calculate goal results.
 */

import { KPI_DEFINITIONS } from '../../../constants/kpiDefinitions';
import { ALL_SITES_ID, resolveSiteScope, type SiteSelection } from '../../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import type { Goal, GoalHealth, GoalState } from '../types';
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

/**
 * The status the page shows: the lifecycle state, except a goal activated after its dates ended (§8.2), which is
 * Active in the data until the engine sets its outcome but shows as "Evaluating" (Phase 9 and 10 reviews).
 */
export type GoalStatus = GoalState | 'evaluating';

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = { ...GOAL_STATE_LABELS, evaluating: 'Evaluating' };

export function getGoalStatus(goal: Pick<Goal, 'state' | 'results'>): GoalStatus {
  const p = goal.results.progress;
  return goal.state === 'active' && p.variant === 'evaluating' && p.ended ? 'evaluating' : goal.state;
}

/** Default card order (§4.2): running first, then finished, then cancelled. Also the status summary and Status filter order. */
export const GOAL_STATUS_ORDER: readonly GoalStatus[] = ['active', 'evaluating', 'scheduled', 'draft', 'unableToEvaluate', 'notAchieved', 'achieved', 'cancelled'];

/** Goals with an outcome. Cancelled goals are excluded from achievement totals (§8.4). */
const COMPLETED_STATES: readonly GoalState[] = ['achieved', 'notAchieved', 'unableToEvaluate'];

export interface GoalFilters {
  statuses: GoalStatus[];
  kpis: ComparisonKpiKey[];
  /** Site picker selection; empty = no site filter. */
  sites: SiteSelection;
  /** A count clicked in the Summary card ("Not meeting target", "Needs attention"); null or absent = none. */
  health?: HealthFilter | null;
}

export const NO_GOAL_FILTERS: GoalFilters = { statuses: [], kpis: [], sites: [], health: null };

export function hasActiveFilters(filters: GoalFilters): boolean {
  return filters.statuses.length > 0 || filters.kpis.length > 0 || filters.sites.length > 0 || !!filters.health;
}

// ─── How running goals are doing (Summary card, Phase 10 review) ──────────────

/** Summary order: good news first, then what needs attention, then what can't be judged yet. */
export const GOAL_HEALTH_ORDER: readonly GoalHealth[] = ['meeting', 'notMeeting', 'cannotSucceed', 'notMeasured'];

export const GOAL_HEALTH_LABELS: Record<GoalHealth, string> = {
  meeting: 'Meeting target',
  notMeeting: 'Not meeting target',
  cannotSucceed: 'Can no longer succeed',
  notMeasured: 'Not measured yet',
};

/** A Summary count used as a filter: one health, or "Needs attention" (not meeting + can no longer succeed). */
export type HealthFilter = GoalHealth | 'needsAttention';

export const HEALTH_FILTER_LABELS: Record<HealthFilter, string> = { ...GOAL_HEALTH_LABELS, needsAttention: 'Needs attention' };

const NEEDS_ATTENTION: readonly GoalHealth[] = ['notMeeting', 'cannotSucceed'];

/**
 * How a running goal is doing today (precomputed in the data; never decided here). Only Active and Scheduled goals
 * are running: Drafts, finished, cancelled and evaluating goals have none.
 */
export function getGoalHealth(goal: Pick<Goal, 'state' | 'results'>): GoalHealth | null {
  const status = getGoalStatus(goal);
  return status === 'active' || status === 'scheduled' ? goal.results.health : null;
}

export function matchesHealth(goal: Goal, filter: HealthFilter): boolean {
  const health = getGoalHealth(goal);
  if (!health) return false;
  return filter === 'needsAttention' ? NEEDS_ATTENTION.includes(health) : health === filter;
}

export interface HealthSummary {
  /** Running goals (Active and Scheduled). */
  running: number;
  counts: Record<GoalHealth, number>;
  needsAttention: number;
}

export function summarizeHealth(goals: readonly Goal[]): HealthSummary {
  const counts: Record<GoalHealth, number> = { meeting: 0, notMeeting: 0, cannotSucceed: 0, notMeasured: 0 };
  let running = 0;
  for (const g of goals) {
    const h = getGoalHealth(g);
    if (!h) continue;
    running += 1;
    counts[h] += 1;
  }
  return { running, counts, needsAttention: counts.notMeeting + counts.cannotSucceed };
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
export function filterGoals(goals: readonly Goal[], filters: GoalFilters, options: { ignoreStatus?: boolean; ignoreHealth?: boolean } = {}): Goal[] {
  return goals.filter(
    goal =>
      (options.ignoreStatus || filters.statuses.length === 0 || filters.statuses.includes(getGoalStatus(goal))) &&
      (options.ignoreHealth || !filters.health || matchesHealth(goal, filters.health)) &&
      (filters.kpis.length === 0 || filters.kpis.includes(goal.definition.kpi)) &&
      matchesSites(goal, filters.sites),
  );
}

/** Lifecycle order, then end date ascending; goals without dates last, then catalog id. */
export function sortGoals(goals: readonly Goal[]): Goal[] {
  const rank = (g: Goal) => GOAL_STATUS_ORDER.indexOf(getGoalStatus(g));
  const end = (g: Goal) => g.definition.dates?.end ?? '9999-12-31';
  return [...goals].sort(
    (a, b) => rank(a) - rank(b) || end(a).localeCompare(end(b)) || a.id.localeCompare(b.id, 'en', { numeric: true }),
  );
}

export interface StateCount {
  state: GoalStatus;
  label: string;
  count: number;
}

/** One count per lifecycle state that has goals, in display order. */
export function countGoalsByState(goals: readonly Goal[]): StateCount[] {
  return GOAL_STATUS_ORDER.map(state => ({ state, label: GOAL_STATUS_LABELS[state], count: goals.filter(g => getGoalStatus(g) === state).length })).filter(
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

// Bulk Update eligibility (NXT-78519) lives in actions/bulkUpdate.ts.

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
