// Draws a chart view from what the database returned: number card, bar, line, table or map. Insights look: white cards,
// indigo first series, no chart frame. Clicking a bar, point, table row or bubble calls `onDrill` (the widget's drill setting
// decides what happens). The SVG is what "Chart as image" and "Chart as PDF" export.

import { forwardRef, useId, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatNumber, type ColumnInfo, type NumberFormatId, type WidgetDef } from '../engine/widget';
import type { GroupedData, MapPoint } from '../workspace/widgetData';
import { wideRows } from '../workspace/widgetData';
import { seriesColor, xIsDate, xLabel } from './chartFormat';
import { MapView } from './MapView';
import { chartSummary, shortLabel, wholeNumbersOnly } from './chartSummary';

/** A category label on the x axis: angled and shortened so every one is drawn; the full name is the tooltip (and in the data table). */
function AxisTick({ x, y, payload }: { x?: number; y?: number; payload?: { value: string } }) {
  const full = String(payload?.value ?? '');
  return (
    <g transform={`translate(${x ?? 0},${y ?? 0})`}>
      <text x={0} y={0} dy={10} textAnchor="end" transform="rotate(-35)" fill="#334155" fontSize={12}><title>{full}</title>{shortLabel(full)}</text>
    </g>
  );
}

export type ChartData =
  | { kind: 'grouped'; data: GroupedData }
  | { kind: 'card'; value: number | null }
  | { kind: 'map'; points: MapPoint[]; missing: number };

export interface DrillClick {
  x?: string | number | null;
  series?: string | null;
  zip?: string;
}

interface Props {
  widget: WidgetDef;
  columns: ColumnInfo[];
  result: ChartData;
  onDrill?: (c: DrillClick) => void;
  height?: number;
}

