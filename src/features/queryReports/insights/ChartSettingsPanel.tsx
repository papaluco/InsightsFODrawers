// Q3. Chart settings panel (brief): chart type, X axis with date buckets, value with aggregate, series, sort and Top N,
// drill-down, title, number format, legend, Save as view. The chart redraws as settings change. A suggested type is
// preselected from the result's shape. Every aggregate chosen here becomes SQL (engine/widget.ts).

import { useState } from 'react';
import { BarChart3, Hash, LineChart, Map as MapIcon, Sparkles, Table2 } from 'lucide-react';
import {
  AGGREGATES, DATE_BUCKETS, NUMBER_FORMATS, columnKind, type Aggregate, type ColumnInfo, type DateBucket, type Suggestion, type WidgetDef, type WidgetType,
} from '../engine/widget';
import { BtnPrimary, BtnSecondary, Field, inputCls, PanelCard, Section } from './panelUi';
import { suggestTitle } from './chartFormat';

const TYPES: Array<{ id: Exclude<WidgetType, 'pivot'>; label: string; Icon: typeof BarChart3 }> = [
  { id: 'card', label: 'Number card', Icon: Hash },
  { id: 'bar', label: 'Bar', Icon: BarChart3 },
  { id: 'line', label: 'Line', Icon: LineChart },
  { id: 'table', label: 'Table', Icon: Table2 },
  { id: 'map', label: 'Map', Icon: MapIcon },
];

interface Props {
  widget: WidgetDef;
  columns: ColumnInfo[];
  suggestion: Suggestion | null;
  onChange: (w: WidgetDef) => void;
  /** Reports the drill-down can open. */
  reports: Array<{ id: string; name: string }>;
  onSaveAsView: (name: string) => void;
  saveLabel?: string;
  /** A saved view being edited in place: no "Save as view" box. */
  editingView?: string | null;
  /** The person may not save views (no permission to change the report). */
  canSaveView: boolean;
  saveBlockedReason?: string;
}

const kindsFor = (c: ColumnInfo) => columnKind(c);

