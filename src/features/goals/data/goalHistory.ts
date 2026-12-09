/**
 * MOCK historical actuals for the guided setup's baseline step (NXT-78516, BRD §6). PROTOTYPE ONLY.
 *
 * A deterministic generator (seeded by KPI, measure and site) so any combination the user picks has a believable
 * monthly history for last school year and this year to date. Where the goals spec already states a baseline
 * (G1, G2, G4, …), the series is scaled so the same period gives exactly that value. In production this data comes
 * from the existing Benchmark historical-actual logic; only the step's design is Goals' own.
 */

import { addDays, diffDays, getDateParts, getWeekday, toIsoDate, type IsoDate } from '../../../utils/dateOnly';
import { DEMO_SITES } from '../../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import type { GoalMeasure, SchoolYear } from '../types';
import { DEMO_TODAY, GOALS_CLOSURES, getGoalsSchoolYear } from './goalsCalendar';

/** School years with history. SY 2024–25 is only here (no goals), so SY 2025–26 goals have a "last school year". */
const HISTORY_YEARS: Record<SchoolYear, { start: IsoDate; end: IsoDate; label: string }> = {
  2024: { start: '2024-08-19', end: '2025-05-30', label: 'SY 2024–25' },
};

export function getSchoolYearRange(schoolYear: SchoolYear): { start: IsoDate; end: IsoDate; label: string } | null {
  const sy = getGoalsSchoolYear(schoolYear);
  return sy ? { start: sy.start, end: sy.end, label: sy.label } : (HISTORY_YEARS[schoolYear] ?? null);
}

export interface HistoryMonth {
  /** "2025-08" */
  key: string;
  /** "Aug 2025" */
  label: string;
  start: IsoDate;
  end: IsoDate;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Calendar months of a school year, clipped to its dates. */
export function monthsOfSchoolYear(schoolYear: SchoolYear): HistoryMonth[] {
  const sy = getSchoolYearRange(schoolYear);
  if (!sy) return [];
  const out: HistoryMonth[] = [];
  let { year, month } = getDateParts(sy.start);
  for (;;) {
    const first = toIsoDate(year, month, 1);
    if (first > sy.end) break;
    const last = toIsoDate(year, month + 1, 0);
    out.push({ key: first.slice(0, 7), label: `${MONTHS[month - 1]} ${year}`, start: first < sy.start ? sy.start : first, end: last > sy.end ? sy.end : last });
    ({ year, month } = getDateParts(toIsoDate(year, month + 1, 1)));
  }
  return out;
}

/** A month has data once it has ended before today. */
export const isRecorded = (m: HistoryMonth, today: IsoDate = DEMO_TODAY) => m.end < today;

function operatingDays(start: IsoDate, end: IsoDate, schoolYear: SchoolYear): number {
  const closures = GOALS_CLOSURES[schoolYear] ?? [];
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const wd = getWeekday(d);
    if (wd !== 0 && wd !== 6 && !closures.some(c => d >= c.start && d <= c.end)) n += 1;
  }
  return n;
}

