/**
 * Goal card view logic (NXT-78511, goals spec §2.3, BRD §9). Pure functions that pick a card's
 * progress variant and word its precomputed facts. Components render what these return.
 * No outcome is calculated here: actuals, gaps, counts and statuses come from the data.
 */

import { DEMO_TODAY } from '../data/goalsCalendar';
import type { IsoDate } from '../../../utils/dateOnly';
import type {
  Goal,
  GoalProgress,
  GoalState,
  IntervalResult,
  IntervalResultStatus,
  IntervalTarget,
  MeasureUnit,
  MeasurementPattern,
  RecurringSummary,
  SiteAchievement,
  TargetCondition,
} from '../types';
import { getGoalStatus } from './goalList';
import { formatTargetSummary } from './goalTargets';
import { formatGoalAmount, formatGoalDate, formatGoalDateRange, formatGoalRange, formatGoalTarget, formatGoalValue, cadenceNoun } from './goalFormat';

// ─── Variant ──────────────────────────────────────────────────────────────────

/** Card progress variants (spec §2.3). Completed and Cancelled are shown on top of these (see getCardOutcome). */
export type CardVariant =
  | 'finalRate'
  | 'finalRateBeforeWindow'
  | 'finalTotal'
  | 'finalEndpoint'
  | 'recurring'
  | 'range'
  | 'recurringIndividual'
  | 'draft'
  | 'noResults'
  | 'evaluating';

/** Names for the prototype's Card variants review page. Letters follow the Phase 4 brief. */
export const CARD_VARIANT_LABELS: Record<CardVariant, string> = {
  finalRate: 'a. Final result, rate',
  finalRateBeforeWindow: 'b. Final result, before its window',
  finalTotal: 'c. Final result, cumulative total',
  finalEndpoint: 'd. Final result, endpoint',
  recurring: 'e. Recurring, combined or single site',
  range: 'f. Range target',
  recurringIndividual: 'g. Recurring, individual',
  draft: 'h. Draft',
  noResults: 'k. No results yet (new goal)',
  evaluating: 'l. Evaluating results (activated after its dates began or ended)',
};

/** A final-result goal whose measurement window hasn't started yet. */
export function isBeforeMeasurement(goal: Goal, today: IsoDate = DEMO_TODAY): boolean {
  const pattern = goal.definition.pattern;
  if (pattern?.kind !== 'final') return false;
  const start = pattern.timing.kind === 'window' ? pattern.timing.start : pattern.timing.date;
  return today < start && (goal.state === 'scheduled' || goal.state === 'active' || goal.state === 'draft');
}

/** Activated after its dates ended: the chip reads "Evaluating" until the engine sets the outcome (Phase 9 review). */
export function isEvaluatingEndedGoal(goal: Goal): boolean {
  return getGoalStatus(goal) === 'evaluating';
}

/** Picks the card variant from the goal's definition and state (§2.3). */
export function getCardVariant(goal: Goal, today: IsoDate = DEMO_TODAY): CardVariant {
  const { definition: d, state } = goal;
  // A goal just activated in setup has nothing recorded yet.
  if (goal.results.progress.variant === 'noResults') return 'noResults';
  // Activated after its first interval or window had already finished (Phase 9 review).
  if (goal.results.progress.variant === 'evaluating') return 'evaluating';
  if (state === 'draft' || !d.pattern || !d.target) return 'draft';
  if (d.target.kind === 'range') return 'range';
  if (d.pattern.kind === 'recurring') return d.scope === 'individual' ? 'recurringIndividual' : 'recurring';
  if (d.pattern.timing.kind === 'endpoint') return 'finalEndpoint';
  if (d.measure.aggregation === 'total') return 'finalTotal';
  return isBeforeMeasurement(goal, today) ? 'finalRateBeforeWindow' : 'finalRate';
}

/** The progress data each card variant reads (used to check the data agrees with the definition). */
export const PROGRESS_FOR_VARIANT: Record<CardVariant, GoalProgress['variant']> = {
  finalRate: 'finalRate',
  finalRateBeforeWindow: 'finalRate',
  finalTotal: 'finalTotal',
  finalEndpoint: 'finalEndpoint',
  recurring: 'recurring',
  range: 'range',
  recurringIndividual: 'recurringIndividual',
  draft: 'draft',
  noResults: 'noResults',
  evaluating: 'evaluating',
};

// ─── Outcome (completed and cancelled) ────────────────────────────────────────

export type CardOutcome = { kind: 'achieved' | 'notAchieved' | 'unableToEvaluate'; label: string } | null;

export function getCardOutcome(state: GoalState): CardOutcome {
  if (state === 'achieved') return { kind: 'achieved', label: 'Achieved' };
  if (state === 'notAchieved') return { kind: 'notAchieved', label: 'Not achieved' };
  if (state === 'unableToEvaluate') return { kind: 'unableToEvaluate', label: 'Unable to evaluate' };
  return null;
}

