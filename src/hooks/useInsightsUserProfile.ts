import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { getInsightsUserProfile } from '../lib/api';
import { storage } from '../lib/storage';
import { APP_NAMES } from '../constants';
import type { IUser } from '../types';

/** Roles allowed to see the Settings hub (SchoolCafe / PrimeroEdge). */
export const SUPPORT_ROLES = ['Customer Support', 'Tech Support'];
export const PE_SUPPORT_ROLES = ['CybersoftSuperRole', 'Cybersoft State Role', 'Cybersoft Only Role', 'CybersoftAdmin'];

// The profile isn't persisted in the store, so on every reload the roles are
// unknown until InsightsUserProfile responds — which is long enough for the
// Settings nav item to visibly pop in after the rest of the nav. Caching just
// the role list lets the first render already be correct; the fetch below then
// refreshes it.
const ROLES_CACHE_KEY = 'insightsUserRoles';

const hasSupportRole = (roles?: string[] | null) => {
  if (!roles) return false;
  const allowedRoles =
    storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE ? SUPPORT_ROLES : PE_SUPPORT_ROLES;
  return allowedRoles.some((role) => roles.includes(role));
};

const readCachedRoles = () => storage.get<string[]>(ROLES_CACHE_KEY);

// Shared in-flight request so the Layout bootstrap and useDashboardApi don't
// both hit InsightsUserProfile when Insights is the first page opened.
let inFlight: Promise<IUser | null> | null = null;

/**
 * Returns the cached Insights profile, fetching it once per session if the
 * store is still empty. Safe to call from anywhere (not a hook).
 */
export const loadInsightsUserProfile = async (
  regionId: number,
): Promise<IUser | null> => {
  const cached = useStore.getState().insightsUserProfile;
  if (cached) return cached;

  inFlight =
    inFlight ??
    getInsightsUserProfile(regionId)
      .catch(() => null)
      .finally(() => {
        inFlight = null;
      });

  const profile = await inFlight;
  if (profile) {
    useStore.getState().setInsightsUserProfile(profile);
    storage.set(ROLES_CACHE_KEY, profile.Roles ?? []);
  }
  return profile;
};

/**
 * Loads the Insights profile (roles + permissions) into the store on mount and
 * reports whether the user may see support-only areas.
 *
 * Call this from Layout: the profile drives role-gated navigation, which has to
 * be correct on the very first page, not just after Insights has been opened.
 */
export const useInsightsUserProfile = () => {
  const insightsUserProfile = useStore((state) => state.insightsUserProfile);

  useEffect(() => {
    if (insightsUserProfile) return;
    void loadInsightsUserProfile(Number(storage.get('regionId')));
  }, [insightsUserProfile]);

  // Fall back to the cached roles until the fresh profile lands, so a reload
  // doesn't drop and re-add the Settings item.
  const roles = insightsUserProfile?.Roles ?? readCachedRoles();

  return {
    user: insightsUserProfile,
    isCustomerorTechSupportRole: hasSupportRole(roles),
  };
};
