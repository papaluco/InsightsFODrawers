/**
 * Trend chart model (NXT-78517 §10.4). Shapes precomputed intervals and trend points into rows for a
 * Recharts ComposedChart. It decides layout only (bars or line, shaded window, gaps, band); it never
 * calculates results. The trend label, direction and sentence come from the data.
 */

import type { Goal, IntervalResult, IntervalResultStatus, MeasureUnit, TrendLabel } from '../types';
import { formatIntervalTarget, formatTargetCondition } from './goalCardView';
import { formatGoalDateRange, formatGoalTarget, formatGoalValue } from './goalFormat';
import { INTERVAL_RESULT_LABELS } from './goalDetailsView';

export type TrendRowStatus = IntervalResultStatus | 'context' | 'window' | 'snapshot' | 'measurementDate';

export interface TrendChartRow {
  key: string;
  /** X-axis category. */
  label: string;
  /** Plotted value; null leaves a gap (never 0). */
  actual: number | null;
  /** Recurring goals: the interval's target, drawn as a step line (prorated weeks dip). */
  target: number | null;
  status: TrendRowStatus;
  /** Awaiting-data intervals: a hollow marker at the bottom of the axis. */
  awaitingY: number | null;
  isPartial: boolean;
  tooltip: { title: string; lines: string[] };
}

export interface TrendChartModel {
  mode: 'bars' | 'line';
  unit: MeasureUnit;
  rows: TrendChartRow[];
  yDomain: [number, number];
  /** Labeled y ticks on a rounded step (Phase 7 review), so the target lands on or cleanly between them. */
  yTicks: number[];
  /** Shaded x ranges: the measurement window, or gaps with no operating days. */
  shaded: Array<{ x1: string; x2: string; label: string; kind: 'window' | 'gap' }>;
  /** Range targets: the band, shaded across the chart. */
  band: { y1: number; y2: number; label: string } | null;
  /** Final-result goals: the constant target or limit as a horizontal line. */
  referenceLine: { y: number; label: string } | null;
  /** Endpoint goals: the measurement date. */
  markerX: { x: string; label: string } | null;
  /** Recurring goals with value targets. */
  showTargetStep: boolean;
}

const COMPLETED: readonly IntervalResultStatus[] = ['met', 'notMet'];

/** Allowed tick steps per unit: 0.5/1 pt for %, $250/$500 for dollars, whole numbers for days and counts. */
const TICK_STEPS: Record<MeasureUnit, number[]> = {
  percent: [0.5, 1, 2, 5, 10, 20],
  dollars: [50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000],
  count: [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000],
  mplh: [0.25, 0.5, 1, 2],
  days: [1, 2, 5, 10],
};
const MAX_TICK_INTERVALS = 6;

/**
 * A padded y domain on a rounded step that includes every value passed (actuals, the target, the band).
 * Bars start at 0. The smallest allowed step that keeps the axis to 6 intervals or fewer wins.
 */
export function getNiceAxis(values: number[], unit: MeasureUnit, bars: boolean): { domain: [number, number]; ticks: number[] } {
  if (values.length === 0) return { domain: [0, 1], ticks: [0, 1] };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.02 || 1;
  const from = bars ? 0 : lo - pad;
  const to = hi + pad;
  const steps = TICK_STEPS[unit];
  const step = steps.find(st => Math.ceil(to / st) - Math.floor(from / st) <= MAX_TICK_INTERVALS) ?? steps[steps.length - 1];
  const min = bars ? 0 : Math.floor(from / step) * step;
  const max = Math.ceil(to / step) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 1000; t += step) ticks.push(Number(t.toFixed(4)));
  return { domain: [ticks[0], ticks[ticks.length - 1]], ticks };
}

function intervalRows(goal: Goal, intervals: readonly IntervalResult[]): TrendChartRow[] {
  const unit = goal.definition.measure.unit;
  const kind = goal.definition.target?.kind;
  return intervals.map(i => {
    const target = i.target.kind === 'value' && i.result !== 'excluded' ? i.target.value : null;
    const targetText = `${i.target.kind === 'range' ? '' : kind === 'atMost' ? '≤ ' : '≥ '}${formatIntervalTarget(i.target, unit)}`;
    const lines = [formatGoalDateRange(i.start, i.end)];
    if (i.result !== 'excluded') {
      lines.push(i.actual !== null ? `Actual ${formatGoalValue(i.actual, unit)}` : i.result === 'awaitingData' ? 'Awaiting data' : 'No result yet');
      const prorated = i.isProrated && i.operatingDays !== null && i.fullOperatingDays !== null ? ` · Prorated · ${i.operatingDays} of ${i.fullOperatingDays} days` : '';
      lines.push(`Target ${targetText}${prorated}`);
    }
    lines.push(INTERVAL_RESULT_LABELS[i.result]);
    return {
      key: i.start,
      label: i.label.replace('Week of ', ''),
      actual: COMPLETED.includes(i.result) ? i.actual : null,
      target,
      status: i.result,
      awaitingY: null,
      isPartial: i.isPartial,
      tooltip: { title: i.label, lines },
    };
  });
}

