// PROTOTYPE ONLY. Seeds the browser storage and Zustand store the way a logged-in SchoolCafé
// district admin would have them, so production's Layout and Dashboard render without the login
// handshake (App.tsx#getCurrentUser, PrivateRoute). Runs once, before the first render.
import { storage } from '../lib/storage';
import { useStore } from '../store/useStore';
import { APP_NAMES } from '../constants';
import { FAKE_REGION_ID, FAKE_USER_ID } from '../fixtures/sites';

let seeded = false;

export const seedProductionInsights = () => {
  if (seeded) return;
  seeded = true;

  storage.set('isSchoolCafe', APP_NAMES.SCHOOL_CAFE);
  storage.set('regionId', FAKE_REGION_ID);
  storage.set('regionName', 'Demo District');
  storage.set('userId', FAKE_USER_ID);
  // Ask Schoolie buttons are gated on this flag (SchoolCafé reads raw localStorage)
  localStorage.setItem('insightsAI', 'true');
  localStorage.setItem('enableWorkspaceInsights', 'true');
  localStorage.setItem('enableInsightsReports', 'true');

  // The production store is persisted; clear stale demo state on every load so URL
  // flags like ?scenario= always show what they say.
  useStore.setState({
    darkMode: false,
    user: {
      id: String(FAKE_USER_ID),
      email: 'demo.director@example.org',
      first_name: 'Demo',
      last_name: 'Director',
      role: 'director',
      district_id: String(FAKE_REGION_ID),
      district_name: 'Demo District',
    },
  });
};
