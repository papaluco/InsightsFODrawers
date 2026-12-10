/**
 * Goal details drawer view logic (NXT-78517, BRD §4.4, §10.1–10.3). Pure functions that choose and
 * word what the drawer shows from precomputed goal data. No outcome is calculated here.
 */

import { getKpiDefinition } from '../../../constants/kpiDefinitions';
import { getSiteById } from '../../../data/siteRegistry';
import type { IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY } from '../data/goalsCalendar';
import type {
  CombinedSiteRow,
  Goal,
  IndividualSiteRow,
  IntervalResult,
  IntervalResultStatus,
  MeasureUnit,
  RecurringSummary,
  SiteAchievement,
  TargetCondition,
} from '../types';
import {
  getBaselineValueText,
  getCardOutcome,
  getCardVariant,
  getGapText,
  getIntervalsLeft,
  getRangeGapText,
  formatTargetCondition,
  formatIntervalTarget,
  isBeforeMeasurement,
  perIntervalSuffix,
} from './goalCardView';
import { cadenceNoun, formatGoalAmount, formatGoalDate, formatGoalDateRange, formatGoalMonthDay, formatGoalValue } from './goalFormat';
import { getGoalTimingLabel } from './goalTiming';
import { describeTargetSentence, formatTargetSummary, getSiteTargets } from './goalTargets';

const plural = (noun: string, count: number) => (count === 1 ? noun : `${noun}s`);
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// ─── Summary tiles (§10.1) ────────────────────────────────────────────────────

export type TileTone = 'favorable' | 'unfavorable' | 'neutral';

export interface SummaryTile {
  label: string;
  value: string;
  /** Small text under the value. */
  detail?: string;
  /** "Partial" pill next to the value while a window is open. */
  partial?: boolean;
  /** Colors the detail (and its icon) for outcomes and gaps; never color alone. */
  tone?: TileTone;
}

function outcomeTile(goal: Goal): SummaryTile | null {
  if (goal.state === 'cancelled') {
    return { label: 'Outcome', value: 'Cancelled', detail: goal.cancellation ? formatGoalDate(goal.cancellation.cancelledOn) : undefined, tone: 'neutral' };
  }
  const outcome = getCardOutcome(goal.state);
  if (!outcome) return null;
  const tone: TileTone = outcome.kind === 'achieved' ? 'favorable' : outcome.kind === 'notAchieved' ? 'unfavorable' : 'neutral';
  return { label: 'Outcome', value: outcome.label, detail: goal.definition.dates ? `Ended ${formatGoalDate(goal.definition.dates.end)}` : undefined, tone };
}

/** The last tile: the outcome once ended, otherwise the timing label. */
function timingOrOutcomeTile(goal: Goal, today: IsoDate): SummaryTile {
  // "170 days left" (not "remaining") so the tile stays on one line (Phase 7 review).
  return outcomeTile(goal) ?? { label: 'Timing', value: (getGoalTimingLabel(goal, today) ?? '—').replace(/ remaining$/, ' left') };
}

function targetTile(goal: Goal, label = 'Target'): SummaryTile {
  const t = goal.definition.target;
  // "≥ 60%", or "≥ 58–62% by site" for per-site targets (Phase 10 review).
  return { label, value: t ? formatTargetSummary(goal.definition, perIntervalSuffix(goal)) : 'Not set' };
}

function baselineTile(goal: Goal): SummaryTile {
  const b = goal.definition.baseline;
  if (b?.status === 'available') {
    const text = getBaselineValueText(goal);
    const value = text.replace(/ \([^)]*\)$/, '');
    return { label: 'Baseline', value, detail: b.periodLabel };
  }
  return { label: 'Baseline', value: b ? 'Unavailable' : 'Not set', detail: b?.status === 'unavailable' ? b.reason : undefined };
}

