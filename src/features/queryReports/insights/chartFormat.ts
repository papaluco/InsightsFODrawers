// Labels and colors for charts (Insights look). Pure TypeScript.

import { columnKind, schoolYearLabel, type ColumnInfo, type DateBucket, type WidgetDef } from '../engine/widget';

/** Insights palette: indigo first (the product color), then distinct, colour-blind-safer hues. */
export const SERIES_COLORS = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#14B8A6', '#F97316', '#64748B', '#EC4899'];
export const seriesColor = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** An x value as the chart shows it, given the date bucket (day "Dec 9", week "Dec 7", month "Dec 2026", school year "SY 2026–27"). */
export function xLabel(x: string | number | null, bucket: DateBucket | undefined, isDate: boolean): string {
  if (x === null || x === undefined || x === '') return '(blank)';
  if (!isDate) return String(x);
  if (bucket === 'schoolYear') return schoolYearLabel(x);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x));
  if (!m) return String(x);
  const month = MONTHS[Number(m[2]) - 1];
  return bucket === 'month' ? `${month} ${m[1]}` : `${month} ${Number(m[3])}`;
}

export const xIsDate = (w: WidgetDef, columns: ColumnInfo[]) => {
  const c = columns.find((x) => x.name === w.mapping.x?.field);
  return !!c && columnKind(c) === 'date';
};

/** A default title from the mapping: "Runs by Status", "Runs per day". */
export function suggestTitle(w: WidgetDef, columns: ColumnInfo[]): string {
  const y = w.mapping.y;
  const what = y ? (y.field && y.aggregate !== 'COUNT' ? `${y.label}` : y.label || 'Rows') : 'Chart';
  if (w.type === 'card') return what;
  const x = w.mapping.x;
  if (!x) return what;
  if (xIsDate(w, columns)) return `${what} per ${x.bucket === 'schoolYear' ? 'school year' : x.bucket ?? 'day'}`;
  return `${what} by ${x.field}`;
}
