/**
 * Bulk Update targets (NXT-78519, BRD §13). Pure: eligibility, unit groups, the change math per method, the preview,
 * and the updated records. Designed for Goals; the Benchmark bulk update is the reference for behavior (method,
 * preview, per-item results), not layout (spec §2.7).
 *
 * Only single-value targets (At least / At most) on Draft, Scheduled and Active goals can be updated, one unit at a
 * time, so one change means the same thing for every goal in the group. Conditions never change.
 * Scheduled and Active goals are revised (§8.3): original commitment kept, Revised badge. Drafts aren't.
 */

import { getSiteById } from '../../../data/siteRegistry';
import type { Goal, GoalState, MeasureUnit, SiteTarget, TargetCondition } from '../types';
import { describeTargetSentence, getSiteTargets, hasCompleteTarget } from '../ui/goalTargets';
import { perIntervalSuffix } from '../ui/goalCardView';
import { formatGoalAmount, formatGoalTarget } from '../ui/goalFormat';
import { checkUnitLimits } from '../setup/setupTarget';
import { SETUP_ACTOR } from '../setup/setupSave';

// ─── Eligibility (§13.1) ──────────────────────────────────────────────────────

export type BulkEligibility = { eligible: true } | { eligible: false; reason: string };

const COMPLETED: readonly GoalState[] = ['achieved', 'notAchieved', 'unableToEvaluate'];

export function getBulkEligibility(goal: Goal): BulkEligibility {
  if (COMPLETED.includes(goal.state)) return { eligible: false, reason: "Completed goals can't be updated" };
  if (goal.state === 'cancelled') return { eligible: false, reason: "Cancelled goals can't be updated" };
  const t = goal.definition.target;
  if (t?.kind === 'range') return { eligible: false, reason: 'Range targets must be edited individually' };
  // Per-site targets (individual goals) count once every site has one (Phase 10 review).
  if (!t || !hasCompleteTarget(goal.definition)) return { eligible: false, reason: 'No target set yet' };
  return { eligible: true };
}

export interface BulkSelection {
  eligible: Goal[];
  ineligible: Array<{ goal: Goal; reason: string }>;
}

export function splitBulkSelection(goals: readonly Goal[]): BulkSelection {
  const out: BulkSelection = { eligible: [], ineligible: [] };
  for (const goal of goals) {
    const e = getBulkEligibility(goal);
    if (e.eligible) out.eligible.push(goal);
    else out.ineligible.push({ goal, reason: e.reason });
  }
  return out;
}

// ─── Unit groups (§13.2) ──────────────────────────────────────────────────────

/** One group per unit: a change of "+1" or "+10%" has to mean the same thing for every goal updated together. */
export type BulkGroup = MeasureUnit;

export const BULK_GROUP_LABELS: Record<BulkGroup, string> = {
  percent: 'Percentages (%)',
  dollars: 'Dollars ($)',
  count: 'Counts',
  mplh: 'Meals per labor hour',
  days: 'Days',
};

const GROUP_ORDER: readonly BulkGroup[] = ['percent', 'dollars', 'count', 'mplh', 'days'];

export function groupByUnit(goals: readonly Goal[]): Array<{ group: BulkGroup; goals: Goal[] }> {
  return GROUP_ORDER.map(group => ({ group, goals: goals.filter(g => g.definition.measure.unit === group) })).filter(x => x.goals.length > 0);
}

// ─── Change (§13.3) ───────────────────────────────────────────────────────────

/** points: percentage points (% goals). amount: in the goal's unit. percent: percent of the current target. */
export type BulkMethod = 'points' | 'amount' | 'percent';

export function getBulkMethods(group: BulkGroup): Array<{ method: BulkMethod; label: string }> {
  if (group === 'percent') return [{ method: 'points', label: 'percentage points' }];
  return [
    { method: 'amount', label: group === 'dollars' ? 'dollar amount' : 'amount' },
    { method: 'percent', label: 'percent of current target' },
  ];
}

export interface BulkChange {
  direction: 'increase' | 'decrease';
  method: BulkMethod;
  value: number;
}

/** Unit label beside the value input. */
export function getBulkValueUnit(group: BulkGroup, method: BulkMethod): string {
  if (method === 'points') return 'pts';
  if (method === 'percent') return '%';
  return group === 'dollars' ? '$' : group === 'count' ? 'count' : group === 'mplh' ? 'MPLH' : 'days';
}

