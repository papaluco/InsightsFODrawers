// Placeholder pages for every Query Reports route (Prompt 1). Each names the prompt that builds it.

import { Navigate, useParams } from 'react-router-dom';
import { canOpenAdminTab, canOpenScAdmin } from '../access/access';
import type { AdminTab } from '../access/personas';
import { ComingSoon, ScPageHeader } from '../sc/ui/ScUi';
import { useViewer } from '../store/prototypeStore';
import { ADMIN_TABS, QR_ROUTES } from '../routes';

// --- SC Admin (A1–A7, D2–D4) ---------------------------------------------------------------------
export function ScAdminPage() {
  const viewer = useViewer();
  const { tab } = useParams<{ tab: AdminTab }>();
  if (!canOpenScAdmin(viewer)) {
    return (
      <>
        <ScPageHeader crumbs={[{ label: 'SC Admin' }]} title="SC Admin" />
        <ComingSoon prompt={4} title="SC Admin is for CyberSoft roles">
          Switch to Customer Support, Platform admin or Module PM in the prototype bar.
        </ComingSoon>
      </>
    );
  }
  const allowed = ADMIN_TABS.filter((t) => canOpenAdminTab(viewer, t.id));
  if (!tab || !allowed.some((t) => t.id === tab)) return <Navigate to={`${QR_ROUTES.scAdmin}/${allowed[0].id}`} replace />;
  const current = allowed.find((t) => t.id === tab)!;
  return (
    <>
      <ScPageHeader crumbs={[{ label: 'SC Admin' }, { label: current.label }]} title={current.label} />
      <ComingSoon prompt={tab === 'global-dashboards' ? 5 : 4} title={current.label}>
        {tab === 'global-dashboards'
          ? 'Internal Global dashboards (Data Exchange, districts and licenses, customer map) on the widget and dashboard engine.'
          : 'SC Admin, in the SchoolCafé style (grids and drawers).'}
      </ComingSoon>
    </>
  );
}

// --- Insights: Queriosity (Q1–Q4) is insights/QueriosityPage.tsx ----------------------------------------------------

export function QueriosityIndexRedirect() {
  return <Navigate to={QR_ROUTES.queriosityNew} replace />;
}
