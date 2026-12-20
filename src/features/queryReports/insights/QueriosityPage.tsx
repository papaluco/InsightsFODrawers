// Q2. The Queriosity query page: /queriosity/query/new and /queriosity/query/{id}, in the Insights layout. It is the shared
// workspace (sc/workspace/QueryReportWorkspace.tsx) in its Insights skin. When the district's Show Queriosity switch is off the page
// says so (the sidebar item is hidden too, decision 97); nothing saved is deleted.

import { useLocation } from 'react-router-dom';
import { ToastProvider } from '../../../components/Common/prototype/Toast';
import { DEMO_DISTRICTS } from '../access/personas';
import { PrototypeBar } from '../components/PrototypeBar';
import { WorkspaceLoader } from '../sc/workspace/QueryReportWorkspace';
import { usePrototypeStore, useQueriositySettings, useViewer } from '../store/prototypeStore';

export function QueriosityPage() {
  const viewer = useViewer();
  const settings = useQueriositySettings();
  const loaded = usePrototypeStore((s) => s.queriosity !== null);
  const location = useLocation();
  const district = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.name ?? '';
  return (
    <ToastProvider>
      <div className="min-h-full">
        <PrototypeBar />
        {!loaded ? (
          <p className="p-6 text-slate-600">Loading…</p>
        ) : settings.show_queriosity ? (
          // Keyed by the navigation, so opening another query (or a template or the draft) starts from clean state.
          <WorkspaceLoader key={location.key} variant="insights" />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h1 className="text-lg font-semibold text-slate-900">Queriosity is off for {district}</h1>
            <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
              CyberSoft turns it on in Settings → System Settings → Queriosity. Use the Show Queriosity switch in the prototype bar to try it. Queries you saved are still there; they appear when it is on again.
            </p>
          </div>
        )}
      </div>
    </ToastProvider>
  );
}
