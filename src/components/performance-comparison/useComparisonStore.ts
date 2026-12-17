import { create } from "zustand";
import type { Filters } from "../../types";
import type { TimeframeValue } from "../dashboard/TimeframeSelector";
import type { ComparisonKpiName } from "./comparisonKpis";

/**
 * Performance Comparison state (NXT-77202).
 *
 * Internally the two sides are "left" (the calculation baseline/reference) and "right" (compared
 * against it). Neither word, nor A/B or "baseline", is ever shown to the user.
 *
 * In memory only (no persist), and reset when the comparison content unmounts
 * (PerformanceComparisonOverlay): leaving the page — Back, Escape, navigating away — or a
 * browser refresh starts again with both sides empty. Dropdown close keeps committed selections.
 * Derived data (datasets, labels, notices) is never stored here.
 */

export type ComparisonSideKey = "left" | "right";

/** A side = Site Scope + Timeframe. null = not chosen yet (both sides start empty). */
export interface ComparisonSideDefinition {
  sites: Filters | null;
  timeframe: TimeframeValue | null;
}

// No Performance Trend section: the trend opens inline under the focused KPI row (NXT-77211, prototype 9990be6).
export const COMPARISON_SECTION_IDS = ["setup", "summary", "kpiComparison"] as const;
export type ComparisonSectionId = (typeof COMPARISON_SECTION_IDS)[number];

export const EMPTY_SIDE: ComparisonSideDefinition = { sites: null, timeframe: null };

/** A side is configured once it has both a site scope and a timeframe. */
export const isSideComplete = (side: ComparisonSideDefinition): boolean =>
  side.sites !== null && side.timeframe !== null;

interface ComparisonState {
  left: ComparisonSideDefinition;
  right: ComparisonSideDefinition;
  /** KPI filter; null = all KPIs the user may view (the default). */
  kpiFilter: ComparisonKpiName[] | null;
  needsAttentionOnly: boolean;
  /** Focused KPI — separate from the KPI filter and never changes it. */
  focusedKpi: ComparisonKpiName | null;
  /**
   * Performance Trend interval the user chose (NXT-77211): an id from the trend response's
   * `intervalList`; null = the API's default. Kept across KPIs; the API ignores an id it doesn't
   * offer for the current ranges and falls back to its default (`selectedIntervalId`).
   */
  trendIntervalId: number | null;
  expandedSections: Record<ComparisonSectionId, boolean>;
  /**
   * Page PDF (NXT-78456). The header Download requests it; the results area renders the capture
   * sections, builds the file and finishes it. `pdfUnavailableReason` is set by the results area
   * while there is nothing to download (loading, error); null = ready.
   */
  isPdfExporting: boolean;
  pdfUnavailableReason: string | null;

  /**
   * Sets a side's sites; a left-side choice also fills the right side's sites while still empty.
   * null = no sites selected (side becomes incomplete, so no comparison request runs).
   */
  setSideSites: (side: ComparisonSideKey, sites: Filters | null) => void;
  /** Sets a side's timeframe; a left-side choice also fills the right side's timeframe while still empty. */
  setSideTimeframe: (side: ComparisonSideKey, timeframe: TimeframeValue) => void;
  /** Exchanges the complete side definitions. No-op until both sides are configured. */
  swapSides: () => void;
  /** null = all KPIs. Clears the focused KPI if the new filter removes it. */
  setKpiFilter: (kpis: ComparisonKpiName[] | null) => void;
  setNeedsAttentionOnly: (needsAttentionOnly: boolean) => void;
  /** Clear Filters: KPI filter and Needs Attention back to their defaults; never the sides. */
  resetFilters: () => void;
  setFocusedKpi: (kpi: ComparisonKpiName | null) => void;
  setTrendIntervalId: (intervalId: number | null) => void;
  toggleSection: (section: ComparisonSectionId) => void;
  requestPdfExport: () => void;
  finishPdfExport: () => void;
  setPdfUnavailableReason: (reason: string | null) => void;
  /** Back to the initial empty comparison (e.g. on sign-out). */
  resetComparison: () => void;
}

const INITIAL_STATE = {
  left: EMPTY_SIDE,
  right: EMPTY_SIDE,
  kpiFilter: null,
  needsAttentionOnly: false,
  focusedKpi: null,
  trendIntervalId: null,
  // Every section starts expanded.
  expandedSections: { setup: true, summary: true, kpiComparison: true },
  isPdfExporting: false,
  pdfUnavailableReason: null,
};

const copySites = (sites: Filters): Filters => ({
  siteIdList: [...sites.siteIdList],
  siteTypeIdList: [...sites.siteTypeIdList],
});

export const useComparisonStore = create<ComparisonState>()((set) => ({
  ...INITIAL_STATE,

  // NXT-77202 auto-fill: a left-side value is copied into the same right-side field only while
  // that field is still empty. Fields fill independently; never right → left; never overwrite.
  setSideSites: (side, sites) =>
    set((state) => ({
      [side]: { ...state[side], sites: sites ? copySites(sites) : null },
      ...(sites && side === "left" && state.right.sites === null
        ? { right: { ...state.right, sites: copySites(sites) } }
        : {}),
    })),

  setSideTimeframe: (side, timeframe) =>
    set((state) => ({
      [side]: { ...state[side], timeframe },
      ...(side === "left" && state.right.timeframe === null
        ? { right: { ...state.right, timeframe } }
        : {}),
    })),

  swapSides: () =>
    set((state) =>
      isSideComplete(state.left) && isSideComplete(state.right)
        ? { left: state.right, right: state.left }
        : {},
    ),

  requestPdfExport: () => set((state) => (state.pdfUnavailableReason === null ? { isPdfExporting: true } : {})),
  finishPdfExport: () => set({ isPdfExporting: false }),
  setPdfUnavailableReason: (pdfUnavailableReason) => set({ pdfUnavailableReason }),

  setKpiFilter: (kpiFilter) =>
    set((state) => ({
      kpiFilter,
      focusedKpi:
        state.focusedKpi && kpiFilter !== null && !kpiFilter.includes(state.focusedKpi)
          ? null
          : state.focusedKpi,
    })),

  setNeedsAttentionOnly: (needsAttentionOnly) => set({ needsAttentionOnly }),

  resetFilters: () => set({ kpiFilter: null, needsAttentionOnly: false }),

  setFocusedKpi: (focusedKpi) => set({ focusedKpi }),

  setTrendIntervalId: (trendIntervalId) => set({ trendIntervalId }),

  toggleSection: (section) =>
    set((state) => ({
      expandedSections: { ...state.expandedSections, [section]: !state.expandedSections[section] },
    })),

  resetComparison: () => set({ ...INITIAL_STATE }),
}));