// ─── Deterministic generator ──────────────────────────────────────────────────

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function random(seed: string): () => number {
  let a = hash(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relative site size: the elementary weights match G3's eligible students; the rest are believable enrollments. */
export const SITE_WEIGHTS: Record<number, number> = {
  1: 420, 2: 380, 3: 210, 4: 450, 5: 640, 6: 300,
  7: 520, 8: 480, 9: 450, 10: 500, 11: 380,
  12: 900, 13: 780, 14: 820, 15: 700, 16: 760,
  17: 60, 18: 90,
};

/** Typical level per measure: a rate, or a per-site per-operating-day total, or a snapshot. */
function baseLevel(kpi: ComparisonKpiKey, measure: GoalMeasure): number {
  if (kpi === 'Waste') return measure.unit === 'percent' ? 8 : 60;
  const levels: Partial<Record<ComparisonKpiKey, number>> = {
    Breakfast: 28, Lunch: 56, Snack: 14, Supper: 8, 'Eco Dis': 62, PNA: 9, ENP: 6,
    Revenue: 195, 'A La Carte': 92, Reimbursement: 880, Meals: 640, MEQs: 395,
    MPLH: 16, 'Inventory Value': 27000, 'Inventory Turnover Rate': 13, 'Physical Inventory Discrepancy': 2.5,
  };
  return levels[kpi] ?? 50;
}

type Series = Map<string, number>; // month key → value

function siteSeriesRaw(kpi: ComparisonKpiKey, measure: GoalMeasure, siteId: number, schoolYear: SchoolYear): Series {
  const rnd = random(`${kpi}|${measure.unit}|${siteId}`);
  const siteOffset = (rnd() - 0.5) * 0.16; // each site sits a little above or below typical
  const base = baseLevel(kpi, measure);
  const weight = (SITE_WEIGHTS[siteId] ?? 400) / 500;
  const out: Series = new Map();
  for (const m of monthsOfSchoolYear(schoolYear)) {
    const mr = random(`${kpi}|${measure.unit}|${siteId}|${m.key}`);
    const noise = (mr() - 0.5) * 0.06;
    const season = Math.sin((Number(m.key.slice(5, 7)) / 12) * Math.PI * 2) * 0.02;
    const factor = 1 + siteOffset + noise + season;
    let value: number;
    if (measure.aggregation === 'total') value = base * weight * factor * operatingDays(m.start, m.end, schoolYear);
    else if (measure.aggregation === 'snapshot') value = base * factor;
    else value = base * factor;
    if (measure.unit === 'percent') value = Math.min(100, Math.max(0, value));
    out.set(m.key, value);
  }
  return out;
}

// ─── Anchors from the goals spec ──────────────────────────────────────────────

interface Anchor {
  kpi: ComparisonKpiKey;
  unit: GoalMeasure['unit'];
  /** One site: scales that site's series. Several: scales the combined series for exactly that set. */
  siteIds: number[];
  start: IsoDate;
  end: IsoDate;
  /** Recurring totals are anchored per interval (weekly). */
  perWeek?: boolean;
  value: number;
}

const ELEMENTARY = [1, 2, 3, 4, 5, 6];
const ALL = DEMO_SITES.siteList.map(s => s.siteId).sort((a, b) => a - b);

/** Baselines the spec states (SY 2025–26 unless noted), so the setup reproduces them. */
const ANCHORS: Anchor[] = [
  { kpi: 'Lunch', unit: 'percent', siteIds: ALL, start: '2025-08-18', end: '2026-05-29', value: 29.4 }, // G1
  // G2 per site (their weighted combination is G3's 60.4%)
  { kpi: 'Lunch', unit: 'percent', siteIds: [1], start: '2025-08-18', end: '2026-05-29', value: 61.8 },
  { kpi: 'Lunch', unit: 'percent', siteIds: [2], start: '2025-08-18', end: '2026-05-29', value: 60.9 },
  { kpi: 'Lunch', unit: 'percent', siteIds: [3], start: '2025-08-18', end: '2026-05-29', value: 57.2 },
  { kpi: 'Lunch', unit: 'percent', siteIds: [4], start: '2025-08-18', end: '2026-05-29', value: 63.1 },
  { kpi: 'Lunch', unit: 'percent', siteIds: [5], start: '2025-08-18', end: '2026-05-29', value: 58.4 },
  { kpi: 'Revenue', unit: 'dollars', siteIds: [12], start: '2025-08-18', end: '2025-12-19', perWeek: true, value: 940 }, // G4
  { kpi: 'A La Carte', unit: 'dollars', siteIds: [8], start: '2025-08-18', end: '2025-11-07', perWeek: true, value: 462 }, // G5
  { kpi: 'Waste', unit: 'percent', siteIds: [7, 8, 9, 10, 11], start: '2025-10-01', end: '2025-10-31', value: 8.6 }, // G6
  { kpi: 'MPLH', unit: 'mplh', siteIds: [14], start: '2025-08-18', end: '2026-05-29', value: 15.8 }, // G7
  { kpi: 'Breakfast', unit: 'percent', siteIds: ELEMENTARY, start: '2025-11-01', end: '2026-01-31', value: 28.2 }, // G8
  { kpi: 'Revenue', unit: 'dollars', siteIds: [9], start: '2026-01-05', end: '2026-05-29', value: 47320 }, // G9
  { kpi: 'Inventory Turnover Rate', unit: 'days', siteIds: [17], start: '2025-08-18', end: '2026-05-29', value: 15.2 }, // G11
  { kpi: 'Snack', unit: 'percent', siteIds: [18], start: '2025-08-18', end: '2026-05-29', value: 13.8 }, // G13
  { kpi: 'Meals', unit: 'count', siteIds: ALL, start: '2024-08-19', end: '2025-05-30', value: 1174880 }, // G14
  { kpi: 'MEQs', unit: 'count', siteIds: [6], start: '2025-11-03', end: '2026-01-30', perWeek: true, value: 1960 }, // G17
];

const sameIds = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
const yearsOf = (start: IsoDate, end: IsoDate): SchoolYear[] => {
  const ys = new Set<SchoolYear>();
  for (const y of [2024, 2025, 2026, 2027]) {
    const r = getSchoolYearRange(y);
    if (r && r.start <= end && r.end >= start) ys.add(y);
  }
  return [...ys];
};

// ─── Aggregation over a period ────────────────────────────────────────────────

function monthsInRange(start: IsoDate, end: IsoDate): Array<HistoryMonth & { year: SchoolYear }> {
  return yearsOf(start, end).flatMap(y => monthsOfSchoolYear(y).map(m => ({ ...m, year: y }))).filter(m => m.end >= start && m.start <= end);
}

/** Calendar weeks with operating days in a range (for per-week totals). */
export function countOperatingWeeks(start: IsoDate, end: IsoDate): number {
  let weeks = 0;
  for (let w = start; w <= end; w = addDays(w, 7)) {
    const we = addDays(w, 6) > end ? end : addDays(w, 6);
    const y = yearsOf(w, we)[0] ?? 2026;
    if (operatingDays(w, we, y) > 0) weeks += 1;
  }
  return weeks;
}

/** A series' value over a period: weighted mean for rates, prorated sum for totals, last month for snapshots. */
function valueOver(series: Series, measure: GoalMeasure, start: IsoDate, end: IsoDate, perWeek: boolean): number | null {
  const months = monthsInRange(start, end).filter(m => series.has(m.key));
  if (months.length === 0) return null;
  if (measure.aggregation === 'snapshot') return series.get(months[months.length - 1].key) ?? null;
  let sum = 0;
  let weights = 0;
  for (const m of months) {
    const from = m.start > start ? m.start : start;
    const to = m.end < end ? m.end : end;
    const share = (diffDays(from, to) + 1) / (diffDays(m.start, m.end) + 1);
    const v = series.get(m.key) as number;
    if (measure.aggregation === 'total') sum += v * share;
    else {
      sum += v * share;
      weights += share;
    }
  }
  if (measure.aggregation === 'total') return perWeek ? sum / Math.max(1, countOperatingWeeks(start, end)) : sum;
  return weights ? sum / weights : null;
}

function scaled(series: Series, factor: number): Series {
  return new Map([...series].map(([k, v]) => [k, v * factor]));
}

/** A site's monthly series over the given school years, scaled to its spec anchor when it has one. */
function siteSeries(kpi: ComparisonKpiKey, measure: GoalMeasure, siteId: number, years: SchoolYear[]): Series {
  let s: Series = new Map();
  for (const y of [...new Set([...years, 2024, 2025, 2026])]) for (const [k, v] of siteSeriesRaw(kpi, measure, siteId, y)) s.set(k, v);
  const anchor = ANCHORS.find(a => a.kpi === kpi && a.unit === measure.unit && sameIds(a.siteIds, [siteId]));
  if (anchor) {
    const raw = valueOver(s, measure, anchor.start, anchor.end, !!anchor.perWeek);
    if (raw) s = scaled(s, anchor.value / raw);
  }
  return s;
}

/** The selected sites' combined series: weighted mean for rates, sums for totals and snapshots; scaled to a set anchor. */
function combinedSeries(kpi: ComparisonKpiKey, measure: GoalMeasure, siteIds: number[]): Series {
  const ids = [...siteIds].sort((a, b) => a - b);
  const all = ids.map(id => ({ id, s: siteSeries(kpi, measure, id, [2024, 2025, 2026]) }));
  const keys = new Set(all.flatMap(x => [...x.s.keys()]));
  let out: Series = new Map();
  for (const k of keys) {
    if (measure.aggregation === 'rate') {
      let num = 0;
      let den = 0;
      for (const { id, s } of all) if (s.has(k)) {
        const w = SITE_WEIGHTS[id] ?? 400;
        num += (s.get(k) as number) * w;
        den += w;
      }
      if (den) out.set(k, num / den);
    } else out.set(k, all.reduce((sum, { s }) => sum + (s.get(k) ?? 0), 0));
  }
  const anchor = ids.length > 1 ? ANCHORS.find(a => a.kpi === kpi && a.unit === measure.unit && sameIds(a.siteIds, ids)) : undefined;
  if (anchor) {
    const raw = valueOver(out, measure, anchor.start, anchor.end, !!anchor.perWeek);
    if (raw) out = scaled(out, anchor.value / raw);
  }
  return out;
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface HistoryPoint {
  key: string;
  label: string;
  value: number | null;
  /** Which school year the month belongs to (last year vs this year). */
  schoolYear: SchoolYear;
}

/** Monthly history for the chart: last school year and this school year to date (recorded months only). */
export function getHistory(kpi: ComparisonKpiKey, measure: GoalMeasure, siteIds: number[], goalYear: SchoolYear, today: IsoDate = DEMO_TODAY): HistoryPoint[] {
  if (siteIds.length === 0) return [];
  const series = combinedSeries(kpi, measure, siteIds);
  return [goalYear - 1, goalYear].flatMap(y =>
    monthsOfSchoolYear(y).map(m => ({ key: m.key, label: m.label, value: isRecorded(m, today) ? (series.get(m.key) ?? null) : null, schoolYear: y })),
  );
}

/** The value over a period for the combined sites, or one site; null when nothing was recorded in it. */
export function getHistoricalValue(
  kpi: ComparisonKpiKey,
  measure: GoalMeasure,
  siteIds: number[],
  start: IsoDate,
  end: IsoDate,
  perWeek: boolean,
  today: IsoDate = DEMO_TODAY,
): number | null {
  if (siteIds.length === 0 || end >= today) return null;
  const series = siteIds.length === 1 ? siteSeries(kpi, measure, siteIds[0], yearsOf(start, end)) : combinedSeries(kpi, measure, siteIds);
  const v = valueOver(series, measure, start, end, perWeek);
  if (v === null) return null;
  // Round as the app displays: 1 dp for %, MPLH 2 dp, days 1 dp, whole $ and counts.
  const dp = measure.unit === 'percent' || measure.unit === 'days' ? 1 : measure.unit === 'mplh' ? 2 : 0;
  return Number(v.toFixed(dp));
}
