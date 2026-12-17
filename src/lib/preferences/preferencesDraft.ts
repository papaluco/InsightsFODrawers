/**
 * Preferences draft - pure state transitions for the Preferences page.
 * The selected scheme (and its active colors) is kept separate from the custom
 * colors, so choosing a built-in preset never erases the user's custom palette.
 */

import {
  InsightsDisplayPreferences,
  PERFORMANCE_COLOR_SCHEMES,
  PerformanceColorPreset,
  PerformanceColorScheme,
  getDefaultPreferences,
} from "../../types/preferences";

export interface PreferencesDraft {
  // Selected scheme, its active colors and trend size (what Save applies)
  preferences: InsightsDisplayPreferences;
  // Custom palette, kept through preset switches; null = none yet (falls back to the active colors)
  customColors: PerformanceColorPreset | null;
}

export function getActiveColors(prefs: InsightsDisplayPreferences): PerformanceColorPreset {
  return {
    favorable: prefs.favorableColor,
    unfavorable: prefs.unfavorableColor,
    neutral: prefs.neutralColor,
  };
}

/**
 * Custom palette that Custom activates and Save persists
 */
export function getStoredCustomColors(draft: PreferencesDraft): PerformanceColorPreset {
  return draft.customColors ?? getActiveColors(draft.preferences);
}

function withActiveColors(
  prefs: InsightsDisplayPreferences,
  scheme: PerformanceColorScheme,
  colors: PerformanceColorPreset
): InsightsDisplayPreferences {
  return {
    ...prefs,
    performanceColorScheme: scheme,
    favorableColor: colors.favorable,
    unfavorableColor: colors.unfavorable,
    neutralColor: colors.neutral,
  };
}

/**
 * Draft from a saved baseline (initial load, Save, Cancel)
 */
export function createDraft(
  preferences: InsightsDisplayPreferences,
  customColors: PerformanceColorPreset | null
): PreferencesDraft {
  return { preferences, customColors };
}

/**
 * Restore Defaults: default scheme and size, keeping the API custom colors for the pickers
 */
export function createDefaultDraft(apiCustomColors: PerformanceColorPreset | null): PreferencesDraft {
  return createDraft(getDefaultPreferences(), apiCustomColors);
}

/**
 * Built-in preset: changes the scheme and active colors only
 */
export function applyPreset(
  draft: PreferencesDraft,
  scheme: Exclude<PerformanceColorScheme, "custom">
): PreferencesDraft {
  return {
    ...draft,
    preferences: withActiveColors(draft.preferences, scheme, PERFORMANCE_COLOR_SCHEMES[scheme]),
  };
}

/**
 * Custom: activates the stored custom colors, or the current active colors when there are none
 */
export function applyCustom(draft: PreferencesDraft): PreferencesDraft {
  const colors = getStoredCustomColors(draft);
  return {
    preferences: withActiveColors(draft.preferences, "custom", colors),
    customColors: colors,
  };
}

/**
 * Editing any color switches to Custom, starting from the colors on screen (the
 * selected scheme's); other updates (trend size) keep the scheme and custom colors
 */
export function applyDraftUpdate(
  draft: PreferencesDraft,
  updates: Partial<InsightsDisplayPreferences>
): PreferencesDraft {
  const { favorableColor, unfavorableColor, neutralColor, ...rest } = updates;
  const preferences = { ...draft.preferences, ...rest };

  if (!favorableColor && !unfavorableColor && !neutralColor) {
    return { ...draft, preferences };
  }

  const current = getActiveColors(draft.preferences);
  const colors: PerformanceColorPreset = {
    favorable: favorableColor ?? current.favorable,
    unfavorable: unfavorableColor ?? current.unfavorable,
    neutral: neutralColor ?? current.neutral,
  };
  return {
    preferences: withActiveColors(preferences, "custom", colors),
    customColors: colors,
  };
}

/**
 * True when Save would persist something different from the saved baseline
 */
export function isDraftDirty(draft: PreferencesDraft, saved: PreferencesDraft): boolean {
  return (
    JSON.stringify(draft.preferences) !== JSON.stringify(saved.preferences) ||
    JSON.stringify(getStoredCustomColors(draft)) !== JSON.stringify(getStoredCustomColors(saved))
  );
}