/** "80% · 8 of 10 months" or "Every week · 11 weeks" (Phase 6 review). */
function requirementTile(goal: Goal, r: RecurringSummary): SummaryTile {
  const noun = r.intervalNoun;
  const pattern = goal.definition.pattern;
  const value =
    pattern?.kind === 'recurring' && pattern.successRequirement.kind === 'percentOfIntervals'
      ? `${pattern.successRequirement.percent}% · ${r.requiredCount} of ${r.eligibleCount} ${plural(noun, r.eligibleCount)}`
      : `Every ${noun} · ${r.eligibleCount} ${plural(noun, r.eligibleCount)}`;
  return { label: 'Requirement', value };
}

/** What the Summary section's tile row shows, chosen by card variant (§10.1). */
export function getSummaryTiles(goal: Goal, today: IsoDate = DEMO_TODAY): SummaryTile[] {
  const unit = goal.definition.measure.unit;
  const p = goal.results.progress;
  const variant = getCardVariant(goal, today);

  if (p.variant === 'evaluating') {
    return [
      { label: 'Results', value: 'Evaluating…', detail: p.ended ? 'Ended before activation' : `Since ${formatGoalMonthDay(p.since)}` },
      targetTile(goal),
      baselineTile(goal),
      timingOrOutcomeTile(goal, today),
    ];
  }

  if (p.variant === 'noResults') {
    return [
      { label: 'Results', value: 'No results yet', detail: p.expectedAfter ? `First expected after ${formatGoalMonthDay(p.expectedAfter)}` : undefined },
      targetTile(goal),
      baselineTile(goal),
      timingOrOutcomeTile(goal, today),
    ];
  }

  if (variant === 'draft' && p.variant === 'draft') {
    const dates = goal.definition.dates;
    const n = p.missing.length;
    return [
      { label: 'Status', value: 'Draft' },
      // "Ready to activate" with a check, or "2 items missing" listing them (Phase 7 review).
      n === 0
        ? { label: 'Setup', value: 'Ready to activate', tone: 'favorable' }
        : { label: 'Setup', value: `${n} ${n === 1 ? 'item' : 'items'} missing`, detail: p.missing.join(', '), tone: 'neutral' },
      { label: 'Planned dates', value: dates ? formatGoalDateRange(dates.start, dates.end) : 'Not set' },
    ];
  }

  if (p.variant === 'recurring') {
    const r = p.recurring;
    const noun = r.intervalNoun;
    const met: SummaryTile = {
      label: `${capitalize(plural(noun, 2))} met`,
      value: r.evaluatedCount ? `${r.metCount} of ${r.evaluatedCount} (${r.achievedPercent}%)` : 'None evaluated yet',
      detail: r.awaitingDataCount > 0 ? `${r.awaitingDataCount} awaiting data` : undefined,
      tone: r.awaitingDataCount > 0 ? 'neutral' : undefined,
    };
    const requirement = requirementTile(goal, r);
    const outcome = outcomeTile(goal);
    if (outcome) return [met, requirement, outcome];
    const left = getIntervalsLeft(r);
    const everyInterval = goal.definition.pattern?.kind === 'recurring' && goal.definition.pattern.successRequirement.kind === 'everyInterval';
    return [
      met,
      everyInterval
        ? { label: 'More needed', value: `All ${left} remaining` }
        : { label: 'More needed', value: String(r.stillNeededCount ?? 0), detail: `${left} ${plural(noun, left)} left` },
      requirement,
      timingOrOutcomeTile(goal, today),
    ];
  }

  if (p.variant === 'range') {
    const t = goal.definition.target;
    const gap = t?.kind === 'range' && t.min !== null && t.max !== null && p.latestActual !== null ? getRangeGapText(p.latestActual, t.min, t.max, unit) : null;
    return [
      {
        label: 'Latest',
        value: p.latestActual === null ? '—' : formatGoalValue(p.latestActual, unit),
        detail: [p.latestPeriodLabel, gap?.text].filter(Boolean).join(' · ') || undefined,
        tone: gap ? (gap.favorable ? 'favorable' : 'unfavorable') : undefined,
      },
      targetTile(goal, 'Band'),
      { label: `${capitalize(plural(p.recurring.intervalNoun, 2))} met`, value: `${p.recurring.metCount} of ${p.recurring.evaluatedCount} (${p.recurring.achievedPercent}%)` },
      timingOrOutcomeTile(goal, today),
    ];
  }

  if (p.variant === 'recurringIndividual') {
    const requirement: SummaryTile = { label: 'Requirement', value: `${p.requiredCountPerSite} of ${p.eligibleCountPerSite} ${plural(p.intervalNoun, 2)}`, detail: 'per site' };
    const outcome = outcomeTile(goal);
    if (outcome) return [{ label: 'Sites met', value: `${p.sitesMeetingCount} of ${p.siteCount}` }, requirement, outcome];
    return [
      { label: 'Sites meeting', value: `${p.sitesMeetingCount} of ${p.siteCount}` },
      { label: 'Can no longer meet', value: String(p.sitesCannotMeetCount), tone: p.sitesCannotMeetCount > 0 ? 'unfavorable' : undefined },
      requirement,
      timingOrOutcomeTile(goal, today),
    ];
  }

  if (p.variant === 'finalEndpoint') {
    const pattern = goal.definition.pattern;
    const date = pattern?.kind === 'final' && pattern.timing.kind === 'endpoint' ? pattern.timing.date : null;
    const gap = getGapText(p.differenceFromTarget, goal.definition.target, unit);
    return [
      { label: 'Latest snapshot', value: p.latestSnapshot ? formatGoalValue(p.latestSnapshot.value, unit) : '—', detail: p.latestSnapshot ? formatGoalMonthDay(p.latestSnapshot.date) : undefined },
      targetTile(goal, goal.definition.target?.kind === 'atMost' ? 'Limit' : 'Target'),
      { label: 'Gap', value: gap?.text ?? '—', tone: gap ? (gap.favorable ? 'favorable' : 'unfavorable') : undefined },
      outcomeTile(goal) ?? { label: 'Measured on', value: date ? formatGoalDate(date) : '—', detail: getGoalTimingLabel(goal, today) ?? undefined },
    ];
  }

  // Final result, rate or total.
  if (isBeforeMeasurement(goal, today)) {
    const pattern = goal.definition.pattern;
    const start = pattern?.kind === 'final' && pattern.timing.kind === 'window' ? pattern.timing.start : null;
    return [{ label: 'Measurement starts', value: start ? formatGoalDate(start) : '—' }, targetTile(goal), baselineTile(goal), timingOrOutcomeTile(goal, today)];
  }
  const ended = getCardOutcome(goal.state) !== null || goal.state === 'cancelled';
  if (p.variant === 'finalRate') {
    const gap = getGapText(p.differenceFromTarget, goal.definition.target, unit);
    return [
      {
        label: ended ? 'Result' : 'Current',
        value: p.actual === null ? '—' : formatGoalValue(p.actual, unit),
        partial: p.isPartial,
        detail: p.isPartial && p.throughDate ? `through ${formatGoalMonthDay(p.throughDate)}` : undefined,
      },
      // The gap sits under the target it is measured against (Phase 6 review).
      { ...targetTile(goal), detail: gap?.text, tone: gap ? (gap.favorable ? 'favorable' : 'unfavorable') : undefined },
      baselineTile(goal),
      timingOrOutcomeTile(goal, today),
    ];
  }
  if (p.variant === 'finalTotal') {
    return [
      {
        label: ended ? 'Result' : 'Running total',
        value: p.runningTotal === null ? '—' : formatGoalValue(p.runningTotal, unit),
        partial: p.isPartial,
        detail: p.remainingToTarget === 0 ? 'Target reached' : p.remainingToTarget !== null ? `Remaining ${formatGoalValue(p.remainingToTarget, unit)}` : undefined,
        tone: p.remainingToTarget === 0 ? 'favorable' : undefined,
      },
      targetTile(goal),
      baselineTile(goal),
      timingOrOutcomeTile(goal, today),
    ];
  }
  return [targetTile(goal), baselineTile(goal), timingOrOutcomeTile(goal, today)];
}

