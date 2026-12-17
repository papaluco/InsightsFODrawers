import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, RotateCcw, Search, X } from "lucide-react";
import type { ComparisonKpiName } from "./comparisonKpis";
import { clearKpiFilter, getSelectedKpis, SELECT_ALL_KPIS, toggleKpiFilter } from "./comparisonScope";
import { useComparisonStore } from "./useComparisonStore";

/** KPI menu geometry, matching the design reference (240px wide, fixed to the trigger). */
const MENU_WIDTH = 240;
const MENU_GAP = 4;
const VIEWPORT_MARGIN = 8;
const MENU_MIN_HEIGHT = 200;
const MENU_MAX_HEIGHT = 380;

interface MenuPosition {
  top?: number;
  bottom?: number;
  left: number;
  maxHeight: number;
}

interface ComparisonFiltersProps {
  /** KPIs the user may view, in display order — the only KPIs the filter offers. */
  availableKpis: ComparisonKpiName[];
  darkMode: boolean;
}

/**
 * Analysis filters (NXT-77202), shown in the KPI Comparison title row: KPI filter (default all
 * authorized KPIs), Needs Attention toggle, and Clear Filters, which resets only these two —
 * never either comparison side. They scope the Summary, KPI Comparison, Site Drivers,
 * Copy/Download and Schoolie (the Needs Attention rules live in NXT-77217).
 */
