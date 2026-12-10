/**
 * Generated goal statement (NXT-78511 cards, NXT-78516 guided setup, BRD §5).
 *
 * "Increase Lunch participation from 29.4% to at least 30% during May 3–28, 2027 across All Sites"
 *
 * Works on partial definitions so the guided setup can show a statement that grows as answers
 * are given: anything not answered yet is left out. Uses explicit values and Sites wording.
 */

import { getKpiDefinition } from '../../../constants/kpiDefinitions';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import type { GoalBaseline, GoalDates, GoalMeasure, GoalScope, GoalSites, MeasurementPattern, SiteTarget, TargetCondition } from '../types';
import { getSiteTargets, statementTargetValue } from './goalTargets';
import { cadenceNoun, formatGoalDate, formatGoalDateRange, formatGoalValue } from './goalFormat';

/** Participation KPIs read "Lunch participation"; every other KPI uses its display name ("Inventory Turnover Rate"). */
const PARTICIPATION_KPIS: readonly ComparisonKpiKey[] = ['Breakfast', 'Lunch', 'Snack', 'Supper'];

export function getGoalKpiSubject(kpi: ComparisonKpiKey): string {
  const name = getKpiDefinition(kpi).name;
  return PARTICIPATION_KPIS.includes(kpi) ? `${name} participation` : name;
}

/** The answers a statement is built from. A full GoalDefinition fits; null = not answered yet. */
export interface GoalStatementInput {
  kpi: ComparisonKpiKey | null;
  measure: GoalMeasure | null;
  target: TargetCondition | null;
  pattern: MeasurementPattern | null;
  sites: GoalSites | null;
  scope: GoalScope | null;
  dates: GoalDates | null;
  baseline: GoalBaseline | null;
  /** Individual goals: each site's own target (Phase 10 review). */
  siteTargets?: SiteTarget[] | null;
}

/** The group baseline (combined or single site), or every site's value for individual goals. */
function baselineValues(baseline: GoalBaseline | null): { group: number | null; sites: number[] } {
  if (!baseline || baseline.status !== 'available') return { group: null, sites: [] };
  const group = baseline.values.find(v => v.siteId === null)?.value ?? null;
  const sites = baseline.values.filter(v => v.siteId !== null && v.value !== null).map(v => v.value as number);
  return { group, sites };
}

/**
 * Whether the target asks for a change from the baseline or to keep it where it is.
 * Without a baseline the statement assumes a change. Individual goals: a change if any site
 * starts outside the target.
 */
function outside(t: TargetCondition, b: number): boolean {
  switch (t.kind) {
    case 'atLeast':
      return t.value === null || b < t.value;
    case 'atMost':
      return t.value === null || b > t.value;
    case 'range':
      return t.min === null || t.max === null || b < t.min || b > t.max;
  }
}

function needsChange(target: TargetCondition, baseline: GoalBaseline | null, siteTargets: SiteTarget[] | null = null): boolean {
  // Per-site targets: each site against its own target.
  if (siteTargets && baseline?.status === 'available') {
    const bySite = baseline.values.filter(v => v.siteId !== null && v.value !== null);
    if (bySite.length === 0) return true;
    return bySite.some(v => {
      const t = siteTargets.find(s => s.siteId === v.siteId)?.target;
      return !t || outside(t, v.value as number);
    });
  }
  const { group, sites } = baselineValues(baseline);
  const starts = group !== null ? [group] : sites;
  if (starts.length === 0) return true;
  return starts.some(b => {
    switch (target.kind) {
      case 'atLeast':
        return target.value === null || b < target.value;
      case 'atMost':
        return target.value === null || b > target.value;
      case 'range':
        return target.min === null || target.max === null || b < target.min || b > target.max;
    }
  });
}

const CHANGE_VERB: Record<TargetCondition['kind'], string> = { atLeast: 'Increase', atMost: 'Reduce', range: 'Bring' };

