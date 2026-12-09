// NXT-78511 §8.1 lifecycle chip. Every state has text and an icon, never color alone (§15.2).
// Outcomes use the insights* tokens (user-configurable colors). Not the Onboarding StatusChip,
// because its tones are raw emerald/red.
import React from 'react';
import { Activity, Ban, CalendarClock, CheckCircle2, HelpCircle, Hourglass, PencilLine, XCircle, type LucideIcon } from 'lucide-react';
import { InfoTip } from '../../performanceComparison/components/InfoTip';
import type { GoalState } from '../types';
import { GOAL_STATE_LABELS } from '../ui/goalList';

const STATE_STYLE: Record<GoalState, { icon: LucideIcon; className: string }> = {
  active: { icon: Activity, className: 'border-indigo-200 bg-indigo-50 text-indigo-700' },
  scheduled: { icon: CalendarClock, className: 'border-slate-200 bg-slate-100 text-slate-600' },
  draft: { icon: PencilLine, className: 'border-gray-200 bg-gray-100 text-gray-700' },
  achieved: { icon: CheckCircle2, className: 'border-insightsFavorable bg-white text-insightsFavorable' },
  notAchieved: { icon: XCircle, className: 'border-insightsUnfavorable bg-white text-insightsUnfavorable' },
  unableToEvaluate: { icon: HelpCircle, className: 'border-insightsNeutral bg-white text-insightsNeutral' },
  cancelled: { icon: Ban, className: 'border-gray-200 bg-gray-100 text-gray-500' },
};

interface GoalStatusChipProps {
  state: GoalState;
  /** Explanation behind an info icon next to the chip, e.g. why a goal is Unable to Evaluate. */
  info?: string | null;
  /**
   * A goal activated after its dates ended (BRD §8.2) is Active in the data until the engine sets its outcome,
   * but reads "Evaluating" so it isn't mistaken for a running goal (Phase 9 review).
   */
  evaluating?: boolean;
}

const EVALUATING_STYLE = { icon: Hourglass, className: 'border-slate-200 bg-slate-100 text-slate-700', label: 'Evaluating' };

export const GoalStatusChip: React.FC<GoalStatusChipProps> = ({ state, info, evaluating = false }) => {
  const { icon: Icon, className, label } = evaluating ? EVALUATING_STYLE : { ...STATE_STYLE[state], label: GOAL_STATE_LABELS[state] };
  const chip = (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${className}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      {label}
    </span>
  );
  if (!info) return chip;
  return (
    <span className="inline-flex items-center gap-1">
      {chip}
      {/* data-card-ignore: hovering or clicking the info icon never opens the card. */}
      <span data-card-ignore className="inline-flex">
        <InfoTip label={`Why this goal is ${GOAL_STATE_LABELS[state]}`} text={info} align="end" />
      </span>
    </span>
  );
};
