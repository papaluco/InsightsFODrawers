// NXT-78511 card actions menu (§8, §12 eligibility). Ineligible actions are hidden, not disabled.
// Keyboard: Enter/Space/ArrowDown on ⋯ opens and focuses the first item; arrows, Home and End move;
// Esc or Tab closes and Esc returns focus to ⋯. Clicks never reach the card.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { MoreHorizontal } from 'lucide-react';
import { useCloseOnEscape, useCloseOnOutsideClick, useFloatingPosition } from '../../../../components/Common/useFloatingDropdown';
import { GOAL_CARD_ACTION_LABELS, type GoalCardAction } from '../../ui/goalCardView';

interface GoalActionsMenuProps {
  actions: GoalCardAction[];
  /** For the button's accessible name, e.g. "Lunch participation, All Sites". */
  goalName: string;
  onAction: (action: GoalCardAction) => void;
}

export const GoalActionsMenu: React.FC<GoalActionsMenuProps> = ({ actions, goalName, onAction }) => {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const close = useCallback(() => setIsOpen(false), []);
  const closeAndFocusTrigger = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);
  useCloseOnOutsideClick([wrapperRef, menuRef], isOpen, close);
  useCloseOnEscape(isOpen, closeAndFocusTrigger);
  const menuStyle = useFloatingPosition(triggerRef, menuRef, isOpen);

  // Focus the first item once the menu is positioned and visible.
  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => itemRefs.current[0]?.focus());
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  const focusItem = (index: number) => {
    const count = actions.length;
    itemRefs.current[(index + count) % count]?.focus();
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    const current = itemRefs.current.findIndex(el => el === document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusItem(current + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusItem(current - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusItem(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusItem(actions.length - 1);
    } else if (e.key === 'Tab') {
      close();
    }
  };

  const choose = (action: GoalCardAction) => {
    closeAndFocusTrigger();
    onAction(action);
  };

  return (
    <div ref={wrapperRef} data-card-ignore className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${goalName}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={e => {
          e.stopPropagation();
          setIsOpen(open => !open);
        }}
        onKeyDown={e => {
          if (e.key === 'ArrowDown' && !isOpen) {
            e.preventDefault();
            setIsOpen(true);
          }
        }}
        className="rounded-md p-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      {isOpen &&
        ReactDOM.createPortal(
          // React events bubble through portals to the card, so stop them here.
          <div
            ref={menuRef}
            role="menu"
            aria-label={`Actions for ${goalName}`}
            style={menuStyle}
            onClick={e => e.stopPropagation()}
            onKeyDown={handleMenuKeyDown}
            className="w-44 overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl"
          >
            {actions.map((action, i) => (
              <button
                key={action}
                ref={el => (itemRefs.current[i] = el)}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => choose(action)}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-50 focus:bg-indigo-50 focus:outline-none ${
                  action === 'cancel' ? 'text-red-700' : 'text-gray-700'
                }`}
              >
                {GOAL_CARD_ACTION_LABELS[action]}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
};
