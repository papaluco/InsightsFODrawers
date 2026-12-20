// One widget on a dashboard (brief D3): title, a menu (View data, Open Run Now, Refresh), the chart, and "data as of". It loads on its own,
// in parallel with the others; if its query fails it shows its own error with Try again and the rest of the dashboard carries on.
// Every aggregate is computed in SQL (workspace/widgetData.ts wraps the report's own T-SQL as a derived table); nothing is added up here.

import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ExternalLink, Loader2, MoreVertical, RefreshCw, Rows3 } from 'lucide-react';
import { demoNow } from '../../../engine/demoClock';
import { formatDateTimeUS } from '../../../engine/dateFormat';
import { PII_WITHHELD_MESSAGE, drillRowsSql, widgetProblem, type ColumnInfo, type WidgetDef } from '../../../engine/widget';
import type { QueryContext } from '../../../engine/types';
import type { Dictionary } from '../../../engine/dictionary';
import type { DashboardReportRow, DashboardWidgetRow } from '../../../service/adminService';
import { runQuery } from '../../../service/queryReportsService';
import { useViewer } from '../../../store/prototypeStore';
import { compileDraft, generatedTsql, type Draft } from '../../../workspace/draft';
import { ensureViews } from '../../../workspace/views';
import { emptyVisual } from '../../../workspace/model';
import { liveDeps, loadCard, loadGrouped, loadMap, loadPivot, runWidgetSql, type RunDeps } from '../../../workspace/widgetData';
import { ChartCanvas, type ChartData, type DrillClick } from '../../../insights/ChartCanvas';
import { DrillDrawer } from '../../../insights/DrillDrawer';
import { PivotView } from '../../../insights/PivotView';
import { xIsDate, xLabel } from '../../../insights/chartFormat';
import { useAsync } from '../../../insights/useWidgetData';
import type { WidgetScope } from '../../../workspace/dashboard';

export type Loaded =
  | { kind: 'chart'; chart: ChartData }
  | { kind: 'pivot'; pivot: Awaited<ReturnType<typeof loadPivot>> };

/** The report as a draft the engine can compile (a Global dataset: no saved districts of its own). */
export function draftForReport(r: DashboardReportRow): Draft {
  return {
    name: r.name, description: '', ownerUserId: null, module: r.module, mode: r.mode, visual: r.visual ?? emptyVisual(), sqlText: r.sqlText ?? '',
    parameters: r.parameters ?? [], templateOrigin: null, regionIds: r.regionIds, allDistricts: r.regionIds.length === 0, views: ensureViews([]), defaultViewId: 'v1',
  };
}

export const widgetDef = (w: DashboardWidgetRow, title?: string): WidgetDef => ({
  id: w.id, version: w.version, type: w.type, mapping: w.mapping, filters: w.filters ?? [], sort: w.sort ?? [], top: w.top ?? null,
  drill: w.drill ?? { mode: 'rows', path: [], target: null }, format: { ...w.format, title: title ?? w.format.title },
});

interface Props {
  widget: DashboardWidgetRow;
  /** The title on this dashboard (the cell's own title, else the widget's). */
  title: string;
  report: DashboardReportRow | undefined;
  scope: WidgetScope;
  dict: Dictionary;
  timeZone: string;
  /** Changes when the dashboard is refreshed. */
  refreshKey: number;
  deps?: RunDeps;
  height?: number;
  /** Edit mode shows no menu (the editor has its own controls). */
  menu?: boolean;
  onRunNow?: (reportId: string, reportName: string) => void;
  onLoaded?: () => void;
}

