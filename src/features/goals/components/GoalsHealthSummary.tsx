// NXT-78505 Summary card (Phase 10 review): how the year's running goals (Active and Scheduled) are doing today,
// for a director's "are we good?" question. A snapshot of current results against targets, never a forecast.
// Each count filters the cards; "Needs attention" is Not meeting target + Can no longer succeed. Follows the year,
// KPI and Sites filters (not Status). Collapsible like the Filters card, with the counts in its header when closed.
import React, { useState } from 'react';
import { AlertTriangle, PieChart } from 'lucide-react';
import { FilterCard } from '../../onboarding/components/ui/FilterCard';
import { InfoTip } from '../../performanceComparison/components/InfoTip';
import { DEMO_TODAY } from '../data/goalsCalendar';
import { formatGoalMonthDay } from '../ui/goalFormat';
import { GOAL_HEALTH_LABELS, GOAL_HEALTH_ORDER, type HealthFilter, type HealthSummary } from '../ui/goalList';
import { HEALTH_STYLE } from './goalHealthStyle';

interface GoalsHealthSummaryProps {
  summary: HealthSummary;
  /** The count currently filtering the cards, if any. */
  selected: HealthFilter | null;
  onSelect: (filter: HealthFilter | null) => void;
  achievement: { achieved: number; completed: number };
  yearLabel: string;
}

const COMPACT: Record<string, string> = {
  meeting: 'meeting',
  notMeeting: 'not meeting',
  cannotSucceed: "can't succeed",
  notMeasured: 'not measured yet',
};

export const GoalsHealthSummary: React.FC<GoalsHealthSummaryProps> = ({ summary, selected, onSelect, achievement, yearLabel }) => {
  const [isOpen, setIsOpen] = useState(true);
  const toggle = (filter: HealthFilter) => onSelect(selected === filter ? null : filter);
  const asOf = `as of ${formatGoalMonthDay(DEMO_TODAY)}`;
  // Closed: the counts move into the header so the card still answers the question at a glance.
  const subtitle = isOpen
    ? `${yearLabel} · ${asOf}`
    : summary.running
      ? `${GOAL_HEALTH_ORDER.map(h => `${summary.counts[h]} ${COMPACT[h]}`).join(' · ')} · ${asOf}`
      : `No running goals in ${yearLabel}`;

  return (
    <FilterCard
      title="Summary"
      // A closed icon: the gauge's open-bottom circle read as a clipped letter beside the title (review).
      icon={<PieChart size={18} className="text-slate-500" aria-hidden="true" />}
      subtitle={subtitle}
      isOpen={isOpen}
      onToggle={() => setIsOpen(o => !o)}
      gridClassName="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {summary.running === 0 ? (
        <p className="col-span-full text-sm text-gray-600">No running goals in {yearLabel}. Active and Scheduled goals appear here.</p>
      ) : (
        GOAL_HEALTH_ORDER.map(h => {
          const { icon: Icon, text } = HEALTH_STYLE[h];
          const pressed = selected === h;
          return (
            <button
              key={h}
              type="button"
              aria-pressed={pressed}
              disabled={summary.counts[h] === 0 && !pressed}
              onClick={() => toggle(h)}
              title={pressed ? 'Show all goals again' : `Show only goals ${GOAL_HEALTH_LABELS[h].toLowerCase()}`}
              className={`flex flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-default disabled:opacity-60 ${
                pressed ? 'border-primary bg-indigo-50 ring-1 ring-primary' : 'border-gray-200 bg-white hover:bg-gray-50'
              }`}
            >
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${text}`}>
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {GOAL_HEALTH_LABELS[h]}
              </span>
              <span className="text-2xl font-bold text-gray-900">{summary.counts[h]}</span>
            </button>
          );
        })
      )}

      <div className="col-span-full flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
        {summary.running > 0 && (
          <button
            type="button"
            aria-pressed={selected === 'needsAttention'}
            disabled={summary.needsAttention === 0 && selected !== 'needsAttention'}
            onClick={() => toggle('needsAttention')}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:cursor-default disabled:opacity-60 ${
              selected === 'needsAttention'
                ? 'border-primary bg-primary text-white'
                : 'border-insightsUnfavorable bg-white text-insightsUnfavorable hover:bg-gray-50'
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Needs attention {summary.needsAttention}
          </button>
        )}
        <span className="inline-flex items-center gap-1.5">
          {summary.running} running {summary.running === 1 ? 'goal' : 'goals'}
          {/* Opens upward: the card clips anything below its bottom edge (Phase 10 review). */}
          <InfoTip
            placement="above"
            label="About this summary"
            text="Running goals are Active and Scheduled. Each shows where it stands today from results recorded so far, not whether it will succeed. Needs attention = Not meeting target + Can no longer succeed."
          />
        </span>
        <span className="text-gray-300" aria-hidden="true">
          |
        </span>
        <span className="inline-flex items-center gap-1.5">
          Achieved <span className="font-semibold">{achievement.achieved}</span> of <span className="font-semibold">{achievement.completed}</span> completed
          <InfoTip
            placement="above"
            label="About the achievement count"
            text="Completed goals are Achieved, Not Achieved and Unable to Evaluate. Cancelled goals are excluded from achievement totals."
            align="end"
          />
        </span>
      </div>
    </FilterCard>
  );
};
