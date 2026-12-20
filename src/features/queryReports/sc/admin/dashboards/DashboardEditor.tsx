// D3/D4. Layout editor (brief "Dashboard edit mode"): add a widget from any saved chart, pivot or number-card view; drag a widget to another
// place (a cell, or a new row between rows); resize it across the 12 columns (drag the handle on its right edge, or use the − and + buttons);
// set its title; remove it; choose which widgets each filter applies to. Done saves, Cancel discards. Leaving with unsaved changes warns.
// Native drag and drop and pointer events: no layout library.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, GripVertical, Minus, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../../../components/Common/toastContext';
import { ConfirmDialog } from '../../../../onboarding/components/ui/primitives';
import { DEMO_DISTRICTS } from '../../../access/personas';
import { useLeaveGuard } from '../../../insights/useLeaveGuard';
import { getDashboard, saveDashboard, type DashboardDetail, type DashboardReportRow, type DashboardWidgetRow, type PickerView } from '../../../service/adminService';
import { useViewer } from '../../../store/prototypeStore';
import {
  EMPTY_LAYOUT, MIN_SPAN, cellCount, nudgeCell, addWidget, defaultFilterValues, layoutSnapshot, moveCell, removeCell, resizeCell, setCellTitle, widgetIds,
  type CellRef, type DashboardFilter, type DashboardLayout, type DropTarget,
} from '../../../workspace/dashboard';
import { ScTextArea, ScTextField } from '../../ui/ScForm';
import { ScButton } from '../../ui/ScUi';
import { ErrorNote, Loading, Panel, useLoad } from '../adminUi';
import { DashboardWidget } from './DashboardWidget';
import { Canvas, FilterBar, indexWidgets, useDashboardData, useWidgetScopes } from './dashboardUi';
import { WidgetPickerDrawer } from './WidgetPickerDrawer';

const NEW_FILTERS: DashboardFilter[] = [
  { name: 'DateRange', label: 'Dates', type: 'dateRange', semantic: 'Date', default: { smart: 'Last30Days' }, appliesTo: 'all' },
  { name: 'District', label: 'Districts', type: 'multiSelect', semantic: 'District', default: 'all', appliesTo: 'all' },
];

