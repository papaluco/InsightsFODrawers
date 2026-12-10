// NXT-78511 goal card (goals spec §2.3, BRD §9). Shared frame: top row, statement, scope, progress
// by variant, footer. Outside selection mode a click anywhere opens details; in selection mode it
// toggles selection. Controls inside the card are marked data-card-ignore so they never trigger the card.
import React from 'react';
import { History, MapPin } from 'lucide-react';
import { getKpiDefinition } from '../../../../constants/kpiDefinitions';
import type { Goal } from '../../types';
import { getGoalHealth, getGoalShortName } from '../../ui/goalList';
import { GoalHealthBadge } from '../GoalHealthBadge';
import { getCardActions, getCardVariant, getRevisionNote, getScopeLine, getUnableToEvaluateNote, isBeforeMeasurement, isEvaluatingEndedGoal, type GoalCardAction } from '../../ui/goalCardView';
import { formatGoalDateRange } from '../../ui/goalFormat';
import { buildGoalStatement } from '../../ui/goalStatement';
import { getGoalTimingLabel } from '../../ui/goalTiming';
import { GoalStatusChip } from '../GoalStatusChip';
import { GoalActionsMenu } from './GoalActionsMenu';
import { GoalCardProgress } from './GoalCardProgress';

/** §8.3 Revised badge. The note is on hover and, for keyboard and screen readers, on focus via its accessible name. */
export const RevisedBadge: React.FC<{ note: string }> = ({ note }) => (
  <span
    data-card-ignore
    tabIndex={0}
    title={note}
    aria-label={`Revised. ${note}`}
    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
  >
    <History className="h-3.5 w-3.5" aria-hidden="true" />
    Revised
  </span>
);

interface GoalCardProps {
  goal: Goal;
  selectionMode: boolean;
  isSelected: boolean;
  onOpen: (goal: Goal) => void;
  onToggleSelected: (goalId: string) => void;
  onAction: (goal: Goal, action: GoalCardAction) => void;
  onContinueSetup: (goal: Goal) => void;
}

export const GoalCard: React.FC<GoalCardProps> = ({ goal, selectionMode, isSelected, onOpen, onToggleSelected, onAction, onContinueSetup }) => {
  const { definition } = goal;
  const kpi = getKpiDefinition(definition.kpi);
  const statement = buildGoalStatement(definition);
  const variant = getCardVariant(goal);
  const timing = getGoalTimingLabel(goal);
  const revisionNote = getRevisionNote(goal);
  const isDraft = goal.state === 'draft';
  const health = getGoalHealth(goal);

  const handleCardClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-card-ignore]')) return;
    if (selectionMode) onToggleSelected(goal.id);
    else onOpen(goal);
  };

  const border = isSelected ? 'border-primary ring-2 ring-primary' : isDraft ? 'border-dashed border-gray-300' : 'border-gray-200';

  return (
    // The statement button below is the keyboard way in; this click handler only widens the mouse target.
    <article onClick={handleCardClick} className={`flex h-full cursor-pointer flex-col rounded-lg border bg-white p-4 shadow-sm transition-shadow hover:shadow-md ${border}`}>
      {/* Top row */}
      <div className="flex items-center gap-2">
        {selectionMode && (
          <input
            type="checkbox"
            data-card-ignore
            checked={isSelected}
            onChange={() => onToggleSelected(goal.id)}
            aria-label={`Select: ${statement}`}
            className="h-4 w-4 shrink-0 accent-primary"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-gray-700" title={kpi.name}>
          {kpi.name}
        </span>
        <GoalStatusChip state={goal.state} info={goal.state === 'unableToEvaluate' ? getUnableToEvaluateNote(goal) : null} evaluating={isEvaluatingEndedGoal(goal)} />
        {/* How a running goal is doing today (Summary card counts, Phase 10 review); "Not measured yet" isn't repeated here. */}
        {health && health !== 'notMeasured' && <GoalHealthBadge health={health} compact />}
        {revisionNote && <RevisedBadge note={revisionNote} />}
        <GoalActionsMenu actions={getCardActions(goal)} goalName={getGoalShortName(goal)} onAction={action => onAction(goal, action)} />
      </div>

      {/* Statement, 2 lines (full text on hover). Enter opens details; in selection mode the checkbox is the control. */}
      <button
        type="button"
        tabIndex={selectionMode ? -1 : 0}
        data-goal-statement={goal.id}
        title={statement}
        aria-label={selectionMode ? undefined : `View details: ${statement}`}
        className="mt-2 min-h-[2.5rem] rounded text-left text-sm font-medium leading-5 text-gray-900 line-clamp-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        {statement}
      </button>

      {/* Scope */}
      <p className="mt-1 flex items-center gap-1 truncate text-xs text-gray-500">
        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className="truncate">{getScopeLine(goal)}</span>
      </p>

      {/* Progress by variant (§2.3) */}
      <div className="mt-3 flex flex-1 flex-col gap-2 border-t border-gray-100 pt-3">
        <GoalCardProgress goal={goal} variant={variant} beforeWindow={isBeforeMeasurement(goal)} onContinueSetup={() => onContinueSetup(goal)} />
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3 text-xs text-gray-500">
        <span>{definition.dates ? formatGoalDateRange(definition.dates.start, definition.dates.end) : 'Dates not set'}</span>
        {timing && <span className="font-medium text-gray-700">{timing}</span>}
      </div>
    </article>
  );
};

/** Loading skeleton with the card's footprint (inline animate-pulse, as in the AppHealth dashboards). */
export const GoalCardSkeleton: React.FC = () => (
  <div className="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm animate-pulse" aria-hidden="true">
    <div className="flex items-center gap-2">
      <div className="h-2 w-2 rounded-full bg-gray-200" />
      <div className="h-3 w-24 rounded bg-gray-200" />
      <div className="ml-auto h-5 w-16 rounded-full bg-gray-200" />
    </div>
    <div className="h-3 w-full rounded bg-gray-100" />
    <div className="h-3 w-4/5 rounded bg-gray-100" />
    <div className="h-3 w-1/2 rounded bg-gray-100" />
    <div className="mt-2 h-8 w-full rounded bg-gray-100" />
    <div className="h-3 w-2/3 rounded bg-gray-100" />
    <div className="mt-2 flex justify-between">
      <div className="h-3 w-28 rounded bg-gray-100" />
      <div className="h-3 w-20 rounded bg-gray-100" />
    </div>
  </div>
);
