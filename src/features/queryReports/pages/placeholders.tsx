// Placeholder pages for every Query Reports route (Prompt 1). Each names the prompt that builds it.

import { Navigate } from 'react-router-dom';
import { QR_ROUTES } from '../routes';

// SC Admin (A1–A7) is sc/admin/AdminPage.tsx (Prompt 4). The Global dashboards tab is built in Prompt 5.
export { ScAdminPage } from '../sc/admin/AdminPage';

// --- Insights: Queriosity (Q1–Q4) is insights/QueriosityPage.tsx ----------------------------------------------------

export function QueriosityIndexRedirect() {
  return <Navigate to={QR_ROUTES.queriosityNew} replace />;
}