export function DashboardEditor({ id, onDone, onCancel }: { id: string | null; onDone: (id: string) => void; onCancel: () => void }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const loaded = useLoad<DashboardDetail | null>(() => (id ? getDashboard(viewer, id) : Promise.resolve(null)), [id, viewer.persona.id]);
  const { dict, calendars, districts, error: dictError } = useDashboardData();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [layout, setLayout] = useState<DashboardLayout>(EMPTY_LAYOUT);
  const [filters, setFilters] = useState<DashboardFilter[]>(NEW_FILTERS);
  const [known, setKnown] = useState<{ widgets: Map<string, DashboardWidgetRow>; reports: Map<string, DashboardReportRow> }>({ widgets: new Map(), reports: new Map() });
  const [original, setOriginal] = useState<string | null>(null);
  const [version, setVersion] = useState<number | undefined>(undefined);
  const [module, setModule] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [drag, setDrag] = useState<CellRef | null>(null);
  const [over, setOver] = useState<string | null>(null);

  // Start from the saved dashboard (or an empty one).
  const ready = !loaded.loading && !!dict;
  useEffect(() => {
    if (loaded.loading || original !== null) return;
    const d = loaded.data?.dashboard;
    const idx = indexWidgets(loaded.data);
    setKnown(idx);
    if (d) { setName(d.name); setDescription(d.description ?? ''); setLayout(d.layout); setFilters(d.filters); setVersion(d.version); setModule(d.module); setOriginal(layoutSnapshot(d.name, d.description ?? '', d.layout, d.filters)); }
    else setOriginal(layoutSnapshot('', '', EMPTY_LAYOUT, NEW_FILTERS));
  }, [loaded.loading, loaded.data, original]);

  const dirty = original !== null && layoutSnapshot(name, description, layout, filters) !== original;
  useLeaveGuard(dirty, setLeaveTo);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const detail: DashboardDetail | null = useMemo(() => ({ dashboard: null as never, widgets: [...known.widgets.values()], reports: [...known.reports.values()] }), [known]);
  const values = useMemo(() => defaultFilterValues(filters), [filters]);
  const scopes = useWidgetScopes(detail, filters, values, calendars);
  const tz = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.timeZone ?? 'America/Chicago';
  const used = widgetIds(layout);

  const add = (v: PickerView, placement: 'newRow' | 'nextToLast') => {
    setKnown((k) => ({ widgets: new Map(k.widgets).set(v.id, v), reports: new Map(k.reports).set(v.report.id, v.report) }));
    setLayout((l) => addWidget(l, v.id, placement));
    setPicker(false);
  };

  const save = async () => {
    if (!name.trim()) return setError('Give the dashboard a name.');
    if (layout.rows.length === 0) return setError('Add at least one widget.');
    setSaving(true);
    setError(null);
    try {
      const saved = await saveDashboard(viewer, { id: id ?? undefined, expectedVersion: version, name, description, module, filters, layout });
      setOriginal(layoutSnapshot(name, description, layout, filters));
      showToast(`Saved "${saved.name}".`, 'success');
      onDone(saved.id);
    } catch (e) { setError((e as Error).message); setSaving(false); }
  };

  // --- Dragging ---------------------------------------------------------------------------------------------
  const drop = (target: DropTarget) => {
    if (drag) setLayout((l) => moveCell(l, drag, target));
    setDrag(null);
    setOver(null);
  };
  const resizing = useRef<{ at: CellRef; start: number; span: number; startLayout: DashboardLayout; colPx: number } | null>(null);
  const beginResize = (e: React.PointerEvent, at: CellRef, span: number) => {
    const grid = (e.currentTarget as HTMLElement).closest('.grid') as HTMLElement | null;
    resizing.current = { at, start: e.clientX, span, startLayout: layout, colPx: (grid?.getBoundingClientRect().width ?? 960) / 12 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const moveResize = (e: React.PointerEvent) => {
    const r = resizing.current;
    if (!r) return;
    setLayout(resizeCell(r.startLayout, r.at, r.span + Math.round((e.clientX - r.start) / r.colPx)));
  };

  if (loaded.error || dictError) return <ErrorNote message={(loaded.error ?? dictError)!} />;
  if (!ready || original === null) return <Loading label="Opening the editor…" />;

  const dropZone = (row: number) => (
    <div
      onDragOver={(e) => { if (drag) { e.preventDefault(); setOver(`row-${row}`); } }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => { e.preventDefault(); drop({ kind: 'newRow', row }); }}
      className={`my-1 flex items-center justify-center rounded border border-dashed text-[12px] transition-all ${drag ? 'h-9 border-primary/60 text-primary' : 'h-1.5 border-transparent text-transparent'} ${over === `row-${row}` ? 'bg-primary/15' : drag ? 'bg-primary/5' : ''}`}
      aria-hidden={!drag}
    >
      {drag ? 'Drop here for a new row' : ''}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[22px] font-semibold text-gray-900">{id ? 'Edit dashboard' : 'New dashboard'}</h2>
        <div className="flex items-center gap-2">
          {dirty && <span className="rounded bg-amber-100 px-2 py-1 text-[12px] font-semibold text-amber-900">Unsaved changes</span>}
          <ScButton variant="outline" onClick={() => (dirty ? setConfirmCancel(true) : onCancel())} disabled={saving}>Cancel</ScButton>
          <ScButton onClick={() => void save()} disabled={saving || !dirty}>Done</ScButton>
        </div>
      </div>
      {error && <p role="alert" className="rounded border border-red-200 bg-red-50 px-4 py-2 text-[14px] text-red-800">{error}</p>}

      <Panel>
        <div className="grid gap-4 px-4 py-5 md:grid-cols-3">
          <ScTextField label="Name" required value={name} onChange={(e) => { setName(e.target.value); setError(null); }} />
          <ScTextArea label="Description" className="md:col-span-2" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </Panel>

      <Panel title="Filters" actions={<span className="text-[12px] text-gray-600">Choose which widgets each filter applies to.</span>}>
        <ul className="divide-y divide-gray-200">
          {filters.map((f, fi) => (
            <li key={f.name} className="px-4 py-3">
              <p className="text-[14px] font-semibold text-gray-900">{f.label}</p>
              <label className="mt-1 flex items-center gap-2 text-[13px]"><input type="radio" name={`ap-${f.name}`} className="accent-primary" checked={f.appliesTo === 'all'} onChange={() => setFilters((fs) => fs.map((x, i) => (i === fi ? { ...x, appliesTo: 'all' } : x)))} /> Every widget</label>
              <label className="flex items-center gap-2 text-[13px]"><input type="radio" name={`ap-${f.name}`} className="accent-primary" checked={f.appliesTo !== 'all'} onChange={() => setFilters((fs) => fs.map((x, i) => (i === fi ? { ...x, appliesTo: used } : x)))} /> Only these widgets</label>
              {f.appliesTo !== 'all' && (
                <div className="ml-6 mt-1 flex flex-wrap gap-x-5 gap-y-1">
                  {used.map((wid) => (
                    <label key={wid} className="flex items-center gap-1.5 text-[13px]">
                      <input type="checkbox" className="accent-primary" checked={(f.appliesTo as string[]).includes(wid)}
                        onChange={(e) => setFilters((fs) => fs.map((x, i) => (i === fi ? { ...x, appliesTo: e.target.checked ? [...(x.appliesTo as string[]), wid] : (x.appliesTo as string[]).filter((y) => y !== wid) } : x)))} />
                      {known.widgets.get(wid)?.format.title || known.widgets.get(wid)?.name || wid}
                    </label>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Panel>

      <FilterBar filters={filters} values={values} onChange={() => undefined} districts={districts} disabled widgetTotal={cellCount(layout)} />

      <div className="flex items-center justify-between">
        <p className="text-[13px] text-gray-700">Drag a widget by its handle to move it, or use the arrow buttons. Drag the right edge, or use − and +, to resize.</p>
        <ScButton variant="outline" onClick={() => setPicker(true)}><Plus size={14} aria-hidden /> Add widget</ScButton>
      </div>

      {layout.rows.length === 0 ? (
        <p className="rounded border border-dashed border-gray-300 bg-white px-6 py-14 text-center text-[14px] text-gray-700">Nothing here yet. Choose Add widget to place the first one.</p>
      ) : (
        <Canvas
          layout={layout}
          between={dropZone}
          renderCell={(cell, at) => {
            const w = known.widgets.get(cell.widgetId);
            const scope = scopes.get(cell.widgetId);
            const isDrag = drag?.row === at.row && drag.cell === at.cell;
            const key = `${at.row}-${at.cell}`;
            return (
              <div
                data-cell={key}
                onDragOver={(e) => { if (drag && !isDrag) { e.preventDefault(); setOver(key); } }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  const box = e.currentTarget.getBoundingClientRect();
                  drop({ kind: 'cell', row: at.row, index: e.clientX < box.left + box.width / 2 ? at.cell : at.cell + 1 });
                }}
                className={`flex h-full flex-col rounded-xl border-2 bg-white p-2 transition-colors ${isDrag ? 'border-primary opacity-50' : over === key ? 'border-primary bg-primary/5' : 'border-dashed border-gray-300'}`}
              >
                <div className="mb-2 flex items-center gap-1.5">
                  <span
                    draggable
                    role="button"
                    tabIndex={0}
                    aria-label={`Move ${cell.title ?? w?.name ?? 'widget'}`}
                    onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', key); setDrag(at); }}
                    onDragEnd={() => { setDrag(null); setOver(null); }}
                    className="cursor-grab rounded p-1 text-gray-600 hover:bg-gray-100 active:cursor-grabbing"
                  ><GripVertical size={18} aria-hidden /></span>
                  <input
                    aria-label={`Title of ${w?.name ?? 'widget'}`}
                    placeholder={w?.format.title || w?.name || 'Widget title'}
                    value={cell.title ?? ''}
                    onChange={(e) => setLayout((l) => setCellTitle(l, at, e.target.value))}
                    className="h-8 min-w-0 flex-1 rounded border border-gray-300 px-2 text-[13px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button type="button" aria-label={`Move ${cell.title ?? w?.name ?? 'widget'} earlier`} onClick={() => setLayout((l) => nudgeCell(l, at, -1))} className="rounded p-1 text-gray-700 hover:bg-gray-100"><ArrowLeft size={14} aria-hidden /></button>
                  <button type="button" aria-label={`Move ${cell.title ?? w?.name ?? 'widget'} later`} onClick={() => setLayout((l) => nudgeCell(l, at, 1))} className="rounded p-1 text-gray-700 hover:bg-gray-100"><ArrowRight size={14} aria-hidden /></button>
                  <button type="button" aria-label="Narrower" disabled={cell.span <= MIN_SPAN} onClick={() => setLayout((l) => resizeCell(l, at, cell.span - 1))} className="rounded p-1 text-gray-700 hover:bg-gray-100 disabled:opacity-30"><Minus size={14} aria-hidden /></button>
                  <span className="w-12 text-center text-[12px] tabular-nums text-gray-700" title="Columns of 12">{cell.span}/12</span>
                  <button type="button" aria-label="Wider" disabled={cell.span >= 12} onClick={() => setLayout((l) => resizeCell(l, at, cell.span + 1))} className="rounded p-1 text-gray-700 hover:bg-gray-100 disabled:opacity-30"><Plus size={14} aria-hidden /></button>
                  <button type="button" aria-label={`Remove ${cell.title ?? w?.name ?? 'widget'}`} onClick={() => setLayout((l) => removeCell(l, at))} className="rounded p-1 text-gray-700 hover:bg-red-50 hover:text-red-700"><Trash2 size={15} aria-hidden /></button>
                </div>
                <div className="relative min-h-0 flex-1">
                  {w && scope ? (
                    <DashboardWidget widget={w} title={cell.title ?? w.format.title ?? w.name} report={known.reports.get(w.queryReportId)} scope={scope} dict={dict!} timeZone={tz} refreshKey={0} menu={false} height={170} />
                  ) : <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-[13px] text-red-900">This widget no longer exists. Remove it.</p>}
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Drag to resize"
                    onPointerDown={(e) => beginResize(e, at, cell.span)}
                    onPointerMove={moveResize}
                    onPointerUp={() => { resizing.current = null; }}
                    className="absolute right-[-10px] top-0 h-full w-3 cursor-col-resize touch-none rounded bg-primary/0 hover:bg-primary/30"
                  />
                </div>
              </div>
            );
          }}
        />
      )}

      {picker && dict && <WidgetPickerDrawer dict={dict} calendars={calendars} already={used} onAdd={add} onClose={() => setPicker(false)} />}
      {confirmCancel && (
        <ConfirmDialog title="Discard your changes?" confirmLabel="Discard" destructive onConfirm={() => { setConfirmCancel(false); onCancel(); }} onClose={() => setConfirmCancel(false)}>
          <p>The dashboard goes back to how it was last saved.</p>
        </ConfirmDialog>
      )}
      {leaveTo && (
        <ConfirmDialog title="Leave without saving?" confirmLabel="Leave" destructive onConfirm={() => { const to = leaveTo; setLeaveTo(null); setOriginal(layoutSnapshot(name, description, layout, filters)); navigate(to); }} onClose={() => setLeaveTo(null)}>
          <p>Your changes to this dashboard haven't been saved.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
