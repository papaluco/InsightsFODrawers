// Saved views (brief decision 65; "Saved object definitions"). A report keeps a list of named views: Table, Print (with its
// settings) and, in Insights, Chart and Pivot (widgets). Pure TypeScript.
//
// SchoolCafé shows only Table and Print (decision 95). Insights shows the widget views too, each following its switch in the
// district's Queriosity settings (decision 97): Chart view for number card, bar, line, table and map; Pivot view for pivot.
// A switch that is off HIDES the views; nothing is deleted, so turning it back on brings them back.

import { DEFAULT_PRINT, type PrintOptions } from '../engine/printLayout';
import type { WidgetDef } from '../engine/widget';

export type ViewType = 'table' | 'print' | 'widget';

export interface ReportView {
  id: string;
  type: ViewType;
  name: string;
  /** Print views: the layout settings. */
  settings?: PrintOptions;
  /** Widget views: the chart or pivot. */
  widget?: WidgetDef;
}

export const TABLE_VIEW: ReportView = { id: 'v1', type: 'table', name: 'Table' };
export const PRINT_VIEW_ID = 'v_print';

/** Every report has a Table view, first. */
export function ensureViews(views: ReportView[] | null | undefined): ReportView[] {
  const list = (views ?? []).filter((v) => v && v.id && v.type);
  return list.some((v) => v.type === 'table') ? list : [TABLE_VIEW, ...list];
}

export const printSettings = (views: ReportView[]): PrintOptions => ({ ...DEFAULT_PRINT, ...(views.find((v) => v.type === 'print')?.settings ?? {}) });

const isDefaultPrint = (o: PrintOptions) => JSON.stringify(o) === JSON.stringify(DEFAULT_PRINT);

/** The Print view follows the Print tab's settings; it exists once the settings differ from the defaults (or already existed). */
export function withPrintSettings(views: ReportView[], options: PrintOptions): ReportView[] {
  const has = views.some((v) => v.type === 'print');
  if (!has && isDefaultPrint(options)) return views;
  if (has) return views.map((v) => (v.type === 'print' ? { ...v, settings: options } : v));
  return [...views, { id: PRINT_VIEW_ID, type: 'print', name: 'Print', settings: options }];
}

export const widgetViews = (views: ReportView[]) => views.filter((v) => v.type === 'widget' && v.widget);

export const isPivot = (v: ReportView) => v.type === 'widget' && v.widget?.type === 'pivot';

/** What a product and the district's switches show. SchoolCafé: Table and Print only. */
export function visibleViews(views: ReportView[], where: { product: 'schoolcafe' | 'insights'; chartView: boolean; pivotView: boolean }): ReportView[] {
  return views.filter((v) => {
    if (v.type !== 'widget') return true;
    if (where.product === 'schoolcafe') return false;
    return isPivot(v) ? where.pivotView : where.chartView;
  });
}

export function uniqueViewName(views: ReportView[], wanted: string): string {
  const base = wanted.trim() || 'View';
  const taken = new Set(views.map((v) => v.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base} (${n})`.toLowerCase())) return `${base} (${n})`;
}

export function addWidgetView(views: ReportView[], name: string, widget: WidgetDef): { views: ReportView[]; view: ReportView } {
  const view: ReportView = { id: `v_${widget.id.slice(2)}`, type: 'widget', name: uniqueViewName(views, name), widget };
  return { views: [...views, view], view };
}

/** Saving a changed widget under the same view keeps its id (and so its widget row). */
export const replaceWidgetView = (views: ReportView[], id: string, widget: WidgetDef): ReportView[] =>
  views.map((v) => (v.id === id ? { ...v, widget } : v));

export const removeView = (views: ReportView[], id: string): ReportView[] => views.filter((v) => v.id !== id || v.type === 'table');

export const renameView = (views: ReportView[], id: string, name: string): ReportView[] =>
  views.map((v) => (v.id === id && v.type !== 'table' ? { ...v, name: name.trim() || v.name } : v));

/** A stable text of the views, for "Unsaved changes". */
export const viewsSnapshot = (views: ReportView[]): string => JSON.stringify(views);

/** Saved views as "name, type" for View Configuration (Prompt 4 item 28). `withWidgets` is false in SchoolCafe (no Chart or Pivot there). */
export function describeViews(views: ReportView[], withWidgets: boolean): Array<{ id: string; name: string; kind: string }> {
  const list = views.length ? views : [TABLE_VIEW];
  const KIND: Record<string, string> = { card: 'Number card', bar: 'Bar chart', line: 'Line chart', table: 'Chart table', map: 'Map', pivot: 'Pivot' };
  return list
    .filter((v) => withWidgets || v.type !== 'widget')
    .map((v) => ({ id: v.id, name: v.name, kind: v.type === 'table' ? 'Table' : v.type === 'print' ? 'Print' : KIND[v.widget?.type ?? ''] ?? 'Chart' }));
}
