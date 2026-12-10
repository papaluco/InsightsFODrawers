// NXT-78511 card actions menu (§8, §12 eligibility). Ineligible actions are hidden, not disabled.
// Behavior (keyboard, focus, portal) lives in ActionMenu.
import React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { GOAL_CARD_ACTION_LABELS, type GoalCardAction } from '../../ui/goalCardView';
import { ActionMenu } from '../ActionMenu';

interface GoalActionsMenuProps {
  actions: GoalCardAction[];
  /** For the button's accessible name, e.g. "Lunch participation, All Sites". */
  goalName: string;
  onAction: (action: GoalCardAction) => void;
}

export const GoalActionsMenu: React.FC<GoalActionsMenuProps> = ({ actions, goalName, onAction }) => (
  <ActionMenu
    items={actions.map(action => ({ id: action, label: GOAL_CARD_ACTION_LABELS[action], danger: action === 'cancel' }))}
    onSelect={onAction}
    label={`Actions for ${goalName}`}
    trigger={<MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
    triggerClassName="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
  />
);