/** Info tooltip for Unable to Evaluate (§7.2): why the missing data blocks an outcome. */
export function getUnableToEvaluateNote(goal: Goal): string {
  const p = goal.results.progress;
  const r = p.variant === 'recurring' || p.variant === 'range' ? p.recurring : null;
  if (!r || r.awaitingDataCount === 0) return 'Some results are still missing data, and they could change the outcome.';
  const noun = r.intervalNoun;
  const missing = `${r.awaitingDataCount} ${plural(noun, r.awaitingDataCount)} ${r.awaitingDataCount === 1 ? 'is' : 'are'}`;
  return `${missing} still missing data. ${r.requiredCount} met ${plural(noun, r.requiredCount)} are needed, so the missing ${plural(noun, r.awaitingDataCount)} could change the outcome.`;
}

// ─── Actions (§8, §12) ────────────────────────────────────────────────────────

export type GoalCardAction = 'view' | 'edit' | 'clone' | 'cancel';

export const GOAL_CARD_ACTION_LABELS: Record<GoalCardAction, string> = {
  view: 'View details',
  edit: 'Edit',
  clone: 'Clone',
  cancel: 'Cancel Goal',
};

const OPEN_STATES: readonly GoalState[] = ['draft', 'scheduled', 'active'];

/**
 * View details and Clone for every goal; Edit and Cancel Goal only while Draft, Scheduled or Active, and not while
 * an ended goal is being evaluated (Phase 10 review). Ineligible actions are hidden.
 */
export function getCardActions(goal: Pick<Goal, 'state' | 'results'>): GoalCardAction[] {
  return OPEN_STATES.includes(goal.state) && getGoalStatus(goal) !== 'evaluating' ? ['view', 'edit', 'clone', 'cancel'] : ['view', 'clone'];
}

// ─── Text ─────────────────────────────────────────────────────────────────────

function plural(noun: string, count: number): string {
  return count === 1 ? noun : `${noun}s`;
}

/** "≥ 29.5%", "≤ 8%", "10–14 days", "≥ $1,000". Unentered values show "—". */
export function formatTargetCondition(target: TargetCondition, unit: MeasureUnit): string {
  if (target.kind === 'range') return target.min === null || target.max === null ? '—' : formatGoalRange(target.min, target.max, unit);
  const value = target.value === null ? '—' : formatGoalTarget(target.value, unit);
  return `${target.kind === 'atLeast' ? '≥' : '≤'} ${value}`;
}

export function formatIntervalTarget(target: IntervalTarget, unit: MeasureUnit): string {
  return target.kind === 'range' ? formatGoalRange(target.min, target.max, unit) : formatGoalTarget(target.value, unit);
}

/**
 * Distance from target, worded without direction words (Phase 5 review):
 * met → "Beat target by 0.9 pts" / "Beat target by $140"; not met → "0.4 pts short of target" (At least)
 * or "$1,850 over limit" (At most). Percentages use percentage points.
 */
export function getGapText(differenceFromTarget: number | null, target: TargetCondition | null, unit: MeasureUnit): { text: string; favorable: boolean } | null {
  if (differenceFromTarget === null || !target || target.kind === 'range') return null;
  if (Number(Math.abs(differenceFromTarget).toFixed(2)) === 0) return { text: 'On target', favorable: true };
  const amount = formatGoalAmount(differenceFromTarget, unit);
  const met = target.kind === 'atLeast' ? differenceFromTarget > 0 : differenceFromTarget < 0;
  if (met) return { text: `Beat target by ${amount}`, favorable: true };
  return { text: target.kind === 'atLeast' ? `${amount} short of target` : `${amount} over limit`, favorable: false };
}

/** Range targets: "Inside band", "1.2 days above band", "0.8 days below band". */
export function getRangeGapText(actual: number, min: number, max: number, unit: MeasureUnit): { text: string; favorable: boolean } {
  if (actual > max) return { text: `${formatGoalAmount(actual - max, unit)} above band`, favorable: false };
  if (actual < min) return { text: `${formatGoalAmount(min - actual, unit)} below band`, favorable: false };
  return { text: 'Inside band', favorable: true };
}

/** Eligible intervals not yet evaluated: awaiting data, in progress and pending (excluded intervals aren't eligible). */
export function getIntervalsLeft(r: RecurringSummary): number {
  return r.eligibleCount - r.evaluatedCount;
}

/**
 * The requirement line on recurring cards (Phase 5 review), or null once the goal has ended:
 * "2 more successful weeks needed · 3 weeks left", "Every week must meet the target",
 * "Each site needs 8 of 10 months".
 */