export const DashboardWidget = forwardRef<HTMLDivElement, Props>(function DashboardWidget({ widget, title, report, scope, dict, timeZone, refreshKey, deps = liveDeps, height = 250, menu = true, onRunNow, onLoaded }, ref) {
  const viewer = useViewer();
  const [retry, setRetry] = useState(0);
  const [drill, setDrill] = useState<{ title: string; subtitle?: string; sql: string } | null>(null);
  const def = useMemo(() => widgetDef(widget, ''), [widget]);

  const ctx: QueryContext = useMemo(
    () => ({ audience: 'cybersoft', piiViewer: viewer.piiViewer, regionIds: scope.regionIds, now: demoNow(), parameters: scope.parameters }),
    [viewer.piiViewer, scope.regionIds, scope.parameters],
  );
  const key = report ? JSON.stringify([widget.id, widget.mapping, widget.filters, widget.sort, widget.top, scope.regionIds, scope.parameters, refreshKey, retry, viewer.piiViewer]) : null;

  const state = useAsync<{ loaded: Loaded; columns: ColumnInfo[]; reportTsql: string; asOf: Date }>(key, async () => {
    if (!report) throw new Error('The report behind this widget no longer exists.');
    if (scope.missing.length) throw new Error(`This report needs a value for ${scope.missing.join(', ')}.`);
    const draft = draftForReport(report);
    const compiled = compileDraft(draft, dict, ctx);
    if (!compiled.ok || !compiled.postgres) {
      throw new Error(compiled.diagnostics.find((d) => d.severity === 'error')?.message ?? 'The report behind this widget no longer runs.');
    }
    const reportTsql = (draft.mode === 'Visual' ? generatedTsql(draft, dict, ctx).tsql : draft.sqlText.trim()) ?? '';
    // The report's own columns (names and types), from a one-row run, so dates can be bucketed and fields checked.
    const probe = await runQuery(compiled.postgres, 1);
    const columns = probe.columns;
    const problem = widgetProblem(def, columns);
    if (problem) throw new Error(problem === PII_WITHHELD_MESSAGE ? problem : `This widget can't be drawn: ${problem}`);
    const i = { reportTsql, widget: def, columns, dict, ctx };
    let loaded: Loaded;
    if (def.type === 'pivot') loaded = { kind: 'pivot', pivot: await loadPivot(i, deps) };
    else if (def.type === 'card') loaded = { kind: 'chart', chart: { kind: 'card', value: (await loadCard(i, deps)).value } };
    else if (def.type === 'map') loaded = { kind: 'chart', chart: { kind: 'map', ...(await loadMap(i, deps)) } };
    else loaded = { kind: 'chart', chart: { kind: 'grouped', data: await loadGrouped(i, deps) } };
    onLoaded?.();
    return { loaded, columns, reportTsql, asOf: demoNow() };
  }, 0);

  const ready = state.status === 'ready' ? state.data : state.status === 'loading' ? state.data : undefined;

  const openRows = useCallback((click?: DrillClick) => {
    if (!ready) return;
    const isDate = xIsDate(def, ready.columns);
    const sql = drillRowsSql({ reportTsql: ready.reportTsql, widget: def, columns: ready.columns }, click ?? {});
    const what = click ? (click.zip ?? [click.x !== undefined ? xLabel(click.x ?? null, def.mapping.x?.bucket, isDate) : null, click.series].filter(Boolean).join(' · ')) : '';
    setDrill({ title: 'Rows behind this', subtitle: [title, what].filter(Boolean).join(' · '), sql });
  }, [ready, def, title]);

  const loadDrill = useCallback(() => runWidgetSql(drill!.sql, dict, ctx, deps, 200), [drill, dict, ctx, deps]);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRoot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setMenuOpen(false); menuRoot.current?.querySelector('button')?.focus(); } };
    const away = (e: MouseEvent) => { if (menuRoot.current && !menuRoot.current.contains(e.target as Node)) setMenuOpen(false); };
    document.addEventListener('keydown', key, true);
    document.addEventListener('mousedown', away);
    return () => { document.removeEventListener('keydown', key, true); document.removeEventListener('mousedown', away); };
  }, [menuOpen]);

  return (
    <section ref={ref} aria-label={title} className="flex h-full min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm" data-widget={widget.id}>
      <header className="flex items-start justify-between gap-2 px-4 pt-3">
        <h3 className="min-w-0 truncate text-[15px] font-semibold text-slate-900" title={title}>{title}</h3>
        {menu && (
          <div className="relative" ref={menuRoot}>
            <button type="button" aria-label={`Menu for ${title}`} aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"><MoreVertical size={16} aria-hidden /></button>
            {menuOpen && (
              <ul role="menu" aria-label={`${title} actions`} className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 text-[13px] shadow-lg">
                <li><button type="button" role="menuitem" disabled={!ready} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 disabled:opacity-40" onClick={() => { setMenuOpen(false); openRows(); }}><Rows3 size={14} aria-hidden /> View data</button></li>
                <li><button type="button" role="menuitem" disabled={!report} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50 disabled:opacity-40" onClick={() => { setMenuOpen(false); if (report) onRunNow?.(report.id, report.name); }}><ExternalLink size={14} aria-hidden /> Open Run Now</button></li>
                <li><button type="button" role="menuitem" className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-slate-50" onClick={() => { setMenuOpen(false); setRetry((n) => n + 1); }}><RefreshCw size={14} aria-hidden /> Refresh this widget</button></li>
              </ul>
            )}
          </div>
        )}
      </header>
      <div className="min-h-0 flex-1 px-3 py-2">
        {state.status === 'error' ? (
          <div role="alert" className="flex h-full min-h-[160px] flex-col items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-center">
            <AlertTriangle size={20} className="text-red-700" aria-hidden />
            <p className="text-[13px] text-red-900">{state.error}</p>
            <button type="button" onClick={() => setRetry((n) => n + 1)} className="rounded-lg border border-red-300 bg-white px-3 py-1 text-[12px] font-semibold text-red-800 hover:bg-red-100">Try again</button>
          </div>
        ) : !ready ? (
          <div className="flex h-full min-h-[160px] items-center justify-center gap-2 text-[13px] text-slate-600" role="status"><Loader2 size={16} className="animate-spin" aria-hidden /> Loading…</div>
        ) : (
          <div className={state.status === 'loading' ? 'opacity-60 transition-opacity' : ''} aria-busy={state.status === 'loading'}>
            {ready.loaded.kind === 'pivot' ? (
              <PivotView data={ready.loaded.pivot} format={def.format.numberFormat} valueLabel={def.mapping.pivot?.values.label ?? 'Value'} />
            ) : (
              <ChartCanvas widget={def} columns={ready.columns} result={ready.loaded.chart} onDrill={(c) => openRows(c)} height={height} />
            )}
          </div>
        )}
      </div>
      <footer className="px-4 pb-3 text-[12px] text-slate-600">
        {ready ? <>Data as of {formatDateTimeUS(ready.asOf, timeZone)}{scope.appliedFilters.length > 0 && <> · Filtered by {scope.appliedFilters.join(' and ')}</>}{scope.notApplied.length > 0 && <> · {scope.notApplied.join(' and ')} {scope.notApplied.length === 1 && !/s$/.test(scope.notApplied[0]) ? 'doesn’t' : 'don’t'} apply to this widget</>}</> : state.status === 'error' ? 'No data' : 'Loading…'}
      </footer>
      {drill && <DrillDrawer title={drill.title} subtitle={drill.subtitle} load={loadDrill} timeZone={timeZone} onClose={() => setDrill(null)} />}
    </section>
  );
});
