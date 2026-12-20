// A text alternative for a chart (Prompt 6, accessibility): a title plus a one-line summary, and the numbers for a table. Pure TypeScript.

import { formatNumber, type NumberFormatId, type WidgetDef } from '../engine/widget';
import type { GroupedData } from '../workspace/widgetData';
import { xLabel } from './chartFormat';

/** "Bar chart of Runs by Vendor: 9 categories; the most is Northstar SIS (240), the least is HR Ledger (21)." */
export function chartSummary(widget: WidgetDef, data: GroupedData, isDate: boolean): string {
  const kind = widget.type === 'line' ? 'Line chart' : 'Bar chart';
  const yName = widget.mapping.y?.label ?? 'Value';
  const fmt = (n: number) => formatNumber(n, widget.format.numberFormat as NumberFormatId);
  const label = (x: string | number | null) => xLabel(x, widget.mapping.x?.bucket, isDate);
  if (data.points.length === 0) return `${kind} of ${yName}: there are no rows to draw.`;
  // Total per x (all series together), so the summary names the biggest and smallest category.
  const totals = new Map<string, number>();
  for (const p of data.points) totals.set(label(p.x), (totals.get(label(p.x)) ?? 0) + p.y);
  const entries = [...totals.entries()];
  const max = entries.reduce((a, b) => (b[1] > a[1] ? b : a));
  const min = entries.reduce((a, b) => (b[1] < a[1] ? b : a));
  const by = widget.mapping.x?.field ? ` by ${widget.mapping.x.field}` : '';
  const series = data.series.length > 1 ? `, split into ${data.series.length} series` : '';
  if (entries.length === 1) return `${kind} of ${yName}${by}: one category, ${max[0]} (${fmt(max[1])})${series}.`;
  return `${kind} of ${yName}${by}: ${entries.length} categories${series}; the most is ${max[0]} (${fmt(max[1])}), the least is ${min[0]} (${fmt(min[1])}).`;
}

/** A category label shortened for the axis; the full name stays on hover and in the data table. */
export const shortLabel = (text: string, max = 16): string => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

/** Counts are whole numbers: no 0, 1, 2, 2, 3 ticks (Prompt 6 item 50). */
export function wholeNumbersOnly(widget: WidgetDef, values: number[]): boolean {
  const agg = widget.mapping.y?.aggregate;
  return agg === 'COUNT' || agg === 'COUNT_DISTINCT' || values.every((v) => Number.isInteger(v));
}
