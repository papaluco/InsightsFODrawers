/**
 * Insights Display Preferences
 * User-configurable preferences for display colors and sizing
 */

export type PerformanceColorScheme =
  | "default"
  | "high-contrast"
  | "color-vision-friendly"
  | "alternative"
  | "custom";

export type TrendIndicatorSize = "small" | "medium" | "large";

export interface InsightsDisplayPreferences {
  performanceColorScheme: PerformanceColorScheme;
  favorableColor: string;
  unfavorableColor: string;
  neutralColor: string;
  trendIndicatorSize: TrendIndicatorSize;
}

export interface PerformanceColorPreset {
  favorable: string;
  unfavorable: string;
  neutral: string;
}

export const PERFORMANCE_COLOR_SCHEMES: Record<Exclude<PerformanceColorScheme, "custom">, PerformanceColorPreset> = {
  default: {
    favorable: "#16A34A",
    unfavorable: "#DC2626",
    neutral: "#6B7280",
  },
  "high-contrast": {
    favorable: "#005FCC",
    unfavorable: "#C2410C",
    neutral: "#374151",
  },
  "color-vision-friendly": {
    favorable: "#0072B2",
    unfavorable: "#D55E00",
    neutral: "#6B7280",
  },
  alternative: {
    favorable: "#7C3AED",
    unfavorable: "#EA580C",
    neutral: "#64748B",
  },
};

/**
 * Trend indicator sizing. "medium" matches the current production KPI card
 * indicator (w-5 h-5 icon in a p-1 badge), so default users see no change.
 */
export const TREND_INDICATOR_SIZES: Record<TrendIndicatorSize, {
  icon: string;
  text: string;
  gap: string;
  padding: string;
}> = {
  small: {
    icon: "h-4 w-4",
    text: "text-xs",
    gap: "gap-1",
    padding: "p-0.5",
  },
  medium: {
    icon: "h-5 w-5",
    text: "text-sm",
    gap: "gap-1.5",
    padding: "p-1",
  },
  large: {
    icon: "h-6 w-6",
    text: "text-base",
    gap: "gap-2",
    padding: "p-1.5",
  },
};

/**
 * Backend contract for InsightsPreference/Select and InsightsPreference/Save.
 * Mapped to/from InsightsDisplayPreferences in preferencesService only.
 */
export interface InsightsPreferenceApiModel {
  displaySetting: {
    darkMode: number;
  };
  performanceColorScheme: {
    type: string;
    favorable: string;
    unfavorable: string;
    neutral: string;
  };
  trendIndicatorSize: string;
}

export interface InsightsPreferenceSaveRequest {
  userId: number;
  regionId: number;
  preference: InsightsPreferenceApiModel;
}

/**
 * Get default preferences (production appearance)
 */
export function getDefaultPreferences(): InsightsDisplayPreferences {
  return {
    performanceColorScheme: "default",
    favorableColor: PERFORMANCE_COLOR_SCHEMES.default.favorable,
    unfavorableColor: PERFORMANCE_COLOR_SCHEMES.default.unfavorable,
    neutralColor: PERFORMANCE_COLOR_SCHEMES.default.neutral,
    trendIndicatorSize: "medium",
  };
}

/**
 * Determine if preferences match a preset scheme (excluding custom)
 */
export function getPresetForPreferences(
  prefs: InsightsDisplayPreferences
): Exclude<PerformanceColorScheme, "custom"> | null {
  for (const [scheme, colors] of Object.entries(PERFORMANCE_COLOR_SCHEMES)) {
    if (
      prefs.favorableColor === colors.favorable &&
      prefs.unfavorableColor === colors.unfavorable &&
      prefs.neutralColor === colors.neutral
    ) {
      return scheme as Exclude<PerformanceColorScheme, "custom">;
    }
  }
  return null;
}

/**
 * Detect if preferences have been customized beyond a preset
 */
export function isCustomColorScheme(prefs: InsightsDisplayPreferences): boolean {
  return getPresetForPreferences(prefs) === null;
}