/** "Increase Lunch participation from 29.4% to at least 30%", "Keep MPLH at or above 16.0", or just the verb and subject when no value is entered. */
function targetPhrase(subject: string, target: TargetCondition, baseline: GoalBaseline | null, measure: GoalMeasure, siteTargets: SiteTarget[] | null): string {
  const unit = measure.unit;
  // "60%", or "58–62% by site" when each site has its own target (Phase 10 review).
  const value = statementTargetValue({ target, measure, scope: siteTargets ? 'individual' : null, siteTargets });
  if (value === null) return `${CHANGE_VERB[target.kind]} ${subject}`;

  if (!needsChange(target, baseline, siteTargets)) {
    if (target.kind === 'atLeast') return `Keep ${subject} at or above ${value}`;
    if (target.kind === 'atMost') return `Keep ${subject} at or below ${value}`;
    return `Keep ${subject} within ${value}`;
  }

  const group = baselineValues(baseline).group;
  const from = group !== null ? ` from ${formatGoalValue(group, unit)}` : '';
  const condition = target.kind === 'atLeast' ? `at least ${value}` : target.kind === 'atMost' ? `at most ${value}` : `within ${value}`;
  return `${CHANGE_VERB[target.kind]} ${subject}${from} to ${condition}`;
}

/**
 * " per week" for totals checked by interval when a share of intervals must meet it ("at least $1,000 per week in
 * at least 80% of weeks"). Every-interval goals already say the interval once ("at least 2,000 every week"), so
 * they never read "per week every week" (Phase 10 review). Rates need no suffix.
 */
function perIntervalSuffix(pattern: MeasurementPattern | null, measure: GoalMeasure | null): string {
  if (pattern?.kind !== 'recurring' || measure?.aggregation !== 'total') return '';
  if (pattern.successRequirement.kind === 'everyInterval') return '';
  return ` per ${cadenceNoun(pattern.cadence)}`;
}

/** " every month" or " in at least 80% of weeks". */
function successPhrase(pattern: MeasurementPattern | null): string {
  if (pattern?.kind !== 'recurring') return '';
  const noun = cadenceNoun(pattern.cadence);
  if (pattern.successRequirement.kind === 'everyInterval') return ` every ${noun}`;
  return ` in at least ${pattern.successRequirement.percent}% of ${noun}s`;
}

/** Final results use their window or endpoint; recurring goals (and unanswered patterns) use the goal dates. */
function timingPhrase(pattern: MeasurementPattern | null, dates: GoalDates | null): string {
  if (pattern?.kind === 'final') {
    const timing = pattern.timing;
    return timing.kind === 'window' ? ` during ${formatGoalDateRange(timing.start, timing.end)}` : ` on ${formatGoalDate(timing.date)}`;
  }
  return dates ? ` during ${formatGoalDateRange(dates.start, dates.end)}` : '';
}

/** " across All Sites", " at each site in Selected Elementary Sites", " at Roosevelt High". */
function sitesPhrase(sites: GoalSites | null, scope: GoalScope | null): string {
  if (!sites || sites.siteIds.length === 0) return '';
  if (sites.siteIds.length === 1) return ` at ${sites.label}`;
  if (scope === 'individual') return ` at each site in ${sites.label}`;
  return ` across ${sites.label}`;
}

/** The generated statement; empty until a KPI is chosen. */
export function buildGoalStatement(input: GoalStatementInput): string {
  if (!input.kpi) return '';
  const subject = getGoalKpiSubject(input.kpi);
  const unit = input.measure?.unit ?? 'percent';
  const siteTargets = input.measure ? getSiteTargets({ target: input.target, measure: input.measure, scope: input.scope, siteTargets: input.siteTargets }) : null;
  const lead = input.target && input.measure ? targetPhrase(subject, input.target, input.baseline, input.measure, siteTargets) : input.target ? targetPhrase(subject, input.target, input.baseline, { unit, aggregation: 'rate', label: '' }, null) : subject;
  const statement =
    lead +
    (input.target ? perIntervalSuffix(input.pattern, input.measure) : '') +
    successPhrase(input.pattern) +
    timingPhrase(input.pattern, input.dates) +
    sitesPhrase(input.sites, input.scope);
  return statement;
}
