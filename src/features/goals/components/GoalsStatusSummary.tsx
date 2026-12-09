// NXT-78505 status summary: one count per lifecycle state, each a toggle for that status in the
// Status filter, then "Achieved X of Y completed" (Cancelled excluded, §8.4).
import React from 'react';
import { InfoTip } from '../../performanceComparison/components/InfoTip';
import type { GoalState } from '../types';
import type { StateCount } from '../ui/goalList';

interface GoalsStatusSummaryProps {
  /** Counts for the year with the KPI and Sites filters applied (not the Status filter, so every toggle stays visible). */
  counts: StateCount[];
  selectedStatuses: GoalState[];
  onToggleStatus: (state: GoalState) => void;
  achievement: { achieved: number; completed: number };
}

export const GoalsStatusSummary: React.FC<GoalsStatusSummaryProps> = ({ counts, selectedStatuses, onToggleStatus, achievement }) => {
  if (counts.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-2 text-sm" role="group" aria-label="Goals by status">
      {counts.map((c, i) => {
        const pressed = selectedStatuses.includes(c.state);
        return (
          <React.Fragment key={c.state}>
            {i > 0 && (
              <span className="text-gray-300" aria-hidden="true">
                ·
              </span>
            )}
            <button
              type="button"
              aria-pressed={pressed}
              title={pressed ? `Remove ${c.label} from the Status filter` : `Show only ${c.label} goals (adds to the Status filter)`}
              onClick={() => onToggleStatus(c.state)}
              className={`rounded-md px-2 py-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                pressed ? 'bg-indigo-50 text-indigo-700 font-semibold ring-1 ring-indigo-200' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {c.label} <span className="font-semibold">{c.count}</span>
            </button>
          </React.Fragment>
        );
      })}
      <span className="ml-3 inline-flex items-center gap-1.5 border-l border-gray-200 pl-4 text-gray-600">
        Achieved <span className="font-semibold">{achievement.achieved}</span> of <span className="font-semibold">{achievement.completed}</span> completed
        <InfoTip
          label="About the achievement count"
          text="Completed goals are Achieved, Not Achieved and Unable to Evaluate. Cancelled goals are excluded from achievement totals."
        />
      </span>
    </div>
  );
};
