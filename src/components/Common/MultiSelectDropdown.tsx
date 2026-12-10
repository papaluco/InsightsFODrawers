import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { ChevronDown, X, Search, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface MultiSelectDropdownProps {
  label: string;
  options: SelectOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
  maxListHeight?: number;
  /** Button text when every option is selected. Defaults to the "N selected" count. */
  allSelectedLabel?: string;
  /** Button text when nothing is selected. Defaults to "All {label}" (Usage filters treat empty as all). */
  emptyLabel?: string;
  /** Keeps the label for screen readers only, for compact toolbars. Off by default. */
  hideLabel?: boolean;
  /**
   * 'field': full-height form field matching the Onboarding/Reports filter card (FilterCard, filterFieldCls), so it
   * lines up with native selects there (Goals filters). 'default' (the default) is unchanged.
   */
  variant?: 'default' | 'field';
}

// Search, Select All/Clear and footer rows around the option list, for deciding whether to open upward.
const DROPDOWN_CHROME_HEIGHT = 110;

export const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = React.memo(({
  label,
  options,
  selected,
  onChange,
  placeholder = 'Search...',
  maxListHeight = 240,
  allSelectedLabel,
  emptyLabel,
  hideLabel = false,
  variant = 'default',
}) => {
  const field = variant === 'field';
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Position the portal dropdown under the trigger button
  const positionDropdown = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      // Open upward when the menu won't fit below the trigger and there's more room above
      // (e.g. near the bottom of the screen), and never grow past the available space.
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const openUpward = spaceBelow < maxListHeight + DROPDOWN_CHROME_HEIGHT && spaceAbove > spaceBelow;
      setDropdownStyle({
        position: 'fixed',
        ...(openUpward ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
        maxHeight: openUpward ? spaceAbove : spaceBelow,
        left: rect.left,
        width: Math.max(rect.width, 240),
        zIndex: 9999,
      });
    }
  };

  // Latest positioner for the scroll listener, which is only registered while the menu is open.
  const positionDropdownRef = useRef(positionDropdown);
  positionDropdownRef.current = positionDropdown;

  const openDropdown = () => {
    positionDropdown();
    setIsOpen(true);
  };

  const closeDropdown = () => {
    setIsOpen(false);
    setSearch('');
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !dropdownRef.current?.contains(target)
      ) {
        closeDropdown();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        closeDropdown();
      }
    };
    const isInsideMenu = (e: Event) => e.target instanceof Node && !!dropdownRef.current?.contains(e.target);
    // The user scrolling the page (wheel or touch outside the menu) closes it, as before.
    // Scrolling inside the menu's own option list never does.
    const handleUserScroll = (e: Event) => {
      if (!isInsideMenu(e)) closeDropdown();
    };
    // Any other scroll outside the menu (e.g. the page shortening after Clear, which moves its
    // scroll position) keeps the menu open and moves it with its trigger.
    const handleScroll = (e: Event) => {
      if (!isInsideMenu(e)) positionDropdownRef.current();
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('wheel', handleUserScroll, { capture: true, passive: true });
    document.addEventListener('touchmove', handleUserScroll, { capture: true, passive: true });
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('wheel', handleUserScroll, { capture: true });
      document.removeEventListener('touchmove', handleUserScroll, { capture: true });
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [isOpen]);

  const filtered = useMemo(() =>
    search
      ? options.filter(o => o.label.toLowerCase().includes(search.toLowerCase()))
      : options,
    [options, search]
  );

  const toggle = (value: string) => {
    onChange(selected.includes(value)
      ? selected.filter(v => v !== value)
      : [...selected, value]
    );
  };

  const selectAll = () => onChange(options.map(o => o.value));
  const clear = () => onChange([]);

  const displayLabel =
    selected.length === 0
      ? (emptyLabel ?? `All ${label}`)
      : allSelectedLabel !== undefined && selected.length === options.length
        ? allSelectedLabel
      : selected.length === 1
        ? (options.find(o => o.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  const dropdown = isOpen ? ReactDOM.createPortal(
    <div
      ref={dropdownRef}
      style={dropdownStyle}
      className="flex flex-col bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
    >
      {/* Search */}
      <div className="shrink-0 px-2 pt-2 pb-1.5 border-b border-gray-100">
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={placeholder}
            className="w-full pl-6 pr-2 py-1 text-xs border border-gray-200 rounded-lg focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none"
            autoFocus
          />
        </div>
      </div>

      {/* Select All / Clear */}
      <div className="shrink-0 flex items-center justify-between px-3 py-1.5 bg-slate-50 border-b border-gray-100">
        <button
          type="button"
          onClick={selectAll}
          className="text-[11px] font-semibold text-indigo-600 hover:underline"
        >
          Select All
        </button>
        <span className="text-gray-300">|</span>
        <button
          type="button"
          onClick={clear}
          className="text-[11px] font-semibold text-gray-400 hover:text-gray-600 hover:underline"
        >
          Clear
        </button>
      </div>

      {/* Option list */}
      <div className="min-h-0 overflow-y-auto overscroll-contain" style={{ maxHeight: maxListHeight }}>
        {filtered.length === 0 ? (
          <div className="px-3 py-4 text-xs text-gray-400 italic text-center">
            No matches
          </div>
        ) : (
          filtered.map(option => {
            const isSelected = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggle(option.value)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors
                  ${isSelected ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700 hover:bg-gray-50'}`}
              >
                <div className={`w-4 h-4 flex-shrink-0 rounded border-[1.5px] flex items-center justify-center transition-colors
                  ${isSelected ? 'bg-indigo-600 border-indigo-600' : 'border-gray-300 bg-white'}`}
                >
                  {isSelected && <Check size={10} className="text-white" strokeWidth={3} />}
                </div>
                <span className="truncate">{option.label}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Selected count footer */}
      {selected.length > 0 && (
        <div className="shrink-0 px-3 py-1.5 bg-indigo-50 border-t border-indigo-100 text-[11px] text-indigo-600 font-semibold">
          {selected.length} of {options.length} selected
        </div>
      )}
    </div>,
    document.body
  ) : null;

  return (
    <div className={field ? 'flex flex-col' : 'flex flex-col gap-1'}>
      <label className={hideLabel ? 'sr-only' : field ? 'mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400' : 'text-[10px] font-bold text-gray-400 uppercase tracking-widest'}>
        {label}
      </label>
      <button
        ref={triggerRef}
        type="button"
        aria-label={hideLabel ? `${label}: ${displayLabel}` : undefined}
        onClick={() => isOpen ? closeDropdown() : openDropdown()}
        className={field
          ? `w-full flex items-center justify-between text-sm leading-5 border rounded-lg px-3 py-2.5 bg-white shadow-sm outline-none transition-colors text-gray-900
            ${isOpen ? 'border-indigo-400 ring-2 ring-indigo-200' : 'border-gray-200 hover:border-gray-300'}
            ${selected.length > 0 ? 'font-semibold' : ''}`
          : `w-full flex items-center justify-between text-sm border rounded-lg px-2 py-1.5 bg-white outline-none transition-colors
          ${isOpen ? 'border-indigo-400 ring-2 ring-indigo-200' : 'border-gray-200 hover:border-gray-300'}
          ${selected.length > 0 ? 'text-indigo-700 font-semibold' : 'text-gray-500'}`}
      >
        <span className="truncate text-left">{displayLabel}</span>
        {selected.length > 0 ? (
          <X
            size={13}
            className="ml-1 flex-shrink-0 text-indigo-400 hover:text-indigo-600"
            onClick={e => { e.stopPropagation(); clear(); }}
          />
        ) : (
          <ChevronDown size={field ? 16 : 13} className={`ml-1 flex-shrink-0 ${field ? 'text-gray-500' : 'text-gray-400'}`} />
        )}
      </button>
      {dropdown}
    </div>
  );
});

MultiSelectDropdown.displayName = 'MultiSelectDropdown';
