// A button that opens a menu of actions: the card's ⋯ menu (NXT-78511) and the edit bar's More menu (NXT-78518).
// Keyboard: Enter/Space/ArrowDown on the button opens it and focuses the first item; arrows, Home and End move;
// Esc or Tab closes, and Esc returns focus to the button. The menu is portaled and positioned by the app's
// floating-dropdown hooks. Clicks never reach a surrounding card.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { useCloseOnEscape, useCloseOnOutsideClick, useFloatingPosition } from '../../../components/Common/useFloatingDropdown';

export interface ActionMenuItem<T extends string> {
  id: T;
  label: string;
  /** Destructive actions (Cancel Goal) read in red; the label says what they do. */
  danger?: boolean;
}

interface ActionMenuProps<T extends string> {
  items: ReadonlyArray<ActionMenuItem<T>>;
  onSelect: (id: T) => void;
  /** Accessible name of the button and the menu, e.g. "Actions for Lunch participation, All Sites". */
  label: string;
  /** What the button shows. */
  trigger: React.ReactNode;
  triggerClassName: string;
  /** Tailwind width of the menu. */
  menuWidth?: string;
}

export function ActionMenu<T extends string>({ items, onSelect, label, trigger, triggerClassName, menuWidth = 'w-44' }: ActionMenuProps<T>) {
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
    const count = items.length;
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
      focusItem(items.length - 1);
    } else if (e.key === 'Tab') {
      close();
    }
  };

  const choose = (id: T) => {
    closeAndFocusTrigger();
    onSelect(id);
  };

  return (
    <div ref={wrapperRef} data-card-ignore className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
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
        className={triggerClassName}
      >
        {trigger}
      </button>
      {isOpen &&
        ReactDOM.createPortal(
          // React events bubble through portals to the card, so stop them here.
          <div
            ref={menuRef}
            role="menu"
            aria-label={label}
            style={menuStyle}
            onClick={e => e.stopPropagation()}
            onKeyDown={handleMenuKeyDown}
            className={`${menuWidth} overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-xl`}
          >
            {items.map((item, i) => (
              <button
                key={item.id}
                ref={el => (itemRefs.current[i] = el)}
                type="button"
                role="menuitem"
                tabIndex={-1}
                onClick={() => choose(item.id)}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-50 focus:bg-indigo-50 focus:outline-none ${item.danger ? 'text-red-700' : 'text-gray-700'}`}
              >
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