export const ChartCanvas = forwardRef<HTMLDivElement, Props>(function ChartCanvas({ widget, columns, result, onDrill, height = 360 }, ref) {
  const fmt = widget.format.numberFormat;
  const title = widget.format.title;

  const head = title ? <h3 className="mb-3 text-[15px] font-semibold text-slate-900">{title}</h3> : null;

  if (result.kind === 'card') {
    return (
      <div ref={ref} data-chart-kind="card" data-chart-title={title} data-chart-value={result.value === null ? '' : formatNumber(result.value, fmt)} className="flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">{title || widget.mapping.y?.label}</p>
        <p className="mt-2 text-[56px] font-bold leading-none tracking-tight text-slate-900">{result.value === null ? '—' : formatNumber(result.value, fmt)}</p>
        {result.value === null && <p className="mt-2 text-[13px] text-slate-500">There is no data for this card.</p>}
      </div>
    );
  }

  if (result.kind === 'map') {
    return (
      <div ref={ref} data-chart-kind="map" className="rounded-xl border border-slate-200 bg-white p-4">
        {head}
        <MapView points={result.points} missing={result.missing} format={fmt} valueLabel={widget.mapping.map?.value.label ?? 'Value'} onSelect={onDrill ? (p) => onDrill({ zip: p.zip }) : undefined} />
      </div>
    );
  }

  const d = result.data;
  const isDate = xIsDate(widget, columns);
  const bucket = widget.mapping.x?.bucket;
  const label = (x: string | number | null) => xLabel(x, bucket, isDate);

  if (!d.points.length) {
    return <div ref={ref} className="rounded-xl border border-slate-200 bg-white p-12 text-center text-[14px] text-slate-600">There are no rows to draw.</div>;
  }

  if (widget.type === 'table') {
    return (
      <div ref={ref} data-chart-kind="table" className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {title && <h3 className="px-4 pt-4 text-[15px] font-semibold text-slate-900">{title}</h3>}
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full border-collapse text-[14px]">
            <thead className="sticky top-0 bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-700">{widget.mapping.x?.field}</th>
                {widget.mapping.series && <th className="px-4 py-2.5 text-left font-semibold text-slate-700">{widget.mapping.series.field}</th>}
                <th className="px-4 py-2.5 text-right font-semibold text-slate-700">{widget.mapping.y?.label}</th>
              </tr>
            </thead>
            <tbody>
              {d.points.map((p, i) => (
                <tr key={i} className={`border-t border-slate-100 ${onDrill ? 'cursor-pointer hover:bg-indigo-50/50' : ''}`} onClick={() => onDrill?.({ x: p.x, series: p.series })}>
                  <td className="px-4 py-2">{label(p.x)}</td>
                  {widget.mapping.series && <td className="px-4 py-2">{p.series}</td>}
                  <td className="px-4 py-2 text-right tabular-nums">{formatNumber(p.y, fmt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {d.truncated && <p className="border-t border-slate-100 px-4 py-2 text-[12px] text-amber-800">Showing the first rows only. Set a Top N to see the biggest.</p>}
      </div>
    );
  }

  const rows = wideRows(d).map((r) => ({ ...r, xLabel: label(r.x as string | number | null) }));
  const keys = d.series.length ? d.series : ['y'];
  const yName = widget.mapping.y?.label ?? 'Value';
  const common = { data: rows, margin: { top: 8, right: 16, bottom: 8, left: 8 } };
  const whole = wholeNumbersOnly(widget, d.points.map((p) => p.y));
  const summary = chartSummary(widget, d, isDate);
  // Every category gets a label while there are few enough to read (about 24); a longer date axis keeps its labels apart.
  const everyLabel = rows.length <= 24;
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
      <XAxis dataKey="xLabel" tick={<AxisTick />} tickLine={false} axisLine={{ stroke: '#CBD5E1' }} interval={everyLabel ? 0 : 'preserveStartEnd'} minTickGap={everyLabel ? 0 : 12} height={64} />
      <YAxis tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} width={64} allowDecimals={!whole} domain={[0, 'auto']} tickFormatter={(v) => formatNumber(v, fmt)} />
      <Tooltip formatter={(v: number, name: string) => [formatNumber(v, fmt), name === 'y' ? yName : name]} labelStyle={{ fontWeight: 600 }} />
      {widget.format.showLegend && keys.length > 1 && <Legend iconType="square" formatter={(v: string) => <span style={{ color: '#334155', fontSize: 13 }}>{v}</span>} />}
    </>
  );
  const click = (row: { x?: string | number | null }, series?: string) => onDrill?.({ x: (row.x as string | number | null) ?? null, series: series ?? null });

  return (
    <div ref={ref} data-chart-kind={widget.type} data-chart-title={title} data-chart-legend={keys.length > 1 && widget.format.showLegend ? keys.join('|') : ''} className="rounded-xl border border-slate-200 bg-white p-4">
      {head}
      <div style={{ height }} role="img" aria-label={`${title ? `${title}. ` : ''}${summary}`}>
        <ResponsiveContainer width="100%" height="100%">
          {widget.type === 'line' ? (
            <LineChart {...common}>
              {axes}
              {keys.map((k, i) => (
                <Line key={k} type="monotone" dataKey={k} name={k === 'y' ? yName : k} stroke={seriesColor(i)} strokeWidth={2.5} dot={rows.length < 40}
                  activeDot={{ r: 5, onClick: ((_e: unknown, p: { payload?: { x?: string | number | null } }) => click(p.payload ?? {}, k === 'y' ? undefined : k)) as never }} />
              ))}
            </LineChart>
          ) : (
            <BarChart {...common}>
              {axes}
              {keys.map((k, i) => (
                <Bar key={k} dataKey={k} name={k === 'y' ? yName : k} fill={seriesColor(i)} radius={[3, 3, 0, 0]} cursor={onDrill ? 'pointer' : 'default'}
                  onClick={(p: { payload?: { x?: string | number | null } }) => click(p.payload ?? {}, k === 'y' ? undefined : k)} />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[12px] text-slate-600">{summary}</p>
      <DataTable widget={widget} d={d} label={label} fmt={fmt} />
      {d.truncated && <p className="mt-2 text-[12px] text-amber-800">Showing the first {d.points.length.toLocaleString()} groups. Set a Top N to see the biggest.</p>}
    </div>
  );
});

/** The chart's numbers as a table: the text alternative for people who can't see the picture (Prompt 6, accessibility). */
function DataTable({ widget, d, label, fmt }: { widget: WidgetDef; d: GroupedData; label: (x: string | number | null) => string; fmt: NumberFormatId }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="mt-1">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="text-[12px] font-semibold text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
        {open ? 'Hide the data table' : 'Show as table'}
      </button>
      {open && (
        <div id={id} className="mt-2 max-h-56 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full border-collapse text-[13px]">
            <caption className="sr-only">{widget.format.title || 'Chart data'}</caption>
            <thead className="bg-slate-50"><tr><th scope="col" className="px-3 py-1.5 text-left font-semibold text-slate-700">{widget.mapping.x?.field}</th>{widget.mapping.series && <th scope="col" className="px-3 py-1.5 text-left font-semibold text-slate-700">{widget.mapping.series.field}</th>}<th scope="col" className="px-3 py-1.5 text-right font-semibold text-slate-700">{widget.mapping.y?.label ?? 'Value'}</th></tr></thead>
            <tbody>{d.points.map((p, i) => <tr key={i} className="border-t border-slate-100"><td className="px-3 py-1">{label(p.x)}</td>{widget.mapping.series && <td className="px-3 py-1">{p.series}</td>}<td className="px-3 py-1 text-right tabular-nums">{formatNumber(p.y, fmt)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