/** Consecutive excluded intervals become one labeled gap, e.g. "Winter break". */
function gapAreas(intervals: readonly IntervalResult[]): TrendChartModel['shaded'] {
  const gaps: TrendChartModel['shaded'] = [];
  intervals.forEach((i, idx) => {
    if (i.result !== 'excluded') return;
    const label = i.label.replace('Week of ', '');
    const name = i.note?.split(':')[0] ?? 'No operating days';
    const prev = intervals[idx - 1];
    if (prev?.result === 'excluded' && gaps.length) gaps[gaps.length - 1].x2 = label;
    else gaps.push({ x1: label, x2: label, label: name, kind: 'gap' });
  });
  return gaps;
}

/** The chart for the goal (and, for individual goals, the selected site); null when there is nothing to chart. */
export function getTrendChartModel(goal: Goal, siteId: number | null = null): TrendChartModel | null {
  if (goal.state === 'draft') return null;
  const { measure, target, pattern } = goal.definition;
  const unit = measure.unit;
  const bars = measure.aggregation === 'total';

  if (pattern?.kind === 'recurring') {
    const series = goal.results.siteSeries;
    const intervals = series ? ((series.find(s => s.siteId === siteId) ?? series[0])?.intervals ?? []) : (goal.results.intervals ?? []);
    if (intervals.length === 0) return null;
    const rows = intervalRows(goal, intervals);
    const band = target?.kind === 'range' && target.min !== null && target.max !== null ? { y1: target.min, y2: target.max, label: formatTargetCondition(target, unit) } : null;
    const values = rows.flatMap(r => [r.actual, r.target]).filter((v): v is number => v !== null);
    if (band) values.push(band.y1, band.y2);
    const axis = getNiceAxis(values, unit, bars);
    for (const r of rows) if (r.status === 'awaitingData') r.awaitingY = axis.domain[0];
    return { mode: bars ? 'bars' : 'line', unit, rows, yDomain: axis.domain, yTicks: axis.ticks, shaded: gapAreas(intervals), band, referenceLine: null, markerX: null, showTargetStep: !band };
  }

  const trend = goal.results.trend;
  if (!trend || trend.points.length === 0) return null;
  const targetValue = target && target.kind !== 'range' ? target.value : null;
  const rows: TrendChartRow[] = trend.points.map(p => ({
    key: p.label,
    label: p.label,
    actual: p.actual,
    target: null,
    status: p.isMeasurementDate ? 'measurementDate' : p.inWindow ? 'window' : pattern?.kind === 'final' && pattern.timing.kind === 'endpoint' ? 'snapshot' : 'context',
    awaitingY: null,
    isPartial: p.isPartial,
    tooltip: {
      title: p.label,
      lines: [
        p.actual !== null ? `${formatGoalValue(p.actual, unit)}${p.isPartial ? ' (Partial)' : ''}` : p.isMeasurementDate ? 'Measurement date' : 'Not measured yet',
        ...(!p.inWindow && trend.isContextOnly ? ['Context only, not part of the result'] : []),
      ],
    },
  }));
  const windowRows = rows.filter(r => r.status === 'window');
  // Shade the window only when it covers part of the chart; a window spanning every point (G8) needs no shading.
  const shaded: TrendChartModel['shaded'] =
    windowRows.length && windowRows.length < rows.length ? [{ x1: windowRows[0].label, x2: windowRows[windowRows.length - 1].label, label: 'Measurement window', kind: 'window' }] : [];
  const values = rows.map(r => r.actual).filter((v): v is number => v !== null);
  if (targetValue !== null && !bars) values.push(targetValue);
  const measured = rows.find(r => r.status === 'measurementDate');
  const isLimit = target?.kind === 'atMost';
  return {
    mode: bars ? 'bars' : 'line',
    unit,
    rows,
    ...(() => {
      const axis = getNiceAxis(values, unit, bars);
      return { yDomain: axis.domain, yTicks: axis.ticks };
    })(),
    shaded,
    band: null,
    referenceLine:
      targetValue !== null && !bars ? { y: targetValue, label: `${isLimit ? 'Limit' : 'Target'} ${target?.kind === 'atMost' ? '≤' : '≥'} ${formatGoalTarget(targetValue, unit)}` } : null,
    markerX: measured ? { x: measured.label, label: `Measured on ${measured.label}` } : null,
    showTargetStep: false,
  };
}

export const TREND_LABEL_TEXT: Record<TrendLabel, string> = {
  improving: 'Improving',
  stable: 'Stable',
  worsening: 'Worsening',
  notEnoughData: 'Not enough data to assess a trend',
};

export interface TrendHeader {
  label: TrendLabel;
  text: string;
  direction: 'up' | 'down' | 'flat' | null;
  /** For TrendIndicator: improving is favorable whichever way the values moved (lower is better for At most). */
  status: 'favorable' | 'unfavorable' | 'neutral';
  sentence: string;
}

/** Trend label chip and sentence for the goal (or the selected site of an individual goal). */
export function getTrendHeader(goal: Goal, siteId: number | null = null): TrendHeader | null {
  if (goal.state === 'draft') return null;
  const series = goal.results.siteSeries;
  const trend = series ? (series.find(s => s.siteId === siteId) ?? series[0])?.trend : goal.results.trend;
  if (!trend) return null;
  return {
    label: trend.label,
    text: TREND_LABEL_TEXT[trend.label],
    direction: trend.direction,
    status: trend.label === 'improving' ? 'favorable' : trend.label === 'worsening' ? 'unfavorable' : 'neutral',
    sentence: trend.sentence,
  };
}
