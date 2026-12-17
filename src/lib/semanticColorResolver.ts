/**
 * Semantic Color Resolver
 * Maps business logic (benchmarkStatusId) to semantic colors
 * Never directly uses hard-coded colors; always delegates to preferences
 *
 * Components should NEVER read performanceColorScheme - they should only call these resolvers
 * to get semantic colors based on business status
 */

import { useInsightsColors } from "../contexts/InsightsDisplayPreferencesContext";
import { BENCHMARKS_STATUS } from "../constants";
import { PERFORMANCE_COLOR_SCHEMES } from "../types/preferences";

interface ColorContext {
  favorable: string;
  unfavorable: string;
  neutral: string;
}

export type SemanticStatus = "favorable" | "unfavorable" | "neutral";

/**
 * Map benchmark status ID to its semantic state.
 * Used by: MPLH, ENP, PNA and other KPIs with benchmarkStatusId
 */
export function resolveBenchmarkStatusSemantic(
  benchmarkStatusId: number | undefined | null
): SemanticStatus {
  switch (benchmarkStatusId) {
    case BENCHMARKS_STATUS.ACHIEVED:
      return "favorable";
    case BENCHMARKS_STATUS.NOT_ACHIEVED:
      return "unfavorable";
    default:
      // NOT_CONFIGURED or missing
      return "neutral";
  }
}

/**
 * Resolve color based on benchmark status ID
 */
export function resolveBenchmarkStatusColor(
  benchmarkStatusId: number | undefined | null,
  colors: ColorContext
): string {
  return colors[resolveBenchmarkStatusSemantic(benchmarkStatusId)];
}

const DEFAULT_COLORS = PERFORMANCE_COLOR_SCHEMES.default;

/**
 * User color to apply, or undefined when it is the default-scheme color so the
 * caller keeps its existing production styling (Tailwind classes, dark-mode shades).
 */
export function overrideColor(
  userColor: string | undefined,
  semantic: SemanticStatus
): string | undefined {
  return userColor && userColor.toLowerCase() !== DEFAULT_COLORS[semantic].toLowerCase()
    ? userColor
    : undefined;
}

/**
 * CSS variables behind the semantic text classes in utility/benchmarkStatusColor.ts.
 * Separate light/dark values so callers' darkMode argument keeps working.
 * Default-scheme colors map to the production Tailwind shades (600 light / 400 dark).
 */
const PRODUCTION_TEXT_SHADES: Record<SemanticStatus, { light: string; dark: string }> = {
  favorable: { light: "#16a34a", dark: "#4ade80" }, // green-600 / green-400
  unfavorable: { light: "#dc2626", dark: "#f87171" }, // red-600 / red-400
  neutral: { light: "#4b5563", dark: "#9ca3af" }, // gray-600 / gray-400
};

export function buildSemanticTextVars(colors: ColorContext): Record<string, string> {
  const vars: Record<string, string> = {};
  (Object.keys(PRODUCTION_TEXT_SHADES) as SemanticStatus[]).forEach((semantic) => {
    const custom = overrideColor(colors[semantic], semantic);
    vars[`--insights-${semantic}-light`] = custom ?? PRODUCTION_TEXT_SHADES[semantic].light;
    vars[`--insights-${semantic}-dark`] = custom ?? PRODUCTION_TEXT_SHADES[semantic].dark;
  });
  return vars;
}

/**
 * Resolve color based on numeric comparison (value vs benchmark)
 * Used for KPIs without explicit benchmark status fields
 */
export function resolveNumericComparisonColor(
  value: number | undefined | null,
  benchmark: number | undefined | null,
  higherIsBetter: boolean = true,
  colors: ColorContext
): string {
  if (value == null || benchmark == null) return colors.neutral;

  const isAchieved = higherIsBetter ? value >= benchmark : value <= benchmark;
  return isAchieved ? colors.favorable : colors.unfavorable;
}

/**
 * Resolve trend indicator color based on percentage change
 * Positive values show favorable, negative show unfavorable
 */
export function resolveTrendColor(
  percentageChange: number | undefined | null,
  colors: ColorContext
): string {
  if (percentageChange == null) return colors.neutral;
  if (percentageChange > 0) return colors.favorable;
  if (percentageChange < 0) return colors.unfavorable;
  return colors.neutral;
}

/**
 * Hook for components that need semantic color resolution
 * Returns both the colors object and resolver functions
 */
export function useSemanticColors() {
  const colors = useInsightsColors();

  return {
    colors,
    resolveBenchmarkStatusColor: (statusId: number | undefined | null) =>
      resolveBenchmarkStatusColor(statusId, colors),
    resolveNumericComparisonColor: (
      value: number | undefined | null,
      benchmark: number | undefined | null,
      higherIsBetter?: boolean
    ) => resolveNumericComparisonColor(value, benchmark, higherIsBetter, colors),
    resolveTrendColor: (percentageChange: number | undefined | null) =>
      resolveTrendColor(percentageChange, colors),
  };
}

/**
 * Standalone version for use outside of React components
 * Pass a ColorContext object directly
 */
export const SemanticColorResolver = {
  resolveBenchmarkStatusColor,
  resolveNumericComparisonColor,
  resolveTrendColor,
};