export function getRequirementLine(goal: Goal): { text: string; favorable: boolean | null } | null {
  const ended = goal.state === 'achieved' || goal.state === 'notAchieved' || goal.state === 'unableToEvaluate' || goal.state === 'cancelled';
  if (ended) return null;
  const p = goal.results.progress;
  if (p.variant === 'recurringIndividual') {
    return { text: `Each site needs ${p.requiredCountPerSite} of ${p.eligibleCountPerSite} ${plural(p.intervalNoun, p.eligibleCountPerSite)}`, favorable: null };
  }
  if (p.variant !== 'recurring' && p.variant !== 'range') return null;
  const r = p.recurring;
  const pattern = goal.definition.pattern;
  if (pattern?.kind === 'recurring' && pattern.successRequirement.kind === 'everyInterval') {
    return { text: `Every ${r.intervalNoun} must meet the target`, favorable: null };
  }
  if (r.stillNeededCount === null) return null;
  const left = getIntervalsLeft(r);
  if (r.stillNeededCount > left) return { text: 'The requirement can no longer be met', favorable: false };
  return {
    text: `${r.stillNeededCount} more successful ${plural(r.intervalNoun, r.stillNeededCount)} needed · ${left} ${plural(r.intervalNoun, left)} left`,
    favorable: null,
  };
}

/** Lines under a recurring strip: "13 of 15 evaluated weeks met · 87%" and "1 awaiting data". The requirement line is getRequirementLine. */
export function getRecurringLines(r: RecurringSummary): { evaluated: string; awaiting: string | null } {
  const evaluated =
    r.evaluatedCount === 0
      ? `No ${plural(r.intervalNoun, 2)} evaluated yet`
      : `${r.metCount} of ${r.evaluatedCount} evaluated ${plural(r.intervalNoun, r.evaluatedCount)} met · ${r.achievedPercent}%`;
  return { evaluated, awaiting: r.awaitingDataCount > 0 ? `${r.awaitingDataCount} awaiting data` : null };
}

/** Range goals (§2.3): "Within 10–14 days every month · 4 of 4 met". */
export function getRangeLine(target: TargetCondition, pattern: MeasurementPattern | null, r: RecurringSummary, unit: MeasureUnit): string {
  const band = formatTargetCondition(target, unit);
  const noun = r.intervalNoun;
  const how =
    pattern?.kind === 'recurring' && pattern.successRequirement.kind === 'percentOfIntervals'
      ? `in at least ${pattern.successRequirement.percent}% of ${plural(noun, 2)}`
      : `every ${noun}`;
  return `Within ${band} ${how} · ${r.metCount} of ${r.evaluatedCount} met`;
}

/** Individual goals (§2.3): "3 of 5 sites meeting requirement so far", or "2 of 3 sites met the requirement" once ended. */
export function getIndividualHeadline(sitesMeeting: number, siteCount: number, state: GoalState): string {
  const ended = state === 'achieved' || state === 'notAchieved' || state === 'unableToEvaluate' || state === 'cancelled';
  return ended ? `${sitesMeeting} of ${siteCount} sites met the requirement` : `${sitesMeeting} of ${siteCount} sites meeting requirement so far`;
}

export function getCannotMeetLine(count: number): string | null {
  return count > 0 ? `${count} ${plural('site', count)} can no longer meet it` : null;
}

export const SITE_ACHIEVEMENT_LABELS: Record<SiteAchievement, string> = {
  meeting: 'Meeting requirement',
  belowStillAchievable: 'Below requirement so far',
  cannotMeet: 'Can no longer meet it',
  met: 'Met the requirement',
  notMet: 'Did not meet the requirement',
};

export const INTERVAL_STATUS_LABELS: Record<IntervalResultStatus, string> = {
  met: 'Met',
  notMet: 'Not met',
  awaitingData: 'Awaiting Data',
  pending: 'Pending',
  inProgress: 'In Progress',
  excluded: 'Excluded — no operating days',
};

/** Square tooltip: "Week of Nov 23 · Nov 23–27, 2026 · Met: $455 vs ≥ $400 · Prorated (2 operating days)". */
export function getIntervalTooltip(interval: IntervalResult, unit: MeasureUnit, condition: TargetCondition['kind']): string {
  const parts = [interval.label, formatGoalDateRange(interval.start, interval.end)];
  const status = INTERVAL_STATUS_LABELS[interval.result];
  const target = interval.target.kind === 'range' ? formatIntervalTarget(interval.target, unit) : `${condition === 'atMost' ? '≤' : '≥'} ${formatIntervalTarget(interval.target, unit)}`;
  if (interval.result === 'excluded') parts.push(status);
  else if (interval.actual !== null) parts.push(`${status}: ${formatGoalValue(interval.actual, unit)} vs ${target}`);
  else parts.push(`${status} · target ${target}`);
  if (interval.isProrated && interval.operatingDays !== null) parts.push(`Prorated (${interval.operatingDays} operating ${plural('day', interval.operatingDays)})`);
  if (interval.isPartial) parts.push('Partial period');
  return parts.join(' · ');
}

