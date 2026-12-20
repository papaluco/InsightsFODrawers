// D2/D3. Dashboard view (brief): the filter bar, a grid of widgets, and header actions (Edit, Refresh, "Last refreshed"). Widgets load in
// parallel; one that fails shows its own error. Clicking a bar, point or card opens the rows behind it; the widget menu opens Run Now.

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Loader2, Pencil, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { QrViewerDrawer } from '../../../insights/QrViewerDrawer';
import { DEMO_DISTRICTS } from '../../../access/personas';
import { getDashboard, markDashboardRefreshed } from '../../../service/adminService';
import { QR_ROUTES } from '../../../routes';
import { useViewer } from '../../../store/prototypeStore';
import { cellCount, defaultFilterValues, type FilterValues } from '../../../workspace/dashboard';
import { ScButton } from '../../ui/ScUi';
import { ErrorNote, Loading, useLoad, when } from '../adminUi';
import { DashboardWidget } from './DashboardWidget';
import { Canvas, FilterBar, indexWidgets, useDashboardData, useWidgetScopes } from './dashboardUi';

export function DashboardView({ id, onBack, onEdit }: { id: string; onBack: () => void; onEdit: () => void }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const detail = useLoad(() => getDashboard(viewer, id), [id, viewer.persona.id]);
  const { dict, calendars, districts, error: dictError } = useDashboardData();
  const [values, setValues] = useState<FilterValues | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshed, setRefreshed] = useState<string | null>(null);
  const [runNow, setRunNow] = useState<{ id: string; name: string } | null>(null);
  const d = detail.data?.dashboard ?? null;

  useEffect(() => { if (d && !values) setValues(defaultFilterValues(d.filters)); }, [d, values]);
  useEffect(() => { setRefreshed(d?.lastRefreshedOn ?? null); }, [d?.lastRefreshedOn]);
  const scopes = useWidgetScopes(detail.data, d?.filters ?? [], values ?? { dateSmart: null, districts: 'all' }, calendars);
  const { widgets, reports } = indexWidgets(detail.data);
  const tz = DEMO_DISTRICTS.find((x) => x.regionId === viewer.regionId)?.timeZone ?? 'America/Chicago';

  // "Last refreshed": stored once the dashboard has loaded, and again on every Refresh.
  const stamp = useCallback(() => { void markDashboardRefreshed(viewer, id).then((r) => setRefreshed(r.lastRefreshedOn)).catch(() => undefined); }, [viewer, id]);
  useEffect(() => { if (d && dict) stamp(); }, [d?.id, !!dict]); // eslint-disable-line react-hooks/exhaustive-deps

  if (detail.error || dictError) return <div><ErrorNote message={(detail.error ?? dictError)!} /><ScButton variant="outline" onClick={onBack}>Back to the list</ScButton></div>;
  if (!d || !dict || !values) return <Loading label="Loading the dashboard…" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <button type="button" onClick={onBack} aria-label="Back to the dashboards" className="mt-1 rounded p-1.5 text-gray-700 hover:bg-gray-100"><ArrowLeft size={20} /></button>
          <div>
            <h2 className="text-[22px] font-semibold text-gray-900">{d.name}</h2>
            {d.description && <p className="max-w-3xl text-[14px] text-gray-700">{d.description}</p>}
            <p className="mt-1 text-[12px] text-gray-600">Owner {d.ownerName ?? '—'} · Last refreshed {when(refreshed, tz)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ScButton variant="outline" onClick={() => { setRefreshKey((k) => k + 1); stamp(); }}><RefreshCw size={14} aria-hidden /> Refresh</ScButton>
          <ScButton onClick={onEdit}><Pencil size={14} aria-hidden /> Edit</ScButton>
        </div>
      </div>

      <FilterBar filters={d.filters} values={values} onChange={setValues} districts={districts} widgetTotal={cellCount(d.layout)} />

      {d.layout.rows.length === 0 ? (
        <p className="rounded border border-dashed border-gray-300 bg-white px-6 py-14 text-center text-[14px] text-gray-700">This dashboard has no widgets yet. Choose Edit to add some.</p>
      ) : (
        <Canvas
          layout={d.layout}
          renderCell={(cell) => {
            const w = widgets.get(cell.widgetId);
            const scope = scopes.get(cell.widgetId);
            if (!w || !scope) return <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-900">The widget {cell.widgetId} no longer exists. Remove it in Edit.</div>;
            return (
              <DashboardWidget
                widget={w} title={cell.title ?? w.format.title ?? w.name} report={reports.get(w.queryReportId)} scope={scope} dict={dict} timeZone={tz}
                refreshKey={refreshKey} onRunNow={(rid, name) => setRunNow({ id: rid, name })}
              />
            );
          }}
        />
      )}
      {runNow && <QrViewerDrawer reportId={runNow.id} reportName={runNow.name} onClose={() => setRunNow(null)} onEdit={(rid) => navigate(QR_ROUTES.queriosityQuery(rid))} onToast={() => undefined} />}
      {detail.loading && <p className="flex items-center gap-2 text-[12px] text-gray-600"><Loader2 size={12} className="animate-spin" aria-hidden /> Updating…</p>}
    </div>
  );
}
