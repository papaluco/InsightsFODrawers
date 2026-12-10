/**
 * Cancel Goal (NXT-78520, BRD §8.4). Pure: builds the cancelled record the service saves.
 *
 * Evaluation stops today; the goal and its results so far stay on record; it no longer counts in achievement
 * totals (goalList excludes Cancelled); it can still be cloned. PROTOTYPE: the results are trimmed here the way the
 * engine would leave them (G13 is the catalog example): intervals that hadn't finished are dropped and nothing is
 * "still needed". Production does this in the calculation engine.
 */

import type { IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY } from '../data/goalsCalendar';
import type { Goal, GoalProgress, GoalResults, GoalState, HistoryEntry, IntervalResult } from '../types';
import { formatGoalDate } from '../ui/goalFormat';
import { GOAL_STATE_LABELS } from '../ui/goalList';
import { SETUP_ACTOR } from '../setup/setupSave';

/** Draft, Scheduled and Active goals can be cancelled (§8.4). */
export const CANCELLABLE_STATES: readonly GoalState[] = ['draft', 'scheduled', 'active'];

/** Reason limit (Phase 9 prompt). */
export const CANCEL_REASON_MAX = 200;

export const canCancel = (goal: Pick<Goal, 'state'>) => CANCELLABLE_STATES.includes(goal.state);

/** The dialog's bullets (§8.4). */
export const CANCEL_CONSEQUENCES: readonly string[] = [
  'Evaluation stops today.',
  'The goal and its results so far stay on record.',
  "It won't count in achievement totals.",
  'You can still clone it later.',
];

/** Intervals that finished before the cancellation stay; the rest were never evaluated. */
const finished = (intervals: IntervalResult[] | null, today: IsoDate) => intervals?.filter(i => i.result !== 'pending' && i.result !== 'inProgress' && i.start < today) ?? null;

function stoppedProgress(p: GoalProgress): GoalProgress {
  if (p.variant === 'recurring') return { ...p, recurring: { ...p.recurring, remainingCount: 0, stillNeededCount: null } };
  if (p.variant === 'range') return { ...p, recurring: { ...p.recurring, remainingCount: 0, stillNeededCount: null } };
  if (p.variant === 'recurringIndividual') return { ...p, sitesCannotMeetCount: 0 };
  return p;
}

/**
 * The goal as Cancelled today with the optional reason, and a "Cancelled" history entry (previous state, reason).
 * Cancelling a goal that is already cancelled returns it unchanged (one history entry only).
 */
export function buildCancelledGoal(goal: Goal, reason: string, now: string, today: IsoDate = DEMO_TODAY): Goal {
  if (!canCancel(goal)) return goal;
  const trimmed = reason.trim().slice(0, CANCEL_REASON_MAX) || null;
  const cancelled: HistoryEntry = {
    at: now,
    actor: SETUP_ACTOR,
    action: 'Cancelled',
    changes: [{ field: 'Status', from: GOAL_STATE_LABELS[goal.state], to: 'Cancelled' }],
    note: trimmed,
    relatedGoalId: null,
  };
  const r = goal.results;
  const hadResults = r.progress.variant !== 'draft' && r.progress.variant !== 'noResults';
  const results: GoalResults = {
    ...r,
    // Cancelled goals aren't running, so they leave the "How goals are doing" summary.
    health: null,
    progress: stoppedProgress(r.progress),
    intervals: finished(r.intervals, today),
    siteSeries: r.siteSeries?.map(s => ({ ...s, intervals: finished(s.intervals, today) ?? [] })) ?? null,
    observations: [
      {
        tone: 'neutral',
        text: hadResults
          ? `Cancelled ${formatGoalDate(today)}: evaluation stopped, and the results so far are kept on record.`
          : `Cancelled ${formatGoalDate(today)} before any results were recorded.`,
      },
    ],
    history: [cancelled, ...r.history],
  };
  return { ...goal, state: 'cancelled', cancellation: { cancelledOn: today, cancelledBy: SETUP_ACTOR, reason: trimmed }, results };
}
