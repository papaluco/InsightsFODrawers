// D4. Widget picker (brief "Add widget ... from a saved view"): search the saved chart, pivot and number-card views of every Query Report by
// name, report, module and type, preview the one you pick, and place it (a new row, or next to the last widget).

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { DEMO_DISTRICTS } from '../../../access/personas';
import type { Dictionary } from '../../../engine/dictionary';
import type { DistrictCalendar } from '../../../engine/smartParameters';
import { listWidgetViews, type PickerView } from '../../../service/adminService';
import { useViewer } from '../../../store/prototypeStore';
import { MODULE_LABEL } from '../../listModel';
import { ScDrawer } from '../../ui/ScDrawer';
import { ScSelect, ScTextField } from '../../ui/ScForm';
import { ScBadge } from '../../ui/ScGrid';
import { ScButton } from '../../ui/ScUi';
import { ErrorNote, Loading, useLoad } from '../adminUi';
import { defaultFilterValues, type DashboardFilter } from '../../../workspace/dashboard';
import { DashboardWidget } from './DashboardWidget';
import { useWidgetScopes } from './dashboardUi';

const TYPE_LABEL: Record<string, string> = { card: 'Number card', bar: 'Bar chart', line: 'Line chart', table: 'Table', map: 'Map', pivot: 'Pivot' };

export function WidgetPickerDrawer({ dict, calendars, onAdd, onClose, already }: {
  dict: Dictionary;
  calendars: DistrictCalendar[];
  onAdd: (view: PickerView, placement: 'newRow' | 'nextToLast') => void;
  onClose: () => void;
  /** Widget ids already on the dashboard. */
  already: string[];
}) {
  const viewer = useViewer();
  const q = useLoad(() => listWidgetViews(viewer), [viewer.persona.id]);
  const [search, setSearch] = useState('');
  const [module, setModule] = useState('All');
  const [type, setType] = useState('All');
  const [picked, setPicked] = useState<string | null>(null);
  const [placement, setPlacement] = useState<'newRow' | 'nextToLast'>('newRow');

  const shown = useMemo(() => {
    const s = search.trim().toLowerCase();
    return (q.data ?? []).filter((v) => (module === 'All' || v.module === module) && (type === 'All' || v.type === type) && (!s || `${v.name} ${v.reportName} ${v.format.title ?? ''}`.toLowerCase().includes(s)));
  }, [q.data, search, module, type]);
  const view = (q.data ?? []).find((v) => v.id === picked) ?? null;

  // The preview runs with its report's own defaults, across every district.
  const filters: DashboardFilter[] = [];
  const detailLike = useMemo(() => (view ? { dashboard: null as never, widgets: [view], reports: [view.report] } : null), [view]);
  const scopes = useWidgetScopes(detailLike, filters, defaultFilterValues(filters), calendars);
  const tz = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.timeZone ?? 'America/Chicago';

  return (
    <ScDrawer
      title="Add a widget"
      subtitle="Pick a saved chart, pivot or number-card view"
      width="max-w-[880px]"
      onClose={onClose}
      footer={<>
        <ScButton variant="outline" onClick={onClose}>Cancel</ScButton>
        <ScButton disabled={!view} onClick={() => view && onAdd(view, placement)}>Add to the dashboard</ScButton>
      </>}
    >
      <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
        <div className="space-y-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-3 text-gray-500" aria-hidden />
            <ScTextField label="Search" value={search} onChange={(e) => setSearch(e.target.value)} className="[&_input]:pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <ScSelect label="Module" value={module} onChange={(e) => setModule(e.target.value)}><option value="All">All</option><option value="DataExchange">Data Exchange</option><option value="System">System</option></ScSelect>
            <ScSelect label="Type" value={type} onChange={(e) => setType(e.target.value)}><option value="All">All</option>{Object.entries(TYPE_LABEL).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</ScSelect>
          </div>
          {q.error ? <ErrorNote message={q.error} /> : q.loading ? <Loading /> : (
            <ul className="max-h-[52vh] divide-y divide-gray-200 overflow-y-auto rounded border border-gray-200" aria-label="Saved views">
              {shown.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-gray-600">No saved view matches.</li>}
              {shown.map((v) => (
                <li key={v.id}>
                  <button type="button" onClick={() => setPicked(v.id)} aria-pressed={picked === v.id} className={`flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left hover:bg-primary/5 ${picked === v.id ? 'bg-primary/10' : ''}`}>
                    <span className="min-w-0"><span className="block truncate text-[14px] font-semibold text-gray-900">{v.name}</span><span className="block truncate text-[12px] text-gray-600">{v.reportName} · {MODULE_LABEL[v.module]}</span></span>
                    <span className="flex shrink-0 flex-col items-end gap-1"><ScBadge tone="info">{TYPE_LABEL[v.type] ?? v.type}</ScBadge>{already.includes(v.id) && <span className="text-[11px] text-gray-600">On the dashboard</span>}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-3">
          <p className="text-[13px] font-semibold text-gray-900">Preview</p>
          {view ? (
            <>
              <div className="min-h-[300px]"><DashboardWidget widget={view} title={view.format.title || view.name} report={view.report} scope={scopes.get(view.id)!} dict={dict} timeZone={tz} refreshKey={0} menu={false} height={200} /></div>
              <fieldset className="space-y-1 text-[14px]">
                <legend className="mb-1 text-[13px] font-semibold text-gray-900">Placement</legend>
                <label className="flex items-center gap-2"><input type="radio" name="placement" className="accent-primary" checked={placement === 'newRow'} onChange={() => setPlacement('newRow')} /> New row at the bottom</label>
                <label className="flex items-center gap-2"><input type="radio" name="placement" className="accent-primary" checked={placement === 'nextToLast'} onChange={() => setPlacement('nextToLast')} /> Next to the last widget</label>
              </fieldset>
            </>
          ) : <p className="rounded border border-dashed border-gray-300 px-4 py-12 text-center text-[14px] text-gray-600">Pick a view on the left to see it here.</p>}
        </div>
      </div>
    </ScDrawer>
  );
}
