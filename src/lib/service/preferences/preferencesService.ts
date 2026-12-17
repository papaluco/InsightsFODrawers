/* eslint-disable @typescript-eslint/no-unused-vars */
// PROTOTYPE STAND-IN for production src/lib/service/preferences/preferencesService.ts (API-backed
// load/save of colour + dark-mode preferences). Same exports; "saving" just echoes the draft back.
// Do NOT copy back.
import type { InsightsPreferenceApiModel } from '../../../types/preferences';
import { getDefaultPreferences, PERFORMANCE_COLOR_SCHEMES } from '../../../types/preferences';
import type { PerformanceColorScheme } from '../../../types/preferences';
import { createDefaultDraft, createDraft, type PreferencesDraft } from '../../preferences/preferencesDraft';
import { FAKE_REGION_ID, FAKE_USER_ID } from '../../../fixtures/sites';

export const getPreferenceUserContext = () => ({ userId: FAKE_USER_ID, regionId: FAKE_REGION_ID });

export const darkModeFromApiPreference = (pref?: InsightsPreferenceApiModel | null): boolean | undefined =>
  pref?.displaySetting ? pref.displaySetting.darkMode === 1 : undefined;

export const fromApiPreferenceDraft = (pref?: InsightsPreferenceApiModel | null): PreferencesDraft => {
  if (!pref?.performanceColorScheme) return createDefaultDraft(null);
  const { type, favorable, unfavorable, neutral } = pref.performanceColorScheme;
  const known = Object.keys(PERFORMANCE_COLOR_SCHEMES).includes(type);
  const scheme: PerformanceColorScheme = known ? (type as PerformanceColorScheme) : 'custom';
  return createDraft(
    {
      ...getDefaultPreferences(),
      performanceColorScheme: scheme,
      favorableColor: favorable,
      unfavorableColor: unfavorable,
      neutralColor: neutral,
      trendIndicatorSize: (pref.trendIndicatorSize as 'small' | 'medium' | 'large') ?? 'medium',
    },
    scheme === 'custom' ? { favorable, unfavorable, neutral } : null,
  );
};

export const getInsightsDisplayPreferences = async (..._a: unknown[]): Promise<PreferencesDraft> =>
  createDefaultDraft(null);

export const saveInsightsDisplayPreferences = async (
  _userContext: unknown,
  draft: PreferencesDraft,
  _darkMode: boolean,
): Promise<PreferencesDraft> => draft;
