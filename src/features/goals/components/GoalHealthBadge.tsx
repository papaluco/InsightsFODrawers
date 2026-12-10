// How a running goal is doing today (Phase 10 review): the Summary card's counts, the card label and the drawer
// header label share these icons and colors. Never color alone: every state has an icon and text (§15.2).
import React from 'react';
import type { GoalHealth } from '../types';
import { GOAL_HEALTH_LABELS } from '../ui/goalList';
import { HEALTH_STYLE } from './goalHealthStyle';

/** Card labels are shorter so the card's top row fits; the full label is the accessible name and tooltip. */
const SHORT_LABELS: Record<GoalHealth, string> = {
  meeting: 'Meeting',
  notMeeting: 'Not meeting',
  cannotSucceed: "Can't succeed",
  notMeasured: 'Not measured yet',
};

interface GoalHealthBadgeProps {
  health: GoalHealth;
  /** Cards use the short label. */
  compact?: boolean;
}

export const GoalHealthBadge: React.FC<GoalHealthBadgeProps> = ({ health, compact = false }) => {
  const { icon: Icon, text, border } = HEALTH_STYLE[health];
  const label = GOAL_HEALTH_LABELS[health];
  return (
    <span
      title={`${label} (as of today)`}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border bg-white px-2 py-0.5 text-xs font-semibold ${border} ${text}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {compact ? (
        <>
          <span aria-hidden="true">{SHORT_LABELS[health]}</span>
          <span className="sr-only">{label}</span>
        </>
      ) : (
        label
      )}
    </span>
  );
};