/** Rounded as the app shows each unit: 1 dp for % and days, 2 dp for MPLH, whole dollars and counts. */
function round(value: number, unit: MeasureUnit): number {
  const dp = unit === 'percent' || unit === 'days' ? 1 : unit === 'mplh' ? 2 : 0;
  return Number(value.toFixed(dp));
}

export function applyBulkChange(current: number, unit: MeasureUnit, change: BulkChange): number {
  const sign = change.direction === 'increase' ? 1 : -1;
  const next = change.method === 'percent' ? current * (1 + (sign * change.value) / 100) : current + sign * change.value;
  return round(next, unit);
}

/** The change in words for a row: "+1 pt", "+$100 (+10%)", "−50 (−2.5%)". Percentages always in points. */
export function describeBulkDifference(current: number, proposed: number, unit: MeasureUnit, method: BulkMethod): string {
  const diff = round(proposed - current, unit);
  const sign = diff > 0 ? '+' : diff < 0 ? '−' : '';
  const size = Math.abs(diff);
  if (unit === 'percent') return `${sign}${Number(size.toFixed(1))} ${size === 1 ? 'pt' : 'pts'}`;
  const amount = `${sign}${formatGoalAmount(size, unit)}`;
  if (method === 'percent' && current !== 0) return `${amount} (${sign}${Math.abs(Number((((proposed - current) / current) * 100).toFixed(1)))}%)`;
  return amount;
}

/** The change as the user entered it, for the examples under the input: "+1 pt", "+10%", "+$100". */
export function describeBulkInput(current: number, proposed: number, unit: MeasureUnit, change: BulkChange): string {
  if (change.method !== 'percent') return describeBulkDifference(current, proposed, unit, change.method);
  return `${change.direction === 'increase' ? '+' : '−'}${change.value}%`;
}

/** Why a proposed target breaks the KPI's limits (§5.5), or null. */
export function getBulkLimitError(value: number, unit: MeasureUnit): string | null {
  if (!checkUnitLimits(value, unit)) return null;
  const shown = formatGoalTarget(value, unit);
  if (unit === 'percent' && value > 100) return `Would be ${shown}, above 100%`;
  if (unit === 'mplh') return `Would be ${shown}; MPLH must be above 0`;
  return `Would be ${shown}, below 0`;
}

/** The method in words for the history: "Increase by 1 percentage point", "Increase by 10% of the current target". */
export function describeBulkMethod(change: BulkChange, group: BulkGroup): string {
  const verb = change.direction === 'increase' ? 'Increase' : 'Decrease';
  if (change.method === 'points') return `${verb} by ${change.value} percentage ${change.value === 1 ? 'point' : 'points'}`;
  if (change.method === 'percent') return `${verb} by ${change.value}% of the current target`;
  return `${verb} by ${group === 'dollars' ? `$${change.value.toLocaleString('en-US')}` : formatGoalAmount(change.value, group)}`;
}

/** "Enter a number greater than 0." for the value input; null when valid. */
export function validateBulkValue(text: string): string | null {
  const t = text.trim().replace(/[$,%\s]/g, '');
  if (t === '') return 'Enter an amount.';
  if (!/^\d*\.?\d+$/.test(t)) return 'Enter a number.';
  return Number(t) > 0 ? null : 'Enter a number greater than 0.';
}

// ─── Preview (§13.4) ──────────────────────────────────────────────────────────

export type SingleTarget = Extract<TargetCondition, { kind: 'atLeast' | 'atMost' }>;

export interface BulkPreviewRow {
  goal: Goal;
  /** The goal-level condition; on per-site goals its value is the common one, or null when sites differ. */
  current: SingleTarget;
  proposed: SingleTarget;
  /** Individual goals with per-site targets: each site's new target (Phase 10 review); null otherwise. */
  proposedSiteTargets: SiteTarget[] | null;
  /** "At least $1,000 per week", "At least 58–62%, by site". */
  currentText: string;
  proposedText: string;
  /** One value before and after, for the worked examples under the input (the first site on per-site goals). */
  example: { from: number; to: number };
  /** "+1 pt", "+$100 (+10%)". */
  change: string;
  /** Why the row is left out (a KPI limit); null when it will be updated. */
  error: string | null;
}

/** "At least $1,000 per week" (recurring totals are per interval, as everywhere else in Goals). */
export function formatSingleTarget(t: SingleTarget, goal: Goal): string {
  return `${t.kind === 'atLeast' ? 'At least' : 'At most'} ${formatGoalTarget(t.value as number, goal.definition.measure.unit)}${perIntervalSuffix(goal)}`;
}