/** Final-result goals show their measurement window under the tiles, since they have no interval table. */
export function getMeasurementWindowText(goal: Goal): string | null {
  const pattern = goal.definition.pattern;
  if (pattern?.kind !== 'final') return null;
  // Endpoint goals already show "Measured on" in their tiles.
  return pattern.timing.kind === 'window' ? `Measurement window: ${formatGoalDateRange(pattern.timing.start, pattern.timing.end)}` : null;
}

/** "Data as of Dec 9, 2026, 5:30 AM", or null for Drafts (no results). */
export function getDataAsOfText(goal: Goal): string | null {
  const at = goal.results.dataRefreshedAt;
  if (!at) return null;
  const [date, time] = at.split('T');
  const [h, m] = time.split(':').map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `Data as of ${formatGoalDate(date)}, ${hour12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** InfoTip next to "Data as of": what Awaiting Data and Unable to Evaluate mean, when the goal has either. */
export function getDataStatusNote(goal: Goal): string | null {
  const intervals = [...(goal.results.intervals ?? []), ...(goal.results.siteSeries ?? []).flatMap(s => s.intervals)];
  const awaiting = intervals.some(i => i.result === 'awaitingData');
  const unable = goal.state === 'unableToEvaluate';
  if (!awaiting && !unable) return null;
  const parts: string[] = [];
  if (awaiting) parts.push('Awaiting Data: the interval has ended but its data hasn’t been received yet. It isn’t counted as met or not met until the data arrives.');
  if (unable) parts.push('Unable to Evaluate: the goal has ended, but intervals still missing data could change the outcome, so no outcome is given.');
  return parts.join(' ');
}

// ─── Definition (§10.1) ───────────────────────────────────────────────────────

export interface DefinitionAnswer {
  question: string;
  answer: string;
  /** Not answered yet (Drafts): shown as "Not set". */
  missing: boolean;
  /** Long lists (more than 3 sites) behind an inline "Show sites" toggle. */
  expandable?: string[];
}

function describeHowMeasured(goal: Goal): string | null {
  const { pattern, measure } = goal.definition;
  if (!pattern) return null;
  if (pattern.kind === 'recurring') return `Recurring interval, checked every ${cadenceNoun(pattern.cadence)}`;
  if (pattern.timing.kind === 'endpoint') return `Final result, measured on ${formatGoalDate(pattern.timing.date)}`;
  const range = formatGoalDateRange(pattern.timing.start, pattern.timing.end);
  return measure.aggregation === 'total' ? `Final result, cumulative total over ${range}` : `Final result over ${range}`;
}

function describeTarget(target: TargetCondition | null, unit: MeasureUnit, perInterval: string): string | null {
  if (!target) return null;
  if (target.kind === 'range') return target.min === null || target.max === null ? null : `Within ${formatTargetCondition(target, unit)}`;
  if (target.value === null) return null;
  return `${target.kind === 'atLeast' ? 'At least' : 'At most'} ${formatTargetCondition(target, unit).slice(2)}${perInterval}`;
}

function describeBaseline(goal: Goal): string | null {
  const b = goal.definition.baseline;
  const unit = goal.definition.measure.unit;
  if (!b) return null;
  if (b.status === 'unavailable') return `Unavailable: ${b.reason}`;
  const siteValues = b.values.filter(v => v.siteId !== null).map(v => v.value).filter((v): v is number => v !== null);
  if (siteValues.length > 0) {
    // Individual goals: the per-site values are in the Sites breakdown (Phase 6 review).
    const range = `${formatGoalValue(Math.min(...siteValues), unit)}–${formatGoalValue(Math.max(...siteValues), unit)}`;
    return `By site (${range}, ${b.periodLabel}), see Sites breakdown`;
  }
  return getBaselineValueText(goal);
}

/** The saved setup questions and answers, in plain language (§10.1). */
export function getDefinitionAnswers(goal: Goal): DefinitionAnswer[] {
  const d = goal.definition;
  const answers: Array<[string, string | null]> = [];
  const kpi = getKpiDefinition(d.kpi);
  answers.push(['What are you measuring?', describeMeasure(kpi.name, d.measure.label)]);
  const count = d.sites.siteIds.length;
  const names = d.sites.siteIds.map(id => getSiteById(id)?.siteName ?? String(id));
  let siteList: string[] | undefined;
  if (count <= 3) answers.push(['Which sites?', count === 1 ? names[0] : names.join(', ')]);
  else {
    answers.push(['Which sites?', `${d.sites.label} (${count})`]);
    siteList = names;
  }
  if (count > 1) {
    answers.push([
      'How should the sites be measured?',
      d.scope === 'individual' ? 'Individual: each site must meet the target' : d.scope === 'combined' ? 'Combined: the selected sites must meet it together' : null,
    ]);
  }
  answers.push(['When does the goal run?', d.dates ? `${formatGoalDateRange(d.dates.start, d.dates.end)} (${d.dates.smartDateLabel})` : null]);
  answers.push(['How is success measured?', describeHowMeasured(goal)]);
  // Per-site targets read "At least 58–62%, by site"; each site's own target is in the Sites breakdown (Phase 10 review).
  answers.push(["What's the target?", getSiteTargets(d) ? describeTargetSentence(d, perIntervalSuffix(goal)) : describeTarget(d.target, d.measure.unit, perIntervalSuffix(goal))]);
  if (d.pattern?.kind === 'recurring') {
    const noun = cadenceNoun(d.pattern.cadence);
    const req = d.pattern.successRequirement;
    answers.push(['How often must it be met?', req.kind === 'everyInterval' ? `Every ${noun}` : `At least ${req.percent}% of ${noun}s`]);
  }
  answers.push(["What's the starting point?", describeBaseline(goal)]);
  answers.push(['Why is this goal important?', d.purpose]);
  return answers.map(([question, answer]) => ({
    question,
    answer: answer ?? 'Not set',
    missing: answer === null,
    ...(question === 'Which sites?' && siteList ? { expandable: siteList } : {}),
  }));
}

/**
 * "What are you measuring?": the measure label when it already starts with the KPI name ("Waste (% of food cost)"),
 * the KPI name alone when the measure adds nothing ("Meal Equivalents (MEQs)"), otherwise both ("Lunch: Participation rate (%)").
 */
function describeMeasure(kpiName: string, measureLabel: string): string {
  const letters = (text: string) => text.toLowerCase().replace(/[^a-z]/g, '');
  if (letters(kpiName).includes(letters(measureLabel))) return kpiName;
  if (letters(measureLabel).startsWith(letters(kpiName))) return measureLabel;
  return `${kpiName}: ${measureLabel}`;
}

// ─── Sites breakdown (§10.2) ──────────────────────────────────────────────────

const ACHIEVEMENT_RANK: Record<SiteAchievement, number> = { cannotMeet: 0, notMet: 0, belowStillAchievable: 1, meeting: 2, met: 2 };

export const SITE_STATUS_SHORT_LABELS: Record<SiteAchievement, string> = {
  meeting: 'Meeting',
  belowStillAchievable: 'Below so far',
  cannotMeet: 'Can no longer meet',
  met: 'Met',
  notMet: 'Not met',
};

export type IndividualSortKey = 'site' | 'baseline' | 'latest' | 'met' | 'stillNeeded' | 'status';
export interface IndividualSort {
  key: IndividualSortKey;
  direction: 'asc' | 'desc';
}
/** Default: status, worst first (§10.2). */
export const DEFAULT_INDIVIDUAL_SORT: IndividualSort = { key: 'status', direction: 'asc' };

export interface IndividualTableRow extends IndividualSiteRow {
  /** The site's most recent evaluated interval. */
  latest: { actual: number; label: string } | null;
}

/** The last evaluated (met / not met) interval, in date order. */
export function getLatestEvaluated(intervals: readonly IntervalResult[]): IntervalResult | null {
  const evaluated = intervals.filter(i => (i.result === 'met' || i.result === 'notMet') && i.actual !== null);
  return evaluated.length ? evaluated[evaluated.length - 1] : null;
}

export function getIndividualTableRows(goal: Goal): IndividualTableRow[] {
  const b = goal.results.siteBreakdown;
  if (b?.kind !== 'individual') return [];
  return b.rows.map(row => {
    const series = goal.results.siteSeries?.find(s => s.siteId === row.siteId);
    const latest = series ? getLatestEvaluated(series.intervals) : null;
    return { ...row, latest: latest ? { actual: latest.actual as number, label: latest.label } : null };
  });
}

export function sortIndividualRows(rows: readonly IndividualTableRow[], sort: IndividualSort): IndividualTableRow[] {
  const value = (r: IndividualTableRow): number | string => {
    switch (sort.key) {
      case 'site':
        return r.siteName;
      case 'baseline':
        return r.baseline ?? -Infinity;
      case 'latest':
        return r.latest?.actual ?? -Infinity;
      case 'met':
        return r.metCount;
      case 'stillNeeded':
        return r.stillNeededCount ?? -Infinity;
      case 'status':
        return ACHIEVEMENT_RANK[r.achievement];
    }
  };
  const dir = sort.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = value(a);
    const vb = value(b);
    const cmp = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
    return cmp * dir || a.siteName.localeCompare(b.siteName);
  });
}

/** Next sort when a header is clicked: same column flips direction, a new column starts ascending. */
export function nextIndividualSort(current: IndividualSort, key: IndividualSortKey): IndividualSort {
  return current.key === key ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'asc' };
}

/** Default site for an individual goal's interval table: first that can no longer meet (or didn't), else first below, else first (§10.3). */
export function getDefaultIntervalSiteId(goal: Goal): number | null {
  const rows = goal.results.siteBreakdown?.kind === 'individual' ? goal.results.siteBreakdown.rows : [];
  const pick =
    rows.find(r => r.achievement === 'cannotMeet' || r.achievement === 'notMet') ?? rows.find(r => r.achievement === 'belowStillAchievable') ?? rows[0];
  return pick?.siteId ?? goal.results.siteSeries?.[0]?.siteId ?? null;
}

/** "+1.4 pts", "−0.6 pts", "+$140". */
export function formatSignedAmount(value: number, unit: MeasureUnit): string {
  const rounded = Number(value.toFixed(unit === 'percent' ? 1 : 2));
  if (rounded === 0) return unit === 'percent' ? '0.0 pts' : formatGoalAmount(0, unit);
  return `${value > 0 ? '+' : '−'}${formatGoalAmount(value, unit)}`;
}

/** Contribution in the measure's units with 2 decimals for percentages ("−0.91 pts"), since contributions are small. */
export function formatContribution(value: number, unit: MeasureUnit): string {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return unit === 'percent' ? `${sign}${Math.abs(value).toFixed(2)} pts` : `${sign}${formatGoalAmount(value, unit)}`;
}

/** Whether a contribution helps the group meet its target: up for At least, down for At most. */
export function isContributionFavorable(contribution: number, target: TargetCondition | null): boolean {
  return target?.kind === 'atMost' ? contribution <= 0 : contribution >= 0;
}

/** Half-width (%) of each row's diverging bar, scaled to the period's largest contribution. */
export function getContributionBarWidths(rows: readonly CombinedSiteRow[]): Map<number, number> {
  const max = Math.max(...rows.map(r => Math.abs(r.contributionToGap ?? 0)), 0);
  return new Map(rows.map(r => [r.siteId, max === 0 ? 0 : (Math.abs(r.contributionToGap ?? 0) / max) * 100]));
}

// ─── Interval results (§10.3) ─────────────────────────────────────────────────

export const INTERVAL_RESULT_LABELS: Record<IntervalResultStatus, string> = {
  met: 'Met',
  notMet: 'Not met',
  awaitingData: 'Awaiting Data',
  inProgress: 'In progress',
  pending: 'Pending',
  excluded: 'Excluded — no operating days',
};

export interface IntervalTableRow {
  key: string;
  label: string;
  dates: string;
  target: string;
  /** "Prorated · 2 of 5 days"; null when not prorated. */
  proratedTag: string | null;
  /** Tooltip for the tag: "Target adjusted for 2 of 5 operating days". */
  proratedNote: string | null;
  actual: string;
  result: IntervalResultStatus;
  resultLabel: string;
  /** Small line under the result, only when data status matters: "Sales data not received", "Partial data". */
  secondary: string | null;
}

export function getIntervalTableRows(goal: Goal, intervals: readonly IntervalResult[]): IntervalTableRow[] {
  const unit = goal.definition.measure.unit;
  const symbol = goal.definition.target?.kind === 'atMost' ? '≤ ' : goal.definition.target?.kind === 'atLeast' ? '≥ ' : '';
  return intervals.map(i => {
    const daysKnown = i.operatingDays !== null && i.fullOperatingDays !== null;
    const prorated = i.isProrated && daysKnown;
    return {
      key: i.start,
      label: i.label,
      dates: formatGoalDateRange(i.start, i.end),
      target: i.result === 'excluded' ? '—' : `${i.target.kind === 'range' ? '' : symbol}${formatIntervalTarget(i.target, unit)}`,
      proratedTag: prorated ? `Prorated · ${i.operatingDays} of ${i.fullOperatingDays} days` : null,
      proratedNote: prorated ? `Target adjusted for ${i.operatingDays} of ${i.fullOperatingDays} operating days` : null,
      actual: i.actual === null ? '—' : formatGoalValue(i.actual, unit),
      result: i.result,
      resultLabel: INTERVAL_RESULT_LABELS[i.result],
      secondary: i.result === 'awaitingData' ? (i.note?.replace(/ yet$/, '') ?? 'Data not received') : i.result === 'inProgress' ? 'Partial data' : null,
    };
  });
}

const COMPLETED: readonly IntervalResultStatus[] = ['met', 'notMet', 'awaitingData'];

/**
 * Splits interval rows for the table (Phase 6 review): the 6 most recent completed intervals plus the one in
 * progress are shown; earlier completed ones go behind "Show N earlier", and everything after the in-progress
 * interval (pending, and any excluded weeks among them) behind "Show N pending".
 */
export function splitIntervalRows<T extends { result: IntervalResultStatus }>(rows: readonly T[], recentCount = 6) {
  let boundary = -1;
  rows.forEach((r, i) => {
    if (COMPLETED.includes(r.result) || r.result === 'inProgress') boundary = i;
  });
  const past = rows.slice(0, boundary + 1);
  const upcoming = rows.slice(boundary + 1);
  const completedIndexes = past.map((r, i) => (COMPLETED.includes(r.result) ? i : -1)).filter(i => i >= 0);
  const firstRecent = completedIndexes.length > recentCount ? completedIndexes[completedIndexes.length - recentCount] : 0;
  const earlier = past.slice(0, firstRecent);
  return {
    earlier,
    recent: past.slice(firstRecent),
    upcoming,
    earlierCount: earlier.filter(r => COMPLETED.includes(r.result)).length,
    pendingCount: upcoming.filter(r => r.result === 'pending').length,
    upcomingExcludedCount: upcoming.filter(r => r.result === 'excluded').length,
  };
}

/** Sites table "Still needed": "Can't reach" (tooltip "7 needed, 6 months left") when the site can no longer meet it. */
export function getStillNeededCell(row: IndividualSiteRow, intervalNoun: string): { text: string; title: string | null } {
  if (row.stillNeededCount === null) return { text: '—', title: null };
  if (row.achievement === 'cannotMeet') {
    const left = row.eligibleCount - row.evaluatedCount;
    return { text: "Can't reach", title: `${row.stillNeededCount} needed, ${left} ${plural(intervalNoun, left)} left` };
  }
  return { text: String(row.stillNeededCount), title: null };
}
