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
// /insights is production's own Layout + Dashboard (see prototype/ProductionInsightsRoute.tsx)
import { productionInsightsRoutes } from '../../prototype/ProductionInsightsRoute';

export default function RoutesProvider() {
  return (
    <Routes>
      {productionInsightsRoutes}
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

        {/* Catch-all to keep the user inside the app */}
        <Route path="*" element={<Navigate to="/insights" replace />} />
      </Route>
    </Routes>
  );
}
