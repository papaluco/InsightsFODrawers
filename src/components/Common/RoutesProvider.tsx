import { Routes, Route, Navigate } from 'react-router-dom';
import LayoutMenu from './LayoutMen'; // Corrected import name
import SettingsPage from '../../pages/SettingPage';
import ReportsPage from '../../pages/ReportsPage';
import UsagePage from '../../pages/UsagePage';
import AppHealthPage from '../../pages/AppHealthPage';
import PreferencesPage from '../../pages/PreferencesPage';
import InsightsSettingsPage from '../../pages/InsightsSettingsPage';
import JsonPayloadDemoPage from '../../pages/JsonPayloadDemoPage';
import OnboardingDemoPage from '../../pages/OnboardingDemoPage';
import { ScFrame } from '../../features/queryReports/sc/ScFrame';
import { QueryReportsListPage } from '../../features/queryReports/sc/QueryReportsListPage';
import { QueryReportWorkspacePage } from '../../features/queryReports/sc/workspace/QueryReportWorkspace';
import {
  QueriosityIndexRedirect,
  ScAdminPage,
} from '../../features/queryReports/pages/placeholders';
import { QueriosityPage } from '../../features/queryReports/insights/QueriosityPage';
// /insights is production's own Layout + Dashboard (see prototype/ProductionInsightsRoute.tsx)
import { productionInsightsRoutes } from '../../prototype/ProductionInsightsRoute';

export default function RoutesProvider() {
  return (
    <Routes>
      {productionInsightsRoutes}

      {/* Query Reports (SchoolCafé): its own SchoolCafé frame, outside the Insights layout (plan 2.1) */}
      <Route path="/sc" element={<ScFrame />}>
        <Route index element={<Navigate to="/sc/reports/query-reports" replace />} />
        <Route path="reports/query-reports" element={<QueryReportsListPage />} />
        <Route path="reports/query-reports/new" element={<QueryReportWorkspacePage />} />
        <Route path="reports/query-reports/:id" element={<QueryReportWorkspacePage />} />
        <Route path="admin" element={<ScAdminPage />} />
        <Route path="admin/:tab" element={<ScAdminPage />} />
        <Route path="*" element={<Navigate to="/sc/reports/query-reports" replace />} />
      </Route>

      <Route path="/" element={<LayoutMenu />}>
        {/* Land on Insights by default */}
        <Route index element={<Navigate to="/insights" replace />} />

        <Route path="reports" element={<ReportsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="settings/insights" element={<InsightsSettingsPage />} />
        <Route path="settings/json-payload-demo" element={<JsonPayloadDemoPage />} />
        <Route path="settings/onboarding-demo/*" element={<OnboardingDemoPage />} />
        <Route path="usage" element={<UsagePage />} />
        <Route path="app-health" element={<AppHealthPage />} />
        <Route path="preferences" element={<PreferencesPage />} />

        {/* Queriosity (Insights) */}
        <Route path="queriosity" element={<QueriosityIndexRedirect />} />
        <Route path="queriosity/query/new" element={<QueriosityPage />} />
        <Route path="queriosity/query/:id" element={<QueriosityPage />} />

        {/* Catch-all to keep the user inside the app */}
        <Route path="*" element={<Navigate to="/insights" replace />} />
      </Route>
    </Routes>
  );
}