/** A target in words, from a goal with the given target(s): "At least $1,000 per week", "At least 58–62%, by site". */
function targetText(goal: Goal, target: SingleTarget, siteTargets: SiteTarget[] | null): string {
  return describeTargetSentence({ ...goal.definition, target, siteTargets }, perIntervalSuffix(goal)) ?? 'Not set';
}

export function buildBulkPreview(goals: readonly Goal[], change: BulkChange): BulkPreviewRow[] {
  return goals.map(goal => {
    const current = goal.definition.target as SingleTarget;
    const unit = goal.definition.measure.unit;
    const sites = getSiteTargets(goal.definition);
    if (sites) {
      // Per-site targets: the same change applies to each site's own target (Phase 10 review).
      const proposedSiteTargets: SiteTarget[] = sites.map(s => ({
        siteId: s.siteId,
        target: { kind: current.kind, value: applyBulkChange((s.target as SingleTarget).value as number, unit, change) } as SingleTarget,
      }));
      const values = proposedSiteTargets.map(s => (s.target as SingleTarget).value as number);
      const proposed: SingleTarget = { kind: current.kind, value: values.every(v => v === values[0]) ? values[0] : null };
      const bad = proposedSiteTargets.find(s => getBulkLimitError((s.target as SingleTarget).value as number, unit));
      const from = (sites[0].target as SingleTarget).value as number;
      return {
        goal,
        current,
        proposed,
        proposedSiteTargets,
        currentText: targetText(goal, current, sites),
        proposedText: targetText(goal, proposed, proposedSiteTargets),
        example: { from, to: values[0] },
        change: `${change.method === 'percent' ? `${change.direction === 'increase' ? '+' : '−'}${change.value}%` : describeBulkDifference(from, values[0], unit, change.method)} at each site`,
        error: bad ? `${getSiteById(bad.siteId)?.siteName ?? `Site ${bad.siteId}`}: ${getBulkLimitError((bad.target as SingleTarget).value as number, unit)}` : null,
      };
    }
    const value = applyBulkChange(current.value as number, unit, change);
    const proposed: SingleTarget = { kind: current.kind, value };
    return {
      goal,
      current,
      proposed,
      proposedSiteTargets: null,
      currentText: targetText(goal, current, null),
      proposedText: targetText(goal, proposed, null),
      example: { from: current.value as number, to: value },
      change: describeBulkDifference(current.value as number, value, unit, change.method),
      error: getBulkLimitError(value, unit),
    };
  });
}

/** Scheduled and Active goals that will be revised (the note above the confirm button). */
export const countRevisions = (rows: readonly BulkPreviewRow[]) => rows.filter(r => !r.error && (r.goal.state === 'scheduled' || r.goal.state === 'active')).length;

/** "3 active goals will be revised: …" (Scheduled counted with Active). */
export function getRevisionNote(rows: readonly BulkPreviewRow[]): string | null {
  const n = countRevisions(rows);
  if (!n) return null;
  const drafts = rows.some(r => !r.error && r.goal.state === 'draft');
  return `${n} active ${n === 1 ? 'goal' : 'goals'} will be revised: ${n === 1 ? 'its original commitment is' : 'their original commitments are'} kept, results are recalculated, and ${n === 1 ? "it'll" : "they'll"} show Revised.${drafts ? " Drafts aren't marked Revised." : ''}`;
}

// ─── Updated records (§13.5) ──────────────────────────────────────────────────

/**
 * The goal with its new target and a "Bulk updated" history entry (old → new, method). Scheduled and Active goals
 * are revised: Revised badge and the original definition kept for Original vs Current. Results stay as they are
 * (prototype; production recalculates, see feature-notes).
 */
export function buildBulkUpdatedGoal(row: BulkPreviewRow, change: BulkChange, group: BulkGroup, now: string): Goal {
  const { goal } = row;
  const revise = goal.state === 'scheduled' || goal.state === 'active';
  const history = {
    at: now,
    actor: SETUP_ACTOR,
    action: 'Bulk updated' as const,
    changes: [{ field: 'Target', from: row.currentText, to: row.proposedText }],
    note: `${describeBulkMethod(change, group)}.${revise ? ' Revision: results, including completed intervals, are recalculated using the revised target.' : ''}`,
    relatedGoalId: null,
  };
  return {
    ...goal,
    definition: { ...goal.definition, target: row.proposed, ...(row.proposedSiteTargets ? { siteTargets: row.proposedSiteTargets } : {}) },
    isRevised: goal.isRevised || revise,
    originalDefinition: revise ? (goal.originalDefinition ?? goal.definition) : goal.originalDefinition,
    results: { ...goal.results, history: [history, ...goal.results.history] },
  };
}


