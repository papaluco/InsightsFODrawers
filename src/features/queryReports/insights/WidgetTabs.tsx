// The Chart and Pivot tabs of the Queriosity query page (Q3, Q4), and the same views when they are saved (an extra tab per
// view). A tab holds the settings panel on the right and the drawing on the left. Data comes from engine/widget.ts SQL run through
// the compiler; drill-down opens the rows behind a click, goes down a path, or opens another report.

import { forwardRef, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Loader2 } from 'lucide-react';
import type { Dictionary } from '../engine/dictionary';
import type { QueryContext } from '../engine/types';
import { drillRowsSql, PII_WITHHELD_MESSAGE, widgetProblem, type ColumnInfo, type Suggestion, type WidgetDef } from '../engine/widget';
import { runWidgetSql, liveDeps, loadCard, loadGrouped, loadMap, loadPivot, type PivotData, type RunDeps } from '../workspace/widgetData';
import { ChartCanvas, type ChartData, type DrillClick } from './ChartCanvas';
import { xIsDate, xLabel } from './chartFormat';
import { ChartSettingsPanel } from './ChartSettingsPanel';
import { DrillDrawer } from './DrillDrawer';
import { PivotSettingsPanel } from './PivotSettingsPanel';
import { PivotView } from './PivotView';
import { useAsync } from './useWidgetData';
import { usedRowsSql, type NumberFormatId } from '../engine/widget';

/** Counts the report rows a view used and tells the header. */
function useRowsUsed(env: WidgetEnv, widget: WidgetDef, enabled: boolean) {
  const deps = env.deps ?? liveDeps;
  const key = enabled && env.reportTsql ? JSON.stringify(['rows', widget.filters, env.reportTsql, ctxKey(env.ctx)]) : null;
  const state = useAsync<number>(key, async () => Number((await runWidgetSql(usedRowsSql({ reportTsql: env.reportTsql!, widget }), env.dict, env.ctx, deps, 1)).rows[0]?.n ?? 0), 0);
  const n = state.status === 'ready' ? state.data : null;
  const report = env.onRowsUsed;
  useEffect(() => { report?.(n); }, [n, report]);
  useEffect(() => () => report?.(null), [report]);
}

/** What both tabs need from the page. */
export interface WidgetEnv {
  dict: Dictionary;
  ctx: QueryContext;
  /** The report's own T-SQL with @Parameters (null until the report has content). */
  reportTsql: string | null;
  /** The report's output columns (from its last run or preview). */
  columns: ColumnInfo[];
  timeZone: string;
  reports: Array<{ id: string; name: string }>;
  onOpenReport: (id: string) => void;
  canSaveView: boolean;
  saveBlockedReason?: string;
  deps?: RunDeps;
  /** Output columns left out because the viewer has no PII access ('all': the whole report needs PII). Prompt 3b answers. */
  withheld?: readonly string[] | 'all';
  /** Told how many report rows the open view used, so the results header can show it (Prompt 4 item 26). */
  onRowsUsed?: (n: number | null) => void;
  /** Told the open pivot's data, so Export can offer "Pivot as Excel" (Prompt 4 item 33). */
  onPivot?: (p: { data: PivotData; format: NumberFormatId; valueLabel: string; title?: string } | null) => void;
}

const ctxKey = (c: QueryContext) => `${c.audience}|${c.piiViewer}|${c.regionIds.join(',')}|${JSON.stringify(c.parameters ?? {})}`;

const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-[14px] text-slate-600">{children}</div>
);

interface ChartTabProps {
  env: WidgetEnv;
  widget: WidgetDef;
  onWidget: (w: WidgetDef) => void;
  suggestion: Suggestion | null;
  editingView?: string | null;
  onSaveAsView: (name: string) => void;
}

