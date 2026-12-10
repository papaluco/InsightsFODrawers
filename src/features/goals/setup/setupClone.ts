/**
 * Clone (NXT-78518, BRD §12.1–12.3): what a copy carries over, and how batch rows are reviewed. Pure.
 *
 * Copied: KPI and measure, sites and scope, date configuration, measurement pattern, target, success requirement
 * and purpose. Not copied: results, Revised, history and cancellation. The baseline is suggested again for the copy.
 *
 * Dates (§12.3): smart presets ("First semester") resolve again in the copy's school year. Custom goal dates are
 * copied as they are within the same year; in another year they can't be, so they're cleared and the copy needs
 * review. Measurement windows and endpoint dates move with the school year (52 weeks a year, so weekdays and the
 * school calendar line up), and need review only if they no longer fall inside the copy's dates.
 */

import { addDays, type IsoDate } from '../../../utils/dateOnly';
import { getGoalsSchoolYear } from '../data/goalsCalendar';
import type { Goal, SchoolYear } from '../types';
import { formatGoalDateRange, formatGoalValue } from '../ui/goalFormat';
import { buildGoalStatement } from '../ui/goalStatement';
import { getDatePresets } from './setupCalendar';
import { getDraftMissingLabels } from './setupReview';
import { getMeasureFor } from './setupMeasures';
import { answersFromGoal, computeSetupBaseline, resolveDates, type SetupAnswers, type SetupStepId } from './setupState';

/** Weekday-aligned year shift: Aug 17, 2026 → Aug 16, 2027; Dec 18, 2026 → Dec 17, 2027. */
const YEAR_SHIFT_DAYS = 364;

export interface ClonedAnswers {
  answers: SetupAnswers;
  /** Banners for the setup's steps (custom dates to choose again; step 6 when the year changed). */
  review: Partial<Record<SetupStepId, string>>;
  /** Why a batch row needs review ("Custom dates need review"); empty when it can go as it is. */
  reasons: string[];
}

/** The copy's answers in a school year (the source's own year by default). */
export function cloneAnswers(source: Goal, schoolYear: SchoolYear = source.definition.schoolYear): ClonedAnswers {
  const a: SetupAnswers = { ...answersFromGoal(source), baselineSaved: null, baselinePeriod: 'lastYear', baselineCustomStart: null, baselineCustomEnd: null };
  const review: ClonedAnswers['review'] = {};
  const reasons: string[] = [];
  const years = schoolYear - source.definition.schoolYear;
  if (years === 0) return { answers: a, review, reasons };

  a.schoolYear = schoolYear;
  const label = getGoalsSchoolYear(schoolYear)?.label ?? `SY ${schoolYear}`;
  if (a.datePreset === 'custom') {
    a.customStart = null;
    a.customEnd = null;
    review.dates = `The original goal used custom dates. Choose dates in ${label}.`;
    reasons.push('Custom dates need review');
  } else if (a.datePreset && !getDatePresets(schoolYear).some(p => p.id === a.datePreset)) {
    // "Rest of this school year" and "Next month" only exist while their dates fall inside the year.
    a.datePreset = null;
    review.dates = `"${source.definition.dates?.smartDateLabel}" doesn't apply in ${label}. Choose dates.`;
    reasons.push('Dates need review');
  }

  const shift = (d: IsoDate | null) => (d ? addDays(d, YEAR_SHIFT_DAYS * years) : null);
  const dates = resolveDates(a);
  if (a.finalWindow === 'custom') {
    a.windowStart = shift(a.windowStart);
    a.windowEnd = shift(a.windowEnd);
    if (dates && a.windowStart && a.windowEnd && (a.windowStart < dates.start || a.windowEnd > dates.end)) {
      a.windowStart = null;
      a.windowEnd = null;
      review.pattern = 'The measurement window falls outside the new dates. Choose a new window.';
      reasons.push('Measurement window needs review');
    }
  } else if (a.finalWindow === 'endpoint') {
    a.endpointDate = shift(a.endpointDate);
    if (dates && a.endpointDate && (a.endpointDate < dates.start || a.endpointDate > dates.end)) {
      a.endpointDate = null;
      review.pattern = 'The measurement date falls outside the new dates. Choose a new date.';
      reasons.push('Measurement date needs review');
    }
  }
  review.target = `This copy is in ${label}, so the baseline was suggested again. Review the baseline and target.`;
  return { answers: a, review, reasons };
}

