// Placeholder pages for every Query Reports route (Prompt 1). Each names the prompt that builds it.

import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Plus, Settings, Telescope } from 'lucide-react';
import { ToastProvider } from '../../../components/Common/Toast';
import { canCreateReports, canOpenAdminTab, canOpenScAdmin } from '../access/access';
import { DEMO_DISTRICTS, type AdminTab } from '../access/personas';
import { PrototypeBar } from '../components/PrototypeBar';
import { ComingSoon, ScButton, ScPageHeader, ScTabs } from '../sc/ui/ScUi';
import { useQueriositySettings, useViewer } from '../store/prototypeStore';
import { ADMIN_TABS, QR_ROUTES } from '../routes';

const REPORTS_CRUMBS = [{ label: 'Reports' }, { label: 'Dashboard' }];

// --- SchoolCafé: Query Reports list (screens 1–2) ----------------------------------------------------
export function QueryReportsListPage() {
  const viewer = useViewer();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'reports' | 'templates'>('reports');
  return (
    <>
      <ScPageHeader
        crumbs={REPORTS_CRUMBS}
        title="Query Reports"
        actions={
          <>
            {canOpenScAdmin(viewer) && (
              <button
                type="button"
                onClick={() => navigate(QR_ROUTES.scAdmin)}
                className="flex h-10 w-10 items-center justify-center rounded text-primary hover:bg-primary/10"
                aria-label="SC Admin"
                title="SC Admin"
              >
                <Settings size={22} />
              </button>
            )}
            {canCreateReports(viewer) && (
              <ScButton onClick={() => navigate(QR_ROUTES.scQueryReportNew)}>
                <Plus size={16} aria-hidden /> New
              </ScButton>
            )}
          </>
        }
      />
      <ScTabs
        tabs={[
          { id: 'reports', label: 'Query Reports' },
          { id: 'templates', label: 'Templates' },
        ]}
        active={tab}
        onChange={setTab}
      />
      <div className="mt-4">
        <ComingSoon prompt={2} title={tab === 'reports' ? 'Query Reports list' : 'Templates list'}>
          Filters (Name, Module, Mode, Scheduled, Distributed, Owner), the grid with ★, the edit pencil and the actions menu.
        </ComingSoon>
      </div>
    </>
  );
}

// --- SchoolCafé: workspace overlay (screen 3) ------------------------------------------------------
export function QueryReportWorkspacePage() {
  const { id } = useParams();
  return (
    <>
      <ScPageHeader
        crumbs={[...REPORTS_CRUMBS, { label: 'Query Reports', to: QR_ROUTES.scQueryReports }]}
        title={id ? `Query Report ${id}` : 'New Query Report'}
      />
      <ComingSoon prompt={2} title="Workspace">
        The full-page workspace: Module, Visual | SQL, the Data panel, Columns, Filters, Summarize, parameters, and Table | Print results.
      </ComingSoon>
    </>
  );
}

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

// --- Insights: Queriosity (Q1–Q4) ---------------------------------------------------------------
export function QueriosityPage() {
  const { id } = useParams();
  const viewer = useViewer();
  const settings = useQueriositySettings();
  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.name ?? '';
  return (
    <ToastProvider>
    <div className="min-h-full">
      <PrototypeBar />
      <header className="mb-6">
        <h1 className="flex items-center gap-3 text-3xl font-bold tracking-tight text-gray-900">
          <Telescope className="text-primary" size={28} aria-hidden /> Queriosity
        </h1>
        <p className="mt-1 text-gray-500">{id ? `Query ${id}` : 'Untitled query'}</p>
      </header>
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-sm">
        {settings.show_queriosity ? (
          <>
            <p className="text-[12px] font-semibold uppercase tracking-widest text-primary">Coming in Prompt 3</p>
            <h2 className="mt-2 text-lg font-semibold text-gray-900">Query page</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
              The full builder with Table, Chart and Pivot (each following the district&apos;s switches) and Print, plus the Open panel.
            </p>
          </>
        ) : (
          <>
            <h2 className="text-lg font-semibold text-gray-900">Queriosity is off for {district}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-gray-600">
              CyberSoft turns it on in Settings → System Settings → Queriosity. Use the Show Queriosity switch in the prototype bar to try it.
            </p>
          </>
        )}
      </div>
    </div>
    </ToastProvider>
  );
}

export function QueriosityIndexRedirect() {
  return <Navigate to={QR_ROUTES.queriosityNew} replace />;
}