export const ComparisonFilters: React.FC<ComparisonFiltersProps> = ({ availableKpis, darkMode }) => {
  const kpiFilter = useComparisonStore((s) => s.kpiFilter);
  const needsAttentionOnly = useComparisonStore((s) => s.needsAttentionOnly);
  const setKpiFilter = useComparisonStore((s) => s.setKpiFilter);
  const setNeedsAttentionOnly = useComparisonStore((s) => s.setNeedsAttentionOnly);
  const resetFilters = useComparisonStore((s) => s.resetFilters);

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = getSelectedKpis(availableKpis, kpiFilter);
  const allSelected = selected.length === availableKpis.length;
  const hasSelection = selected.length > 0;
  const filtersAreDefault = kpiFilter === null && !needsAttentionOnly;
  const query = search.trim().toLowerCase();
  const visibleKpis = query ? availableKpis.filter((kpi) => kpi.toLowerCase().includes(query)) : availableKpis;

  /** Anchors the fixed menu to the trigger and keeps it inside the viewport (flips up if needed). */
  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - MENU_GAP - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - MENU_GAP - VIEWPORT_MARGIN;
    const openUp = spaceBelow < MENU_MIN_HEIGHT && spaceAbove > spaceBelow;
    const maxHeight = Math.max(0, Math.min(MENU_MAX_HEIGHT, openUp ? spaceAbove : spaceBelow));
    const maxLeft = window.innerWidth - MENU_WIDTH - VIEWPORT_MARGIN;
    // Left-aligned to the trigger; shifted left only if it would overflow the viewport.
    const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, maxLeft));
    setMenuPosition(
      openUp
        ? { bottom: window.innerHeight - rect.top + MENU_GAP, left, maxHeight }
        : { top: rect.bottom + MENU_GAP, left, maxHeight },
    );
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) {
      setMenuPosition(null);
      setSearch("");
      return;
    }
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  // Close on outside click; Escape closes the menu before it can close the overlay.
  useEffect(() => {
    if (!isOpen) return;
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setIsOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [isOpen]);

  const selectAll = () => setKpiFilter(SELECT_ALL_KPIS);
  const clearKpis = () => setKpiFilter(clearKpiFilter());
  const toggleKpi = (kpi: ComparisonKpiName) => setKpiFilter(toggleKpiFilter(availableKpis, kpiFilter, kpi));

  const buttonLabel = allSelected
    ? "All KPIs"
    : selected.length === 0
      ? "No KPIs selected"
      : selected.length === 1
        ? selected[0]
        : `${selected.length} KPIs`;

  const optionClass = (isChecked: boolean) =>
    `w-full flex items-center gap-2.5 px-3 py-2 text-xs text-left transition-colors ${
      isChecked
        ? darkMode ? "bg-gray-700 text-white font-semibold" : "bg-indigo-50 text-indigo-700 font-semibold"
        : darkMode ? "text-gray-200 hover:bg-gray-700" : "text-gray-700 hover:bg-gray-50"
    }`;

  const checkboxClass = (isChecked: boolean) =>
    `w-4 h-4 flex-shrink-0 rounded border-[1.5px] flex items-center justify-center transition-colors ${
      isChecked
        ? "bg-indigo-600 border-indigo-600"
        : darkMode ? "bg-gray-800 border-gray-500" : "bg-white border-gray-300"
    }`;

  const menu =
    isOpen && menuPosition
      ? createPortal(
          <div
            ref={menuRef}
            className={`flex flex-col border rounded-xl shadow-xl overflow-hidden ${
              darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"
            }`}
            style={{
              position: "fixed",
              top: menuPosition.top,
              bottom: menuPosition.bottom,
              left: menuPosition.left,
              width: MENU_WIDTH,
              maxHeight: menuPosition.maxHeight,
              zIndex: 9999,
            }}
          >
            <div className={`shrink-0 px-2 pt-2 pb-1.5 border-b ${darkMode ? "border-gray-700" : "border-gray-100"}`}>
              <div className="relative">
                <Search className="w-3 h-3 absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search KPIs..."
                  aria-label="Search KPIs"
                  autoFocus
                  className={`w-full pl-6 pr-2 py-1 text-xs border rounded-lg focus:ring-2 focus:ring-indigo-200 focus:border-indigo-400 outline-none ${
                    darkMode ? "bg-gray-900 border-gray-600 text-gray-100 placeholder-gray-500" : "border-gray-200"
                  }`}
                />
              </div>
            </div>

            <div
              className={`shrink-0 flex items-center justify-between px-3 py-1.5 border-b ${
                darkMode ? "bg-gray-900/40 border-gray-700" : "bg-slate-50 border-gray-100"
              }`}
            >
              <button
                type="button"
                onClick={selectAll}
                className={`text-[11px] font-semibold hover:underline ${darkMode ? "text-indigo-300" : "text-indigo-600"}`}
              >
                Select All
              </button>
              <span className={darkMode ? "text-gray-600" : "text-gray-300"}>|</span>
              <button
                type="button"
                onClick={clearKpis}
                className={`text-[11px] font-semibold hover:underline ${
                  darkMode ? "text-gray-400 hover:text-gray-200" : "text-gray-400 hover:text-gray-600"
                }`}
              >
                Clear
              </button>
            </div>

            <div
              role="listbox"
              aria-multiselectable="true"
              aria-label="KPIs"
              className="min-h-0 overflow-y-auto overscroll-contain"
            >
              {visibleKpis.length === 0 ? (
                <div className={`px-3 py-3 text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>No KPIs found</div>
              ) : (
                visibleKpis.map((kpi) => {
                  const isChecked = selected.includes(kpi);
                  return (
                    <button
                      key={kpi}
                      type="button"
                      role="option"
                      aria-selected={isChecked}
                      onClick={() => toggleKpi(kpi)}
                      className={optionClass(isChecked)}
                    >
                      <div className={checkboxClass(isChecked)}>
                        {isChecked && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                      </div>
                      <span className="truncate">{kpi}</span>
                    </button>
                  );
                })
              )}
            </div>

            <div
              className={`shrink-0 px-3 py-1.5 border-t text-[11px] font-semibold ${
                darkMode ? "bg-gray-900/40 border-gray-700 text-indigo-300" : "bg-indigo-50 border-indigo-100 text-indigo-600"
              }`}
            >
              {selected.length} of {availableKpis.length} selected
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div role="group" aria-label="KPI filters" className="flex flex-wrap items-center gap-2">
      <div className="relative" ref={containerRef}>
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          aria-label={`KPIs: ${buttonLabel}`}
          className={`flex w-44 items-center justify-between gap-2 pl-3 ${hasSelection ? "pr-7" : "pr-3"} py-1.5 rounded-lg border text-sm font-semibold ${
            darkMode
              ? "bg-gray-800 border-gray-700 text-indigo-300 hover:bg-gray-700"
              : "bg-white border-gray-200 text-indigo-700 hover:bg-gray-50"
          }`}
        >
          <span className="truncate">{buttonLabel}</span>
        </button>

        {/* Separate from the trigger so clearing never opens/closes the menu. */}
        {hasSelection && (
          <button
            type="button"
            aria-label="Clear KPI filters"
            title="Clear KPI filters"
            onClick={(event) => {
              event.stopPropagation();
              clearKpis();
            }}
            className={`absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 ${
              darkMode ? "text-indigo-300 hover:text-indigo-200" : "text-indigo-400 hover:text-indigo-600"
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {menu}
      </div>

      <button
        type="button"
        aria-pressed={needsAttentionOnly}
        onClick={() => setNeedsAttentionOnly(!needsAttentionOnly)}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-full border text-[11px] font-bold tracking-wide uppercase transition-colors ${
          needsAttentionOnly
            ? "bg-red-600 border-red-600 text-white shadow-md"
            : darkMode
              ? "bg-gray-800 border-gray-600 text-gray-300 hover:border-gray-500"
              : "bg-white border-gray-300 text-gray-500 hover:border-gray-400 hover:bg-gray-50"
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5" />
        Needs Attention
      </button>

      <button
        type="button"
        onClick={resetFilters}
        disabled={filtersAreDefault}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
          darkMode
            ? "text-gray-300 enabled:hover:text-indigo-300"
            : "text-gray-500 enabled:hover:text-indigo-600 enabled:hover:bg-indigo-50"
        }`}
      >
        <RotateCcw className="w-3.5 h-3.5" />
        Clear Filters
      </button>
    </div>
  );
};
