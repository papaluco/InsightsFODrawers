// SC Admin (brief "Screens: Admin"): one admin area serving both products. It opens from the ⚙ on the Query Reports list; each tab
// follows its own permission, checked here for the menu and again in the database for every call. SchoolCafé style (grids, drawers).

import { Link, Navigate, useParams } from 'react-router-dom';
import { canOpenAdminTab, canOpenScAdmin } from '../../access/access';
import type { AdminTab } from '../../access/personas';
import { ADMIN_TABS, QR_ROUTES } from '../../routes';
import { useViewer } from '../../store/prototypeStore';
import { ScCard, ScPageHeader } from '../ui/ScUi';
import { DictionaryTab } from './DictionaryTab';
import { GlobalDashboardsTab } from './dashboards/GlobalDashboardsTab';
import { HealthTab } from './HealthTab';
import { PdfTemplateTab } from './PdfTemplateTab';
import { RunLogTab } from './RunLogTab';
import { SmartParametersTab } from './SmartParametersTab';
import { TemplatesAdminTab } from './TemplatesAdminTab';

export function ScAdminPage() {
  const viewer = useViewer();
  const { tab } = useParams<{ tab: AdminTab }>();
  if (!canOpenScAdmin(viewer)) {
    return (
      <>
        <ScPageHeader crumbs={[{ label: 'Query Reports', to: QR_ROUTES.scQueryReports }]} title="No access" />
        <ScCard className="p-10 text-center">
          <h2 className="text-lg font-semibold text-gray-900">You don't have access to this page</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">SC Admin is for CyberSoft staff. If you think you should have it, ask your administrator.</p>
          <Link to={QR_ROUTES.scQueryReports} className="mt-4 inline-block text-[14px] font-semibold text-primary hover:underline">Back to Query Reports</Link>
        </ScCard>
      </>
    );
  }
  const allowed = ADMIN_TABS.filter((t) => canOpenAdminTab(viewer, t.id));
  if (!tab || !allowed.some((t) => t.id === tab)) return <Navigate to={`${QR_ROUTES.scAdmin}/${allowed[0].id}`} replace />;
  const current = allowed.find((t) => t.id === tab)!;
  return (
    <>
      <ScPageHeader crumbs={[{ label: 'SC Admin' }, { label: current.label }]} title={current.label} />
      {tab === 'dictionary' && <DictionaryTab />}
      {tab === 'health' && <HealthTab />}
      {tab === 'run-log' && <RunLogTab />}
      {tab === 'templates' && <TemplatesAdminTab />}
      {tab === 'smart-parameters' && <SmartParametersTab />}
      {tab === 'pdf-template' && <PdfTemplateTab />}
      {tab === 'global-dashboards' && <GlobalDashboardsTab />}
    </>
  );
}