// ─── Batch rows (§12.2) ───────────────────────────────────────────────────────

export interface CloneRow {
  source: Goal;
  answers: SetupAnswers;
  review: Partial<Record<SetupStepId, string>>;
  reasons: string[];
  included: boolean;
}

export function buildCloneRows(goals: readonly Goal[], schoolYear: SchoolYear): CloneRow[] {
  return goals.map(source => ({ source, ...cloneAnswers(source, schoolYear), included: true }));
}

export type CloneRowStatus =
  | { kind: 'ready' }
  | { kind: 'review'; reasons: string[] }
  /** Saved as a draft whatever button is used. */
  | { kind: 'incomplete'; missing: string[] };

/** Needs review first (what the copy couldn't carry over), then Incomplete (what the source never had), else Ready. */
export function getCloneRowStatus(row: Pick<CloneRow, 'answers' | 'reasons'>): CloneRowStatus {
  if (row.reasons.length) return { kind: 'review', reasons: row.reasons };
  const missing = getDraftMissingLabels(row.answers);
  return missing.length ? { kind: 'incomplete', missing } : { kind: 'ready' };
}

export interface CloneSummary {
  ready: number;
  review: number;
  incomplete: number;
}

export function summarizeCloneRows(rows: readonly CloneRow[]): CloneSummary {
  const s: CloneSummary = { ready: 0, review: 0, incomplete: 0 };
  for (const r of rows) if (r.included) s[getCloneRowStatus(r).kind] += 1;
  return s;
}

/** "12 ready · 2 need review · 1 incomplete" (zero counts left out). */
export function formatCloneSummary(s: CloneSummary): string {
  const parts = [s.ready && `${s.ready} ready`, s.review && `${s.review} ${s.review === 1 ? 'needs' : 'need'} review`, s.incomplete && `${s.incomplete} incomplete`].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'No goals selected';
}

/** "Activate 12 ready goals. 3 will be saved as drafts to finish later." */
export function getActivateAllMessage(s: CloneSummary): string {
  const drafts = s.review + s.incomplete;
  const first = `Activate ${s.ready} ready ${s.ready === 1 ? 'goal' : 'goals'}.`;
  return drafts ? `${first} ${drafts} will be saved as ${drafts === 1 ? 'a draft' : 'drafts'} to finish later.` : first;
}

/**
 * The Dates cell (Phase 10 review): the copy's dates first, then the preset and the source's dates in small text.
 * { dates: "Aug 16 – Dec 17, 2027", detail: "First semester · was Aug 17 – Dec 18, 2026" }. Unchanged dates (same
 * year) show only the preset; cleared custom dates read "Choose new dates".
 */
export function getCloneDatesCell(row: Pick<CloneRow, 'source' | 'answers'>): { dates: string; detail: string | null } {
  const from = row.source.definition.dates;
  const to = resolveDates(row.answers);
  const toText = to ? formatGoalDateRange(to.start, to.end) : from ? 'Choose new dates' : 'Not set';
  if (!from) return { dates: toText, detail: to?.smartDateLabel ?? null };
  const fromText = formatGoalDateRange(from.start, from.end);
  return { dates: toText, detail: fromText === toText ? from.smartDateLabel : `${from.smartDateLabel} · was ${fromText}` };
}

/** The suggested baseline for a row: "29.4% · SY 2025–26", "57.2%–63.1% by site · SY 2026–27 to date", or "Unavailable". */
export function getCloneBaselineText(row: Pick<CloneRow, 'answers'>): { value: string; period: string | null } {
  const measure = getMeasureFor(row.answers.kpi, row.answers.wasteUnit);
  const r = computeSetupBaseline(row.answers);
  if (!measure || !r || r.status !== 'available') return { value: 'Unavailable', period: null };
  const fmt = (v: number) => formatGoalValue(v, measure.unit);
  if (r.siteValues.length) {
    const vals = r.siteValues.map(v => v.value).filter((v): v is number => v !== null);
    if (!vals.length) return { value: 'Unavailable', period: null };
    return { value: `${fmt(Math.min(...vals))}–${fmt(Math.max(...vals))} by site`, period: r.periodLabel };
  }
  return { value: r.value === null ? 'Unavailable' : `${fmt(r.value)}${r.perInterval}`, period: r.periodLabel };
}

/** The source statement, for the banner and the "Cloned from" history entry. */
export const getSourceStatement = (source: Goal) => buildGoalStatement(source.definition);