/** Above this many intervals the strip is hidden and only the text is shown (§2.3). */
export const INTERVAL_STRIP_MAX = 26;

export function shouldShowIntervalStrip(intervals: readonly IntervalResult[] | null): boolean {
  return !!intervals && intervals.length > 0 && intervals.length <= INTERVAL_STRIP_MAX;
}

/** " per week" when a total is checked every interval ("$1,000 per week"); otherwise "". */
export function perIntervalSuffix(goal: Goal): string {
  const { pattern, measure } = goal.definition;
  if (pattern?.kind !== 'recurring' || measure.aggregation !== 'total') return '';
  return ` per ${cadenceNoun(pattern.cadence)}`;
}

/** Baseline without the label: "29.4% (SY 2025–26)", "57.2%–63.1% by site (SY 2025–26)", "Unavailable", "Not set". */
export function getBaselineValueText(goal: Goal): string {
  const b = goal.definition.baseline;
  const unit = goal.definition.measure.unit;
  if (!b) return 'Not set';
  if (b.status === 'unavailable') return 'Unavailable';
  const group = b.values.find(v => v.siteId === null);
  const per = perIntervalSuffix(goal);
  if (group?.value != null) return `${formatGoalValue(group.value, unit)}${per} (${b.periodLabel})`;
  const siteValues = b.values.map(v => v.value).filter((v): v is number => v !== null);
  if (siteValues.length === 0) return 'Unavailable';
  return `${formatGoalValue(Math.min(...siteValues), unit)}–${formatGoalValue(Math.max(...siteValues), unit)} by site (${b.periodLabel})`;
}

/** "Baseline 29.4% (SY 2025–26)", "Baselines 57.2%–63.1% by site (SY 2025–26)", "Baseline unavailable", "Baseline not set". */
export function getBaselineText(goal: Goal): string {
  const text = getBaselineValueText(goal);
  if (text === 'Unavailable' || text === 'Not set') return `Baseline ${text.toLowerCase()}`;
  return text.includes(' by site ') ? `Baselines ${text}` : `Baseline ${text}`;
}

/** "All Sites · 18 sites · Combined"; single-site goals omit the scope. */
export function getScopeLine(goal: Goal): string {
  const { sites, scope } = goal.definition;
  const count = sites.siteIds.length;
  const parts = [sites.label, `${count} ${plural('site', count)}`];
  if (count > 1 && scope) parts.push(scope === 'individual' ? 'Individual' : 'Combined');
  return parts.join(' · ');
}

/** Draft configuration line for the pattern: "Final result · May 1–26, 2028", "Recurring interval (weekly) · every week". */
export function describePattern(pattern: MeasurementPattern): string {
  if (pattern.kind === 'final') {
    return pattern.timing.kind === 'window'
      ? `Final result · ${formatGoalDateRange(pattern.timing.start, pattern.timing.end)}`
      : `Final result on ${formatGoalDate(pattern.timing.date)}`;
  }
  const noun = cadenceNoun(pattern.cadence);
  const how = pattern.successRequirement.kind === 'everyInterval' ? `every ${noun}` : `at least ${pattern.successRequirement.percent}% of ${noun}s`;
  return `Recurring interval (${pattern.cadence}) · ${how}`;
}

/** Revised badge tooltip (§8.3): "Target changed from ≥ 30% to ≥ 29.5% on Dec 1, 2026. Results use the revised target." */
export function getRevisionNote(goal: Goal): string | null {
  if (!goal.isRevised) return null;
  const revised = goal.results.history.find(h => h.action === 'Revised');
  const on = revised ? ` on ${formatGoalDate(revised.at.slice(0, 10))}` : '';
  const before = goal.originalDefinition ? formatTargetSummary(goal.originalDefinition) : null;
  const after = formatTargetSummary(goal.definition);
  if (before && before !== after) {
    return `Target changed from ${before} to ${after}${on}. Results use the revised target.`;
  }
  return `Revised${on}. Results use the revised definition.`;
}

// ─── Scale (rate and range variants) ──────────────────────────────────────────

/** Domain for a small horizontal scale: the values with 20% padding on each side, so ticks never sit on the edge. */
export function getScaleDomain(values: number[]): { min: number; max: number } {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || Math.abs(hi) * 0.1 || 1;
  return { min: lo - span * 0.2, max: hi + span * 0.2 };
}

/** Position of a value on the scale, 0–100 (%). */
export function scalePosition(value: number, domain: { min: number; max: number }): number {
  const p = ((value - domain.min) / (domain.max - domain.min)) * 100;
  return Math.max(0, Math.min(100, p));
}
