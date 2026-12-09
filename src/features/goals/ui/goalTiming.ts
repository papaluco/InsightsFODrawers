/**
 * Card timing labels (NXT-78511, BRD §9), in calendar days from DEMO_TODAY:
 * "Starts in 26 days", "9 days remaining", "Ends today", "Ended Nov 6, 2026", "Cancelled Oct 15, 2026".
 */

import { diffDays, type IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY } from '../data/goalsCalendar';
import type { Goal } from '../types';
import { formatGoalDate } from './goalFormat';

const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * The timing label for a goal's card, or null when there is nothing to say
 * (a Draft without dates, or a Draft whose dates have already started: Drafts aren't running).
 */
export function getGoalTimingLabel(goal: Pick<Goal, 'state' | 'cancellation' | 'definition'>, today: IsoDate = DEMO_TODAY): string | null {
  if (goal.state === 'cancelled') {
    return goal.cancellation ? `Cancelled ${formatGoalDate(goal.cancellation.cancelledOn)}` : 'Cancelled';
  }

  const dates = goal.definition.dates;
  if (!dates) return null;

  const daysToStart = diffDays(today, dates.start);
  const daysToEnd = diffDays(today, dates.end);

  if (goal.state === 'draft') return daysToStart > 0 ? `Starts in ${days(daysToStart)}` : null;

  if (goal.state === 'achieved' || goal.state === 'notAchieved' || goal.state === 'unableToEvaluate') {
    return `Ended ${formatGoalDate(dates.end)}`;
  }

  // Scheduled and Active.
  if (daysToStart > 0) return `Starts in ${days(daysToStart)}`;
  if (daysToEnd === 0) return 'Ends today';
  if (daysToEnd > 0) return `${days(daysToEnd)} remaining`;
  return `Ended ${formatGoalDate(dates.end)}`;
}
