/**
 * Insights Display Preferences Context
 * Manages application-wide preferences for colors and sizing
 * Maintains separate draft and saved state for Save/Cancel behavior, and keeps the
 * custom colors separate from the selected scheme so presets never erase them.
 * Backend (InsightsPreference/Select + Save) is the source of truth.
 */

import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  InsightsDisplayPreferences,
  PerformanceColorPreset,
  PerformanceColorScheme,
} from "../types/preferences";
import {
  PreferencesDraft,
  applyCustom,
  applyDraftUpdate,
  applyPreset,
  createDefaultDraft,
  createDraft,
  isDraftDirty,
} from "../lib/preferences/preferencesDraft";
import {
  darkModeFromApiPreference,
  fromApiPreferenceDraft,
  getInsightsDisplayPreferences,
  getPreferenceUserContext,
  saveInsightsDisplayPreferences,
} from "../lib/service/preferences/preferencesService";
import { useStore } from "../store/useStore";
import { buildSemanticTextVars } from "../lib/semanticColorResolver";
import { toast } from "../components/common/Toast";
import { logger } from "../lib/logger";

export interface InsightsDisplayPreferencesContextType {
  // Current saved preferences (applied to UI)
  savedPreferences: InsightsDisplayPreferences;

  // Draft preferences (user is editing)
  draftPreferences: InsightsDisplayPreferences;

  // Custom palette in the draft, independent of the selected scheme (null = none yet;
  // the pickers then fall back to the active colors)
  draftCustomColors: PerformanceColorPreset | null;

  // Custom colors from the last load/save (null = backend has none)
  apiCustomColors: PerformanceColorPreset | null;

  // Last saved dark mode; the draft value is the live store darkMode
  savedDarkMode: boolean;

  // State tracking (covers both the draft preferences and dark mode)
  isDirty: boolean;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  // Actions
  updateDraft: (updates: Partial<InsightsDisplayPreferences>) => void;
  selectPreset: (scheme: Exclude<PerformanceColorScheme, "custom">) => void;
  selectCustom: () => void;
  save: () => Promise<void>;
  cancel: () => void;
  resetDefaults: () => void;
  refresh: () => Promise<void>;

  // Helpers
  getDraftPresetName: () => PerformanceColorScheme;
}

const defaultDraft = createDefaultDraft(null);

const defaultContextValue: InsightsDisplayPreferencesContextType = {
  savedPreferences: defaultDraft.preferences,
  draftPreferences: defaultDraft.preferences,
  draftCustomColors: null,
  apiCustomColors: null,
  savedDarkMode: false,
  isDirty: false,
  isLoading: false,
  isSaving: false,
  error: null,
  updateDraft: () => {},
  selectPreset: () => {},
  selectCustom: () => {},
  save: async () => {},
  cancel: () => {},
  resetDefaults: () => {},
  refresh: async () => {},
  getDraftPresetName: () => "default",
};

const InsightsDisplayPreferencesContext = createContext<InsightsDisplayPreferencesContextType>(defaultContextValue);

export interface InsightsDisplayPreferencesProviderProps {
  children: React.ReactNode;
}

