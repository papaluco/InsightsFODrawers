// NXT-78505 status pills with counts, in the Onboarding list's style (Phase 10 review). "All goals" clears the
// Status filter; each status pill toggles that status in it. When a Summary count filters the cards, a chip at the
// end says so and clears it. The achievement count lives in the Summary card.
import React from 'react';
import { X } from 'lucide-react';
import type { GoalStatus, StateCount } from '../ui/goalList';

interface GoalsStatusSummaryProps {
  /** Counts for the year with the KPI and Sites filters applied (not the Status filter, so every pill stays visible). */
  counts: StateCount[];
  selectedStatuses: GoalStatus[];
  onToggleStatus: (state: GoalStatus) => void;
  onClearStatuses: () => void;
  /** The Summary count filtering the cards ("Needs attention"), or null. */
  healthFilterLabel: string | null;
  onClearHealth: () => void;
}

const pill = (pressed: boolean) =>
  `rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
    pressed ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
  }`;
const count = (pressed: boolean) => `ml-1 text-xs ${pressed ? 'text-white/80' : 'text-gray-400'}`;

export const GoalsStatusSummary: React.FC<GoalsStatusSummaryProps> = ({ counts, selectedStatuses, onToggleStatus, onClearStatuses, healthFilterLabel, onClearHealth }) => {
  if (counts.length === 0) return null;
  const total = counts.reduce((sum, c) => sum + c.count, 0);
  const all = selectedStatuses.length === 0;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Goals by status">
        <button type="button" aria-pressed={all} onClick={onClearStatuses} title="Show goals of every status" className={pill(all)}>
          All goals <span className={count(all)}>{total}</span>
        </button>
        {counts.map(c => {
          const pressed = selectedStatuses.includes(c.state);
          return (
            <button
              key={c.state}
              type="button"
              aria-pressed={pressed}
              title={pressed ? `Remove ${c.label} from the Status filter` : `Show ${c.label} goals (adds to the Status filter)`}
              onClick={() => onToggleStatus(c.state)}
              className={pill(pressed)}
            >
              {c.label} <span className={count(pressed)}>{c.count}</span>
            </button>
          );
        })}
      </div>
      {healthFilterLabel && (
        <button
          type="button"
          onClick={onClearHealth}
          aria-label={`Showing: ${healthFilterLabel}. Show all goals again`}
          className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700 hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          Showing: {healthFilterLabel}
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};