export const ChartTab = forwardRef<HTMLDivElement, ChartTabProps>(function ChartTab({ env, widget, onWidget, suggestion, editingView, onSaveAsView }, ref) {
  const deps = env.deps ?? liveDeps;
  const [stack, setStack] = useState<Array<{ field: string; value: string | number | null; label: string }>>([]);
  const [drill, setDrill] = useState<{ title: string; subtitle?: string; sql: string } | null>(null);

  // Path drill-down: each level filters by what was clicked and shows the next field.
  const effective: WidgetDef = useMemo(() => {
    if (!stack.length) return widget;
    const next = widget.drill.path[stack.length - 1];
    return {
      ...widget,
      filters: [...widget.filters, ...stack.map((s) => ({ field: s.field, operator: 'equals' as const, value: (s.value ?? '') as string | number }))],
      mapping: { ...widget.mapping, x: { field: next } },
    };
  }, [widget, stack]);

  const problem = env.reportTsql ? widgetProblem(effective, env.columns, env.withheld) : 'Run the report, then set up a chart.';
  const key = !problem && env.reportTsql ? JSON.stringify([effective, env.reportTsql, ctxKey(env.ctx)]) : null;
  useRowsUsed(env, effective, !problem);
  const state = useAsync<ChartData>(key, async () => {
    const i = { reportTsql: env.reportTsql!, widget: effective, columns: env.columns, dict: env.dict, ctx: env.ctx };
    if (effective.type === 'card') return { kind: 'card', value: (await loadCard(i, deps)).value };
    if (effective.type === 'map') return { kind: 'map', ...(await loadMap(i, deps)) };
    return { kind: 'grouped', data: await loadGrouped(i, deps) };
  });

  const onDrill = useCallback((c: DrillClick) => {
    const w = effective;
    if (widget.drill.mode === 'target' && widget.drill.target) return env.onOpenReport(widget.drill.target.id);
    const isDate = xIsDate(w, env.columns);
    if (widget.drill.mode === 'path' && widget.drill.path[stack.length] && w.mapping.x && !isDate && c.x !== undefined) {
      return setStack((s) => [...s, { field: w.mapping.x!.field, value: c.x ?? null, label: xLabel(c.x ?? null, w.mapping.x?.bucket, false) }]);
    }
    const sql = drillRowsSql({ reportTsql: env.reportTsql!, widget: w, columns: env.columns }, c);
    const what = c.zip ?? [c.x !== undefined ? xLabel(c.x ?? null, w.mapping.x?.bucket, isDate) : null, c.series].filter(Boolean).join(' · ');
    setDrill({ title: 'Rows behind this', subtitle: what || undefined, sql });
  }, [effective, widget.drill, env, stack.length]);

  const loadDrill = useCallback(() => runWidgetSql(drill!.sql, env.dict, env.ctx, deps, 200), [drill, env.dict, env.ctx, deps]);

  return (
    <div className={`grid items-start gap-4 ${problem === PII_WITHHELD_MESSAGE ? '' : 'lg:grid-cols-[1fr_340px]'}`}>
      <div className="min-w-0 space-y-3">
        {stack.length > 0 && (
          <nav aria-label="Drill path" className="flex flex-wrap items-center gap-2 text-[13px]">
            <button type="button" onClick={() => setStack((s) => s.slice(0, -1))} className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"><ChevronLeft size={14} aria-hidden /> Back</button>
            <span className="text-slate-600">{stack.map((s) => `${s.field}: ${s.label}`).join(' › ')}</span>
          </nav>
        )}
        {problem ? (
          <Empty>{problem}</Empty>
        ) : state.status === 'error' ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-[14px] text-red-900">{state.error}</div>
        ) : state.status === 'ready' || (state.status === 'loading' && state.data) ? (
          <div className={state.status === 'loading' ? 'opacity-60 transition-opacity' : ''} aria-busy={state.status === 'loading'}>
            <ChartCanvas ref={ref} widget={effective} columns={env.columns} result={(state.status === 'ready' ? state.data : state.data!)} onDrill={onDrill} />
          </div>
        ) : (
          <Empty><span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden /> Drawing…</span></Empty>
        )}
      </div>
      {problem !== PII_WITHHELD_MESSAGE && <ChartSettingsPanel
        widget={widget} columns={env.columns} suggestion={suggestion} onChange={(w) => { setStack([]); onWidget(w); }} reports={env.reports}
        onSaveAsView={onSaveAsView} editingView={editingView} canSaveView={env.canSaveView} saveBlockedReason={env.saveBlockedReason}
      />}
      {drill && <DrillDrawer title={drill.title} subtitle={drill.subtitle} load={loadDrill} timeZone={env.timeZone} onClose={() => setDrill(null)} />}
    </div>
  );
});

interface PivotTabProps {
  env: WidgetEnv;
  widget: WidgetDef;
  onWidget: (w: WidgetDef) => void;
  editingView?: string | null;
  onSaveAsView: (name: string) => void;
}

export function PivotTab({ env, widget, onWidget, editingView, onSaveAsView }: PivotTabProps) {
  const deps = env.deps ?? liveDeps;
  const problem = env.reportTsql ? widgetProblem(widget, env.columns, env.withheld) : 'Run the report, then set up a pivot.';
  const key = !problem && env.reportTsql ? JSON.stringify([widget, env.reportTsql, ctxKey(env.ctx)]) : null;
  useRowsUsed(env, widget, !problem);
  const state = useAsync(key, () => loadPivot({ reportTsql: env.reportTsql!, widget, columns: env.columns, dict: env.dict, ctx: env.ctx }, deps));
  const ready = state.status === 'ready' ? state.data : null;
  const report = env.onPivot;
  useEffect(() => { report?.(ready ? { data: ready, format: widget.format.numberFormat, valueLabel: widget.mapping.pivot?.values.label ?? 'Value', title: widget.format.title } : null); }, [ready, report, widget.format.numberFormat, widget.format.title, widget.mapping.pivot?.values.label]);
  useEffect(() => () => report?.(null), [report]);
  return (
    <div className={`grid items-start gap-4 ${problem === PII_WITHHELD_MESSAGE ? '' : 'lg:grid-cols-[1fr_340px]'}`}>
      <div className="min-w-0">
        {problem ? <Empty>{problem}</Empty> : state.status === 'error' ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-[14px] text-red-900">{state.error}</div>
        ) : state.status === 'ready' || (state.status === 'loading' && state.data) ? (
          <div className={state.status === 'loading' ? 'opacity-60 transition-opacity' : ''} aria-busy={state.status === 'loading'}>
            <PivotView data={state.data!} format={widget.format.numberFormat} valueLabel={widget.mapping.pivot?.values.label ?? 'Value'} title={widget.format.title} />
          </div>
        ) : <Empty><span className="flex items-center gap-2"><Loader2 size={16} className="animate-spin" aria-hidden /> Calculating…</span></Empty>}
      </div>
      {problem !== PII_WITHHELD_MESSAGE && <PivotSettingsPanel widget={widget} columns={env.columns} onChange={onWidget} onSaveAsView={onSaveAsView} editingView={editingView} canSaveView={env.canSaveView} saveBlockedReason={env.saveBlockedReason} />}
    </div>
  );
}