export function ChartSettingsPanel({ widget, columns, suggestion, onChange, reports, onSaveAsView, saveLabel = 'Save as view', editingView, canSaveView, saveBlockedReason }: Props) {
  const [viewName, setViewName] = useState('');
  const m = widget.mapping;
  const set = (p: Partial<WidgetDef>) => onChange({ ...widget, ...p });
  const setMap = (p: Partial<WidgetDef['mapping']>) => onChange({ ...widget, mapping: { ...m, ...p } });
  const xCol = columns.find((c) => c.name === m.x?.field);
  const numberCols = columns.filter((c) => kindsFor(c) === 'number');
  const valueSpec = widget.type === 'map' ? m.map?.value : m.y;
  const agg = valueSpec?.aggregate ?? 'COUNT';

  const setValue = (aggregate: Aggregate, field: string | undefined) => {
    const f = aggregate === 'COUNT' || aggregate === 'COUNT_DISTINCT' ? field : field ?? numberCols[0]?.name;
    const label = aggregate === 'COUNT' && !f ? 'Rows' : `${AGGREGATES.find((a) => a.id === aggregate)?.label} of ${f}`;
    const spec = { field: f, aggregate, label: aggregate === 'COUNT' && !f ? 'Rows' : f && aggregate === 'SUM' ? f : label };
    if (widget.type === 'map') setMap({ map: { ...m.map, zipField: m.map?.zipField ?? '', value: spec } });
    else setMap({ y: spec });
  };

  const changeType = (type: WidgetType) => {
    if (type === widget.type) return;
    const next: WidgetDef = { ...widget, type };
    if (type === 'card') next.mapping = { y: m.y ?? { aggregate: 'COUNT', label: 'Rows' } };
    else if (type === 'map') next.mapping = { map: m.map ?? { zipField: columns.find((c) => /zip/i.test(c.name))?.name ?? '', value: m.y ?? { aggregate: 'COUNT', label: 'Rows' } } };
    else next.mapping = { x: m.x ?? suggestion?.mapping.x ?? { field: columns[0]?.name ?? '' }, y: m.y ?? { aggregate: 'COUNT', label: 'Rows' }, ...(m.series ? { series: m.series } : {}) };
    next.sort = [];
    onChange(next);
  };

  const filter = widget.filters[0];

  return (
    <PanelCard
      title="Chart settings"
      footer={editingView ? (
        <p className="text-[13px] text-slate-600">Editing the view <strong className="text-slate-900">{editingView}</strong>. Save the report to keep your changes.</p>
      ) : (
        <div className="space-y-2">
          <input aria-label="View name" className={inputCls} placeholder={suggestTitle(widget, columns) || 'View name'} value={viewName} onChange={(e) => setViewName(e.target.value)} disabled={!canSaveView} />
          <BtnPrimary className="w-full" disabled={!canSaveView} title={saveBlockedReason} onClick={() => { onSaveAsView(viewName.trim() || suggestTitle(widget, columns) || 'Chart'); setViewName(''); }}>{saveLabel}</BtnPrimary>
          {!canSaveView && saveBlockedReason && <p className="text-[12px] text-slate-500">{saveBlockedReason}</p>}
        </div>
      )}
    >
      {suggestion && (
        <div className="flex items-start gap-2 rounded-lg bg-indigo-50 p-3 text-[13px] text-indigo-900">
          <Sparkles size={16} className="mt-0.5 shrink-0" aria-hidden />
          <p><span className="font-semibold">Suggested: {suggestion.type === 'card' ? 'Number card' : suggestion.type[0].toUpperCase() + suggestion.type.slice(1)}.</span> {suggestion.why}</p>
        </div>
      )}

      <Section title="Chart type">
        <div role="radiogroup" aria-label="Chart type" className="grid grid-cols-5 gap-1.5">
          {TYPES.map(({ id, label, Icon }) => (
            <button key={id} type="button" role="radio" aria-checked={widget.type === id} onClick={() => changeType(id)} title={label}
              className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] font-semibold ${widget.type === id ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}>
              <Icon size={18} aria-hidden /> <span className="leading-tight">{id === 'card' ? 'Card' : label}</span>
            </button>
          ))}
        </div>
      </Section>

      {widget.type !== 'card' && widget.type !== 'map' && (
        <Section title="X axis">
          <Field label="Field">
            <select className={inputCls} value={m.x?.field ?? ''} onChange={(e) => setMap({ x: { field: e.target.value, ...(columns.find((c) => c.name === e.target.value && kindsFor(c) === 'date') ? { bucket: 'day' as DateBucket } : {}) } })}>
              <option value="">Choose a field…</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
          {xCol && columnKind(xCol) === 'date' && (
            <Field label="Group dates by">
              <select className={inputCls} value={m.x?.bucket ?? 'day'} onChange={(e) => setMap({ x: { field: m.x!.field, bucket: e.target.value as DateBucket } })}>
                {DATE_BUCKETS.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </Field>
          )}
        </Section>
      )}

      {widget.type === 'map' && (
        <Section title="ZIP code">
          <Field label="ZIP field" hint="Uses the prototype's ZIP lookup for coordinates.">
            <select className={inputCls} value={m.map?.zipField ?? ''} onChange={(e) => setMap({ map: { ...m.map, zipField: e.target.value, value: m.map?.value ?? { aggregate: 'COUNT', label: 'Rows' } } })}>
              <option value="">Choose a field…</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Name in the tooltip" hint="Shown with the ZIP and the value when you hover a bubble.">
            <select className={inputCls} value={m.map?.labelField ?? ''} onChange={(e) => setMap({ map: { zipField: m.map?.zipField ?? '', value: m.map?.value ?? { aggregate: 'COUNT', label: 'Rows' }, labelField: e.target.value || undefined } })}>
              <option value="">Automatic (District or Name column)</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
        </Section>
      )}

      <Section title="Value">
        <Field label="Calculate">
          <select className={inputCls} value={agg} onChange={(e) => setValue(e.target.value as Aggregate, valueSpec?.field)}>
            {AGGREGATES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </Field>
        <Field label="Of" hint="Added up in the query, not in the browser.">
          <select className={inputCls} value={valueSpec?.field ?? ''} onChange={(e) => setValue(agg, e.target.value || undefined)}>
            {(agg === 'COUNT' || agg === 'COUNT_DISTINCT') && <option value="">All rows</option>}
            {(agg === 'COUNT' || agg === 'COUNT_DISTINCT' ? columns : numberCols).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
      </Section>

      {(widget.type === 'bar' || widget.type === 'line' || widget.type === 'table') && (
        <Section title="Series">
          <Field label="Split by (optional)">
            <select className={inputCls} value={m.series?.field ?? ''} onChange={(e) => setMap({ series: e.target.value ? { field: e.target.value } : undefined })}>
              <option value="">One series</option>
              {columns.filter((c) => c.name !== m.x?.field).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
        </Section>
      )}

      {widget.type !== 'card' && widget.type !== 'map' && (
        <Section title="Sort and Top">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Sort by">
              <select className={inputCls} value={widget.sort[0]?.by ?? ''} onChange={(e) => set({ sort: e.target.value ? [{ by: e.target.value as 'x' | 'y', dir: widget.sort[0]?.dir ?? (e.target.value === 'y' ? 'desc' : 'asc') }] : [] })}>
                <option value="">Automatic</option>
                <option value="y">Value</option>
                <option value="x">Label</option>
              </select>
            </Field>
            <Field label="Direction">
              <select className={inputCls} disabled={!widget.sort.length} value={widget.sort[0]?.dir ?? 'desc'} onChange={(e) => set({ sort: [{ by: widget.sort[0].by, dir: e.target.value as 'asc' | 'desc' }] })}>
                <option value="desc">Highest first</option>
                <option value="asc">Lowest first</option>
              </select>
            </Field>
          </div>
          <Field label="Keep the top" hint="Leave blank to keep every group.">
            <input type="number" min={1} className={inputCls} value={widget.top ?? ''} onChange={(e) => set({ top: e.target.value ? Math.max(1, Math.floor(Number(e.target.value))) : null })} />
          </Field>
        </Section>
      )}

      <Section title="Only rows where">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <Field label="Field">
            <select className={inputCls} value={filter?.field ?? ''} onChange={(e) => set({ filters: e.target.value ? [{ field: e.target.value, operator: filter?.operator ?? 'equals', value: filter?.value ?? '' }] : [] })}>
              <option value="">No filter</option>
              {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
          <span className="pb-2 text-[13px] text-slate-600">is</span>
          <Field label="Value">
            <input className={inputCls} disabled={!filter} value={typeof filter?.value === 'string' || typeof filter?.value === 'number' ? String(filter.value) : ''} onChange={(e) => set({ filters: [{ ...filter!, operator: 'equals', value: e.target.value }] })} />
          </Field>
        </div>
      </Section>

      <Section title="Drill-down">
        <Field label="When someone clicks">
          <select className={inputCls} value={widget.drill.mode} onChange={(e) => set({ drill: { mode: e.target.value as 'rows' | 'path' | 'target', path: widget.drill.path, target: widget.drill.target } })}>
            <option value="rows">Show the rows behind it</option>
            <option value="path">Go down a path</option>
            <option value="target">Open another report</option>
          </select>
        </Field>
        {widget.drill.mode === 'path' && (
          <Field label="Then by (next field down)" hint="For example District, then Site, then Day.">
            <select className={inputCls} value={widget.drill.path[0] ?? ''} onChange={(e) => set({ drill: { ...widget.drill, path: e.target.value ? [e.target.value] : [] } })}>
              <option value="">Choose a field…</option>
              {columns.filter((c) => c.name !== m.x?.field).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
            </select>
          </Field>
        )}
        {widget.drill.mode === 'target' && (
          <Field label="Report to open">
            <select className={inputCls} value={widget.drill.target?.id ?? ''} onChange={(e) => set({ drill: { ...widget.drill, target: e.target.value ? { kind: 'report', id: e.target.value } : null } })}>
              <option value="">Choose a report…</option>
              {reports.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        )}
      </Section>

      <Section title="Display">
        <Field label="Title">
          <input className={inputCls} value={widget.format.title} onChange={(e) => set({ format: { ...widget.format, title: e.target.value } })} />
        </Field>
        <Field label="Number format">
          <select className={inputCls} value={widget.format.numberFormat} onChange={(e) => set({ format: { ...widget.format, numberFormat: e.target.value as WidgetDef['format']['numberFormat'] } })}>
            {NUMBER_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-[14px] text-slate-800">
          <input type="checkbox" className="h-4 w-4 rounded accent-indigo-600" checked={widget.format.showLegend} onChange={(e) => set({ format: { ...widget.format, showLegend: e.target.checked } })} /> Show the legend
        </label>
        <BtnSecondary onClick={() => set({ format: { ...widget.format, title: suggestTitle(widget, columns) } })}>Use a suggested title</BtnSecondary>
      </Section>
    </PanelCard>
  );
}