export function InsightsDisplayPreferencesProvider({
  children,
}: InsightsDisplayPreferencesProviderProps) {
  const [savedPreferences, setSavedPreferences] = useState<InsightsDisplayPreferences>(
    defaultDraft.preferences
  );
  // Custom colors from the backend; kept through preset switches and Restore Defaults
  const [apiCustomColors, setApiCustomColors] = useState<PerformanceColorPreset | null>(null);
  const [draft, setDraft] = useState<PreferencesDraft>(defaultDraft);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login/logout swaps the store user
  const user = useStore((state) => state.user);
  const darkMode = useStore((state) => state.darkMode);
  const [savedDarkMode, setSavedDarkMode] = useState(darkMode);

  // Incremented on every load/save so a slow Select response can't overwrite newer state
  const requestVersionRef = useRef(0);
  const isSavingRef = useRef(false);

  const applySavedBaseline = useCallback((baseline: PreferencesDraft, resetDraft: boolean) => {
    setSavedPreferences(baseline.preferences);
    setApiCustomColors(baseline.customColors);
    if (resetDraft) {
      setDraft(baseline);
    }
  }, []);

  const refresh = useCallback(async () => {
    const userContext = getPreferenceUserContext();
    const version = ++requestVersionRef.current;
    // Opening Preferences starts a fresh edit session from the currently applied dark mode
    setSavedDarkMode(useStore.getState().darkMode);

    if (!userContext) {
      applySavedBaseline(createDefaultDraft(null), true);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const baseline = await getInsightsDisplayPreferences(userContext);
      if (version !== requestVersionRef.current) return;
      applySavedBaseline(baseline, true);
    } catch (err) {
      if (version !== requestVersionRef.current) return;
      // Keep the currently applied preferences; a failed load is not a reset
      const message = err instanceof Error ? err.message : "Failed to load preferences";
      setError(message);
      logger.error("Error loading preferences:", err instanceof Error ? err : undefined);
    } finally {
      if (version === requestVersionRef.current) {
        setIsLoading(false);
      }
    }
  }, [applySavedBaseline]);

  // Select is on-demand only (Preferences page calls refresh()); never auto-load here.
  // On an actual user switch, drop the previous user's preferences locally without calling the API.
  const previousUserRef = useRef(user);
  useEffect(() => {
    if (previousUserRef.current === user) return;
    previousUserRef.current = user;
    ++requestVersionRef.current;
    applySavedBaseline(createDefaultDraft(null), true);
    setSavedDarkMode(useStore.getState().darkMode);
    setIsLoading(false);
    setError(null);
  }, [user, applySavedBaseline]);

  // Publish applied colors as CSS variables for class-based consumers (getTextColor).
  // Layout effect so the first paint already uses them.
  useLayoutEffect(() => {
    const vars = buildSemanticTextVars({
      favorable: savedPreferences.favorableColor,
      unfavorable: savedPreferences.unfavorableColor,
      neutral: savedPreferences.neutralColor,
    });
    const root = document.documentElement;
    Object.entries(vars).forEach(([name, value]) => root.style.setProperty(name, value));
  }, [savedPreferences.favorableColor, savedPreferences.unfavorableColor, savedPreferences.neutralColor]);

  const isDirty =
    darkMode !== savedDarkMode ||
    isDraftDirty(draft, createDraft(savedPreferences, apiCustomColors));
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  // Runtime source: preferences delivered with the dateFilter response (no extra API call).
  // undefined = field not in the response, keep current state; null = never saved, use defaults.
  // Only fires when a new dateFilter response lands, so it can't re-apply stale values after Save.
  // Layout effect so the saved theme is applied before the first paint after the response lands.
  const dateFilterPreference = useStore((state) => state.dateFilterOptions?.insightsPreference);
  useLayoutEffect(() => {
    if (dateFilterPreference === undefined) return;
    const savedDark = darkModeFromApiPreference(dateFilterPreference);
    if (savedDark !== undefined) {
      setSavedDarkMode(savedDark);
    }
    // Don't overwrite edits in progress on the Preferences page
    const resetDraft = !isDirtyRef.current;
    applySavedBaseline(fromApiPreferenceDraft(dateFilterPreference), resetDraft);
    if (resetDraft && savedDark !== undefined && useStore.getState().darkMode !== savedDark) {
      useStore.setState({ darkMode: savedDark });
    }
  }, [dateFilterPreference, applySavedBaseline]);

  // Mirror the theme on <html> so portals, native controls and scrollbars match the app shell
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", darkMode);
    root.style.colorScheme = darkMode ? "dark" : "light";
  }, [darkMode]);

  // Color edits update the custom palette and switch to Custom
  const updateDraft = useCallback((updates: Partial<InsightsDisplayPreferences>) => {
    setDraft((prev) => applyDraftUpdate(prev, updates));
  }, []);

  // Built-in presets change the scheme only; custom colors are preserved
  const selectPreset = useCallback((scheme: Exclude<PerformanceColorScheme, "custom">) => {
    setDraft((prev) => applyPreset(prev, scheme));
  }, []);

  const selectCustom = useCallback(() => {
    setDraft((prev) => applyCustom(prev));
  }, []);

  const save = useCallback(async () => {
    if (isSavingRef.current) return;

    const userContext = getPreferenceUserContext();
    if (!userContext) {
      const message = "Unable to save preferences: user session not found";
      setError(message);
      throw new Error(message);
    }

    const version = ++requestVersionRef.current;
    try {
      isSavingRef.current = true;
      setIsSaving(true);
      setError(null);

      const savedBaseline = await saveInsightsDisplayPreferences(userContext, draft, darkMode);

      // Only applied after the API succeeds; draft is kept as-is on failure
      if (version === requestVersionRef.current) {
        applySavedBaseline(savedBaseline, false);
        setSavedDarkMode(darkMode);
      }
      toast.success("Preferences saved");
      logger.debug("Preferences saved successfully");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save preferences";
      setError(message);
      logger.error("Error saving preferences:", err instanceof Error ? err : undefined);
      throw err;
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
      // A save supersedes any in-flight Select, which will no longer clear loading itself
      if (version === requestVersionRef.current) {
        setIsLoading(false);
      }
    }
  }, [draft, darkMode, applySavedBaseline]);

  // Back to the last saved preferences, including the API custom colors
  const cancel = useCallback(() => {
    setDraft(createDraft(savedPreferences, apiCustomColors));
    const store = useStore.getState();
    if (store.darkMode !== savedDarkMode) {
      store.toggleDarkMode();
    }
    setError(null);
  }, [savedPreferences, apiCustomColors, savedDarkMode]);

  // Default scheme and size in the draft only (not saved); the pickers keep the API custom colors
  const resetDefaults = useCallback(() => {
    setDraft(createDefaultDraft(apiCustomColors));
  }, [apiCustomColors]);

  const getDraftPresetName = useCallback(
    (): PerformanceColorScheme => draft.preferences.performanceColorScheme,
    [draft]
  );

  const value: InsightsDisplayPreferencesContextType = {
    savedPreferences,
    draftPreferences: draft.preferences,
    draftCustomColors: draft.customColors,
    apiCustomColors,
    savedDarkMode,
    isDirty,
    isLoading,
    isSaving,
    error,
    updateDraft,
    selectPreset,
    selectCustom,
    save,
    cancel,
    resetDefaults,
    refresh,
    getDraftPresetName,
  };

  return (
    <InsightsDisplayPreferencesContext.Provider value={value}>
      {children}
    </InsightsDisplayPreferencesContext.Provider>
  );
}

/**
 * Hook to access insights display preferences context
 */
export function useInsightsDisplayPreferences(): InsightsDisplayPreferencesContextType {
  const context = useContext(InsightsDisplayPreferencesContext);
  if (!context) {
    throw new Error(
      "useInsightsDisplayPreferences must be used within InsightsDisplayPreferencesProvider"
    );
  }
  return context;
}

/**
 * Hook to get only the active colors (from saved preferences)
 * Use this in components that render performance indicators
 */
export function useInsightsColors() {
  const { savedPreferences } = useInsightsDisplayPreferences();
  return {
    favorable: savedPreferences.favorableColor,
    unfavorable: savedPreferences.unfavorableColor,
    neutral: savedPreferences.neutralColor,
  };
}

/**
 * Hook to get only the trend indicator size (from saved preferences)
 * Use this in components that render trend indicators
 */
export function useInsightsTrendSize() {
  const { savedPreferences } = useInsightsDisplayPreferences();
  return savedPreferences.trendIndicatorSize;
}
