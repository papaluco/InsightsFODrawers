// NXT-78505 placeholder card for the page shell. The full card (NXT-78511: progress by variant,
// baseline, target, sites, Revised badge, actions menu) replaces it in the cards phase.
import React from 'react';
import { CalendarDays } from 'lucide-react';
import { getKpiDefinition } from '../../../constants/kpiDefinitions';
import type { Goal } from '../types';
import { buildGoalStatement } from '../ui/goalStatement';
import { getGoalTimingLabel } from '../ui/goalTiming';
import { GoalStatusChip } from './GoalStatusChip';

const CARD_BASE =
  'flex h-full w-full flex-col gap-3 rounded-xl border bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50';

const CardBody: React.FC<{ goal: Goal }> = ({ goal }) => {
  const timing = getGoalTimingLabel(goal);
  return (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-gray-900">{getKpiDefinition(goal.definition.kpi).name}</span>
        <GoalStatusChip state={goal.state} />
      </span>
      <span className="block text-sm text-gray-700 leading-snug">{buildGoalStatement(goal.definition)}</span>
      {timing && (
        <span className="mt-auto flex items-center gap-1.5 text-xs text-gray-500">
          <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
          {timing}
        </span>
      )}
    </>
  );
};

interface GoalPlaceholderCardProps {
  goal: Goal;
  selectionMode: boolean;
  isSelected: boolean;
  onOpen: (goal: Goal) => void;
  onToggleSelected: (goalId: string) => void;
}

/**
 * Outside selection mode the whole card is a button (Enter or click opens the goal). In selection
 * mode it is a label for its checkbox, so a click anywhere, or Space on the checkbox, selects it.
 */
export const GoalPlaceholderCard: React.FC<GoalPlaceholderCardProps> = ({ goal, selectionMode, isSelected, onOpen, onToggleSelected }) => {
  if (selectionMode) {
    return (
      <label className={`${CARD_BASE} cursor-pointer focus-within:ring-2 focus-within:ring-primary/50 ${isSelected ? 'border-primary ring-1 ring-primary' : 'border-gray-200'}`}>
        <span className="flex items-center gap-2 text-xs font-semibold text-gray-500">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggleSelected(goal.id)}
            className="h-4 w-4 accent-primary"
          />
          {isSelected ? 'Selected' : 'Select'}
        </span>
        <CardBody goal={goal} />
      </label>
    );
  }
  return (
    <button type="button" onClick={() => onOpen(goal)} className={`${CARD_BASE} border-gray-200`}>
      <CardBody goal={goal} />
    </button>
  );
};

/** Loading skeleton, same footprint as a card (inline animate-pulse, as in the AppHealth dashboards). */
export const GoalCardSkeleton: React.FC = () => (
  <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-5 shadow-sm animate-pulse" aria-hidden="true">
    <div className="flex items-center justify-between gap-2">
      <div className="h-4 w-28 rounded bg-gray-200" />
      <div className="h-5 w-16 rounded-full bg-gray-200" />
    </div>
    <div className="h-3 w-full rounded bg-gray-100" />
    <div className="h-3 w-5/6 rounded bg-gray-100" />
    <div className="h-3 w-2/3 rounded bg-gray-100" />
    <div className="mt-2 h-3 w-24 rounded bg-gray-100" />
  </div>
);
