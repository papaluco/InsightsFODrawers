// PROTOTYPE ONLY. Mounts production's own Layout (nav bar + side nav) and Dashboard page on /insights,
// with the storage/store seeded by seedProductionInsights().
import { Route } from 'react-router-dom';
import { seedProductionInsights } from './seedProductionInsights';
import Layout from '../components/Layout';
import Dashboard from '../pages/Dashboard';

seedProductionInsights();

export const productionInsightsRoutes = (
  <Route element={<Layout />}>
    <Route path="/insights" element={<Dashboard />} />
  </Route>
);
