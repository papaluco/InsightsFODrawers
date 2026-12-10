/**
 * Guided setup state (NXT-78516, BRD §4.3, §5–7). A pure reducer: answers, the current step, validation errors,
 * and steps flagged for review after an earlier change invalidated them. Components dispatch actions and render
 * what the selectors return. Modes: a new goal, a Draft's Continue setup, and Edit for Scheduled and Active goals
 * (which saves revisions, §8.3).
 */

import { ALL_SITES_ID, DEMO_SITES, getSiteById, getSiteIdsForType, resolveSiteScope, type SiteSelection } from '../../../data/siteRegistry';
import type { IsoDate } from '../../../utils/dateOnly';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import { CURRENT_SCHOOL_YEAR, DEMO_TODAY, getGoalsSchoolYear } from '../data/goalsCalendar';
import type { Cadence, Goal, GoalBaseline, GoalDates, GoalScope, GoalSites, MeasurementPattern, SchoolYear, SiteTarget, SuccessRequirement, TargetCondition } from '../types';
import { describeTargetSentence } from '../ui/goalTargets';
import { cadenceNoun, formatGoalDate, formatGoalDateRange, formatGoalRange, formatGoalTarget } from '../ui/goalFormat';
import type { GoalStatementInput } from '../ui/goalStatement';
import {
  cadenceFits,
  DATE_PRESET_LABELS,
  getDatePresets,
  getLastMonthWindow,
  type DatePresetId,
  type FinalWindowOption,
} from './setupCalendar';
import { describeMeasure, getMeasureFor, needsMeasureChoice, type WasteUnit } from './setupMeasures';
import {
  computeBaseline,
  defaultTargetKind,
  getTargetCondition,
  toGoalBaseline,
  validateRequirementPercent,
  validateTarget,
  type BaselinePeriodKind,
  type BaselineResult,
  type TargetKind,
} from './setupTarget';

// ─── Steps ────────────────────────────────────────────────────────────────────

export type SetupStepId = 'measure' | 'sites' | 'scope' | 'dates' | 'pattern' | 'target' | 'requirement' | 'review';

export interface SetupStep {
  id: SetupStepId;
  number: number;
  title: string;
  question: string;
}

export const SETUP_STEPS: readonly SetupStep[] = [
  { id: 'measure', number: 1, title: 'Measure', question: 'What do you want to measure?' },
  { id: 'sites', number: 2, title: 'Sites', question: 'Which sites does this goal cover?' },
  {
    id: 'scope',
    number: 3,
    title: 'Site scope',
    // BRD §5.4 wording, with sites instead of schools.
    question: 'Should each site meet the target individually, or should the selected sites meet it together?',
  },
  { id: 'dates', number: 4, title: 'Dates', question: 'When does this goal run?' },
  { id: 'pattern', number: 5, title: "How it's measured", question: 'How should success be measured?' },
  { id: 'target', number: 6, title: 'Baseline & target', question: "Where are you starting, and what's the target?" },
  { id: 'requirement', number: 7, title: 'Success requirement', question: 'How often must the target be met?' },
  { id: 'review', number: 8, title: 'Purpose & review', question: 'Why is this goal important?' },
];

// ─── Answers ──────────────────────────────────────────────────────────────────

export interface SetupAnswers {
  kpi: ComparisonKpiKey | null;
  /** Waste only: dollars or percentage of food cost. */
  wasteUnit: WasteUnit | null;
  /** Site picker selection; [] = none chosen. */
  sites: SiteSelection;
  scope: GoalScope | null;
  schoolYear: SchoolYear;
  datePreset: DatePresetId | null;
  customStart: IsoDate | null;
  customEnd: IsoDate | null;
  patternKind: 'recurring' | 'final' | null;
  cadence: Cadence | null;
  finalWindow: FinalWindowOption | null;
  windowStart: IsoDate | null;
  windowEnd: IsoDate | null;
  endpointDate: IsoDate | null;
  // Step 6: baseline period and target. Inputs are kept as typed so validation can explain what's wrong.
  baselinePeriod: BaselinePeriodKind;
  baselineCustomStart: IsoDate | null;
  baselineCustomEnd: IsoDate | null;
  /** The goal's saved baseline (Continue setup, Edit). Kept until the measure, sites or scope change. */
  baselineSaved: GoalBaseline | null;
  targetKind: TargetKind | null;
  targetValue: string;
  targetMin: string;
  targetMax: string;
  /**
   * Individual goals: each site's own target as typed, by site ID (Phase 10 review). Uses the same condition
   * (targetKind); `value` for At least / At most, `min`/`max` for Within a range. Kept for sites removed and re-added.
   */
  siteTargetTexts: Record<number, SiteTargetText>;
  // Step 7 (recurring only).
  requirementKind: 'every' | 'percent';
  requirementPercent: string;
  // Step 8.
  purpose: string;
}

/** Purpose limit (§5.1). */
export const PURPOSE_MAX = 300;

export function emptyAnswers(schoolYear: SchoolYear = CURRENT_SCHOOL_YEAR): SetupAnswers {
  return {
    kpi: null,
    wasteUnit: null,
    sites: [],
    scope: null,
    schoolYear,
    datePreset: null,
    customStart: null,
    customEnd: null,
    patternKind: null,
    cadence: null,
    finalWindow: null,
    windowStart: null,
    windowEnd: null,
    endpointDate: null,
    baselinePeriod: 'lastYear',
    baselineCustomStart: null,
    baselineCustomEnd: null,
    baselineSaved: null,
    targetKind: null,
    targetValue: '',
    targetMin: '',
    targetMax: '',
    siteTargetTexts: {},
    requirementKind: 'every',
    requirementPercent: '80',
    purpose: '',
  };
}

// ─── Derived facts ────────────────────────────────────────────────────────────

/** Site type labels in Sites wording (never "Schools"). */
const SITE_TYPE_LABELS: Record<number, string> = {
  101: 'Central Office',
  102: 'Child Care Sites',
  103: 'Elementary Sites',
  104: 'High Sites',
  105: 'Middle Sites',
};

/** The sites the goal saves: the resolved site list and a Sites-wording label. null when none are chosen. */
export function getGoalSites(selection: SiteSelection): GoalSites | null {
  const siteIds = resolveSiteScope(selection);
  if (siteIds.length === 0) return null;
  let label: string;
  if (selection.includes(ALL_SITES_ID) || siteIds.length === DEMO_SITES.siteList.length) label = 'All Sites';
  else if (siteIds.length === 1) label = getSiteById(siteIds[0])?.siteName ?? '1 site';
  else {
    const types = new Set(siteIds.map(id => getSiteById(id)?.siteTypeId));
    const typeId = types.size === 1 ? [...types][0] : undefined;
    if (typeId !== undefined && SITE_TYPE_LABELS[typeId]) {
      const all = getSiteIdsForType(typeId);
      label = all.length === siteIds.length ? SITE_TYPE_LABELS[typeId] : `Selected ${SITE_TYPE_LABELS[typeId]}`;
    } else label = 'Selected Sites';
  }
  return { selection, siteIds, label };
}

export const siteCount = (a: SetupAnswers) => resolveSiteScope(a.sites).length;

/** The goal dates the answers resolve to; null until a preset (or both custom dates) is chosen. */
export function resolveDates(a: SetupAnswers, today: IsoDate = DEMO_TODAY): GoalDates | null {
  if (!a.datePreset) return null;
  if (a.datePreset === 'custom') {
    if (!a.customStart || !a.customEnd) return null;
    return { smartDateLabel: DATE_PRESET_LABELS.custom, start: a.customStart, end: a.customEnd };
  }
  const preset = getDatePresets(a.schoolYear, today).find(p => p.id === a.datePreset);
  return preset ? { smartDateLabel: preset.label, start: preset.start, end: preset.end } : null;
}

/** Step 7's answer: every interval, or at least N% (until a valid percentage is entered, every interval). */
export function getSuccessRequirement(a: SetupAnswers): SuccessRequirement {
  if (a.requirementKind === 'percent' && !validateRequirementPercent(a.requirementPercent)) return { kind: 'percentOfIntervals', percent: Number(a.requirementPercent) };
  return { kind: 'everyInterval' };
}

/** One site's typed target (individual goals). */
export interface SiteTargetText {
  value: string;
  min: string;
  max: string;
}

export const EMPTY_SITE_TARGET: SiteTargetText = { value: '', min: '', max: '' };

/** Individual goals with several sites set a target per site (Phase 10 review); everything else has one target. */
export function usesSiteTargets(a: SetupAnswers): boolean {
  return siteCount(a) > 1 && a.scope === 'individual';
}

const siteTargetInputs = (a: SetupAnswers, siteId: number) => {
  const t = a.siteTargetTexts[siteId] ?? EMPTY_SITE_TARGET;
  return { targetKind: a.targetKind, targetValue: t.value, targetMin: t.min, targetMax: t.max };
};

/** Each site's target condition (values null while unentered or invalid); null when the goal has one target. */
export function getSiteTargets(a: SetupAnswers): SiteTarget[] | null {
  if (!usesSiteTargets(a) || !a.targetKind) return null;
  return resolveSiteScope(a.sites).map(siteId => ({ siteId, target: getTargetCondition(siteTargetInputs(a, siteId)) as TargetCondition }));
}

/**
 * The target condition the answers describe. With per-site targets it carries the condition kind, and the value only
 * when every site has the same one (see types GoalDefinition.target).
 */
export function getTarget(a: SetupAnswers): TargetCondition | null {
  const sites = getSiteTargets(a);
  if (!sites) return getTargetCondition(a);
  const kind = a.targetKind as TargetKind;
  const same = <K extends 'value' | 'min' | 'max'>(k: K) => {
    const vals = sites.map(s => (s.target as unknown as Record<string, number | null>)[k] ?? null);
    return vals.every(v => v !== null && v === vals[0]) ? vals[0] : null;
  };
  return kind === 'range' ? { kind, min: same('min'), max: same('max') } : { kind, value: same('value') };
}

/** Inline errors for each site's target, by site ID (empty when all are valid). */
export function getSiteTargetErrors(a: SetupAnswers): Record<number, string> {
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const out: Record<number, string> = {};
  if (!measure || !usesSiteTargets(a) || !a.targetKind) return out;
  for (const siteId of resolveSiteScope(a.sites)) {
    const e = validateTarget(siteTargetInputs(a, siteId), measure.unit);
    const first = e.targetValue ?? e.targetMin ?? e.targetMax;
    if (first) out[siteId] = first;
  }
  return out;
}

/** The measurement pattern the answers resolve to. */
export function resolvePattern(a: SetupAnswers): MeasurementPattern | null {
  if (a.patternKind === 'recurring') {
    return a.cadence ? { kind: 'recurring', cadence: a.cadence, successRequirement: getSuccessRequirement(a) } : null;
  }
  if (a.patternKind !== 'final' || !a.finalWindow) return null;
  const dates = resolveDates(a);
  if (!dates) return null;
  if (a.finalWindow === 'goal') return { kind: 'final', timing: { kind: 'window', start: dates.start, end: dates.end } };
  if (a.finalWindow === 'lastMonth') {
    const w = getLastMonthWindow(dates.start, dates.end);
    return { kind: 'final', timing: { kind: 'window', start: w.start, end: w.end } };
  }
  if (a.finalWindow === 'custom') return a.windowStart && a.windowEnd ? { kind: 'final', timing: { kind: 'window', start: a.windowStart, end: a.windowEnd } } : null;
  return a.endpointDate ? { kind: 'final', timing: { kind: 'endpoint', date: a.endpointDate } } : null;
}

/** The baseline the step shows for the answers (computed from history); null until measure and sites are known. */
export function computeSetupBaseline(a: SetupAnswers): BaselineResult | null {
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const sites = getGoalSites(a.sites);
  if (!a.kpi || !measure || !sites) return null;
  const dates = resolveDates(a);
  return computeBaseline({
    kpi: a.kpi,
    measure,
    siteIds: sites.siteIds,
    scope: sites.siteIds.length > 1 ? a.scope : null,
    goalYear: a.schoolYear,
    goalDates: dates ? { start: dates.start, end: dates.end } : null,
    cadence: a.patternKind === 'recurring' ? a.cadence : null,
    measurementWindow: (() => {
      const p = resolvePattern(a);
      return p?.kind === 'final' && p.timing.kind === 'window' ? { start: p.timing.start, end: p.timing.end } : null;
    })(),
    period: a.baselinePeriod,
    customStart: a.baselineCustomStart,
    customEnd: a.baselineCustomEnd,
  });
}

/** The baseline the goal will save: the one already saved (Continue setup, Edit), else the computed one. */
export function getEffectiveBaseline(a: SetupAnswers, capturedAt = `${DEMO_TODAY}T09:00:00`): GoalBaseline | null {
  if (a.baselineSaved) return a.baselineSaved;
  const computed = computeSetupBaseline(a);
  return computed ? toGoalBaseline(computed, capturedAt) : null;
}

/** Input for the growing goal statement (the existing builder handles partial answers). */
export function toStatementInput(a: SetupAnswers): GoalStatementInput {
  const sites = getGoalSites(a.sites);
  return {
    kpi: a.kpi,
    measure: getMeasureFor(a.kpi, a.wasteUnit),
    // The condition is defaulted from the KPI's direction; the statement only takes it once a value is entered.
    target: (() => {
      const t = getTarget(a);
      const sites = getSiteTargets(a);
      if (sites) return sites.every(s => (s.target.kind === 'range' ? s.target.min !== null && s.target.max !== null : s.target.value !== null)) ? t : null;
      return t && (t.kind === 'range' ? t.min !== null && t.max !== null : t.value !== null) ? t : null;
    })(),
    siteTargets: getSiteTargets(a),
    pattern: resolvePattern(a),
    sites,
    scope: sites && sites.siteIds.length > 1 ? a.scope : null,
    dates: resolveDates(a),
    baseline: getEffectiveBaseline(a),
  };
}

// ─── Validation ───────────────────────────────────────────────────────────────

export type SetupErrors = Partial<
  Record<
    | 'kpi' | 'wasteUnit' | 'sites' | 'scope' | 'dates' | 'customStart' | 'customEnd' | 'patternKind' | 'cadence' | 'finalWindow' | 'window'
    | 'targetKind' | 'targetValue' | 'targetMin' | 'targetMax' | 'siteTargets' | 'requirementPercent' | 'purpose',
    string
  >
>;

/** Inline errors for a step; empty when it can move on. Purpose is only required to activate (see validateForActivation). */
export function validateStep(step: SetupStepId, a: SetupAnswers): SetupErrors {
  const e: SetupErrors = {};
  switch (step) {
    case 'measure':
      if (!a.kpi) e.kpi = 'Choose what to measure.';
      else if (needsMeasureChoice(a.kpi) && !a.wasteUnit) e.wasteUnit = 'Choose dollars or a percentage of food cost.';
      break;
    case 'sites':
      if (siteCount(a) === 0) e.sites = 'Choose at least one site.';
      break;
    case 'scope':
      if (siteCount(a) > 1 && !a.scope) e.scope = 'Choose Individual or Combined.';
      break;
    case 'dates': {
      const sy = getGoalsSchoolYear(a.schoolYear);
      if (!a.datePreset) e.dates = 'Choose when the goal runs.';
      else if (a.datePreset === 'custom') {
        if (!a.customStart) e.customStart = 'Choose a start date.';
        if (!a.customEnd) e.customEnd = 'Choose an end date.';
        if (a.customStart && a.customEnd && a.customStart > a.customEnd) e.customEnd = 'The end date must be on or after the start date.';
        if (sy && a.customStart && (a.customStart < sy.start || a.customStart > sy.end)) e.customStart = `Choose a date within ${sy.label}.`;
        if (sy && a.customEnd && (a.customEnd < sy.start || a.customEnd > sy.end)) e.customEnd = `Choose a date within ${sy.label}.`;
      }
      break;
    }
    case 'pattern': {
      const dates = resolveDates(a);
      if (!a.patternKind) e.patternKind = 'Choose how success is measured.';
      else if (a.patternKind === 'recurring' && !a.cadence) e.cadence = 'Choose how often the target is checked.';
      else if (a.patternKind === 'final') {
        if (!a.finalWindow) e.finalWindow = 'Choose when the result is measured.';
        else if (a.finalWindow === 'custom') {
          if (!a.windowStart || !a.windowEnd) e.window = 'Choose the start and end of the window.';
          else if (a.windowStart > a.windowEnd) e.window = 'The window must end on or after it starts.';
          else if (dates && (a.windowStart < dates.start || a.windowEnd > dates.end)) e.window = 'The window must fall within the goal dates.';
        } else if (a.finalWindow === 'endpoint') {
          if (!a.endpointDate) e.window = 'Choose the measurement date.';
          else if (dates && (a.endpointDate < dates.start || a.endpointDate > dates.end)) e.window = 'The measurement date must fall within the goal dates.';
        }
      }
      break;
    }
    case 'target': {
      const measure = getMeasureFor(a.kpi, a.wasteUnit);
      if (!measure) break;
      if (usesSiteTargets(a)) {
        // Individual goals: one condition, then a valid target for every site (Phase 10 review).
        if (!a.targetKind) e.targetKind = 'Choose At least, At most or Within a range.';
        else {
          const bad = Object.keys(getSiteTargetErrors(a)).length;
          if (bad) e.siteTargets = bad === 1 ? 'Enter a valid target for 1 site.' : `Enter a valid target for ${bad} sites.`;
        }
      } else Object.assign(e, validateTarget(a, measure.unit));
      break;
    }
    case 'requirement':
      if (a.patternKind === 'recurring' && a.requirementKind === 'percent') {
        const err = validateRequirementPercent(a.requirementPercent);
        if (err) e.requirementPercent = err;
      }
      break;
    case 'review':
      if (a.purpose.length > PURPOSE_MAX) e.purpose = `Keep the purpose to ${PURPOSE_MAX} characters.`;
      break;
  }
  return e;
}

/** Whether a step has a valid answer. Site scope counts as done when there's one site (the step is skipped). */
export function isStepComplete(step: SetupStepId, a: SetupAnswers): boolean {
  switch (step) {
    case 'scope':
      return siteCount(a) <= 1 || a.scope !== null;
    case 'requirement':
      return a.patternKind === 'final' || (a.patternKind === 'recurring' && Object.keys(validateStep('requirement', a)).length === 0);
    case 'review':
      return a.purpose.trim().length > 0 && a.purpose.length <= PURPOSE_MAX;
    case 'target':
      // Without a measure there's nothing to validate yet, which isn't the same as a set target.
      return getMeasureFor(a.kpi, a.wasteUnit) !== null && Object.keys(validateStep('target', a)).length === 0;
    default:
      return Object.keys(validateStep(step, a)).length === 0;
  }
}

/** Steps that don't apply are skipped: Site scope for one site (§5.4), Success requirement for final results (§7.2). */
export function isStepSkipped(step: SetupStepId, a: SetupAnswers): boolean {
  return (step === 'scope' && siteCount(a) <= 1) || (step === 'requirement' && a.patternKind === 'final');
}

export function getVisibleSteps(a: SetupAnswers): SetupStep[] {
  return SETUP_STEPS.filter(s => !isStepSkipped(s.id, a));
}

export function getFirstIncompleteStep(a: SetupAnswers): SetupStepId {
  return getVisibleSteps(a).find(s => !isStepComplete(s.id, a))?.id ?? 'review';
}

// ─── Rail summaries and the statement hint ────────────────────────────────────

/** One-line answer summary for the step rail; null while unanswered. */
export function getStepSummary(step: SetupStepId, a: SetupAnswers): string | null {
  switch (step) {
    case 'measure':
      return a.kpi ? describeMeasure(a.kpi, getMeasureFor(a.kpi, a.wasteUnit)) : null;
    case 'sites': {
      const sites = getGoalSites(a.sites);
      return sites ? (sites.siteIds.length === 1 ? sites.label : `${sites.label} · ${sites.siteIds.length} sites`) : null;
    }
    case 'scope':
      if (siteCount(a) <= 1) return 'Not needed for one site';
      return a.scope === 'individual' ? 'Individual' : a.scope === 'combined' ? 'Combined' : null;
    case 'dates': {
      const d = resolveDates(a);
      return d ? `${d.smartDateLabel} · ${formatGoalDateRange(d.start, d.end)}` : null;
    }
    case 'pattern': {
      const p = resolvePattern(a);
      if (!p) return null;
      if (p.kind === 'recurring') return `Recurring · every ${cadenceNoun(p.cadence)}`;
      return p.timing.kind === 'endpoint' ? `Final result on ${formatGoalDate(p.timing.date)}` : `Final result · ${formatGoalDateRange(p.timing.start, p.timing.end)}`;
    }
    case 'target': {
      const t = getTarget(a);
      const measure = getMeasureFor(a.kpi, a.wasteUnit);
      if (!t || !measure || !isStepComplete('target', a)) return null;
      if (usesSiteTargets(a)) return describeTargetSentence({ target: t, measure, scope: 'individual', siteTargets: getSiteTargets(a) });
      return t.kind === 'range'
        ? `Within ${formatGoalRange(t.min as number, t.max as number, measure.unit)}`
        : `${t.kind === 'atLeast' ? 'At least' : 'At most'} ${formatGoalTarget(t.value as number, measure.unit)}`;
    }
    case 'requirement':
      // Final results have no per-interval requirement (§7.1).
      if (a.patternKind === 'final') return 'Not needed for a final result';
      if (a.patternKind !== 'recurring' || !a.cadence) return null;
      return getSuccessRequirement(a).kind === 'everyInterval' ? `Every ${cadenceNoun(a.cadence)}` : `At least ${a.requirementPercent}% of ${cadenceNoun(a.cadence)}s`;
    case 'review':
      return a.purpose.trim() ? 'Purpose added' : null;
    default:
      return null;
  }
}

const HINTS: Partial<Record<SetupStepId, string>> = {
  measure: '…choose what to measure first',
  sites: '…choose sites next',
  scope: '…choose how the sites are measured next',
  dates: '…choose dates next',
  pattern: '…choose how success is measured next',
  target: '…set the target next',
  requirement: '…choose how often it must be met next',
  review: '…add why it matters next',
};

/**
 * Faint hint after the statement: the next missing piece after the step on screen (Phase 9 review). Hidden when
 * the only thing missing is the current step, since its question is already on screen.
 */
export function getStatementHint(a: SetupAnswers, current: SetupStepId | null = null): string | null {
  const steps = getVisibleSteps(a);
  const from = current ? steps.findIndex(s => s.id === current) + 1 : 0;
  const next = steps.slice(from).find(s => !isStepComplete(s.id, a));
  return next ? (HINTS[next.id] ?? null) : null;
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

export type SetupMode = 'new' | 'continue' | 'edit' | 'clone';

export interface SetupState {
  /** new goal · a Draft's Continue setup · Edit of a Scheduled or Active goal (saves a revision, §8.3) · a copy (Clone, §12). */
  mode: SetupMode;
  /** Clone: the goal copied from (banner, "Cloned from" history). */
  source: Goal | null;
  /** The goal being continued or edited. */
  goalId: string | null;
  /** Edit: the goal as saved, to show Original → New and detect revisions. */
  original: Goal | null;
  answers: SetupAnswers;
  /** Answers when the setup opened; unsaved changes are differences from these. */
  initial: SetupAnswers;
  current: SetupStepId;
  errors: SetupErrors;
  /** Steps whose answers an earlier change cleared, with the banner to show on them (§4.3). */
  review: Partial<Record<SetupStepId, string>>;
}

export type SetupAction =
  | { type: 'setKpi'; kpi: ComparisonKpiKey }
  | { type: 'setWasteUnit'; unit: WasteUnit }
  | { type: 'setSites'; sites: SiteSelection }
  | { type: 'setScope'; scope: GoalScope }
  | { type: 'setSchoolYear'; schoolYear: SchoolYear }
  | { type: 'setDatePreset'; preset: DatePresetId }
  | { type: 'setCustomDates'; start: IsoDate | null; end: IsoDate | null }
  | { type: 'setPatternKind'; kind: 'recurring' | 'final' }
  | { type: 'setCadence'; cadence: Cadence }
  | { type: 'setFinalWindow'; option: FinalWindowOption }
  | { type: 'setWindowDates'; start: IsoDate | null; end: IsoDate | null }
  | { type: 'setEndpointDate'; date: IsoDate | null }
  | { type: 'setBaselinePeriod'; period: BaselinePeriodKind }
  | { type: 'setBaselineCustom'; start: IsoDate | null; end: IsoDate | null }
  | { type: 'setTargetKind'; kind: TargetKind }
  | { type: 'setTargetText'; field: 'targetValue' | 'targetMin' | 'targetMax'; text: string }
  /** Individual goals: one site's target, or every site's at once ("Set all to"). */
  | { type: 'setSiteTarget'; siteId: number; field: keyof SiteTargetText; text: string }
  | { type: 'setAllSiteTargets'; field: keyof SiteTargetText; text: string }
  | { type: 'setRequirementKind'; kind: 'every' | 'percent' }
  | { type: 'setRequirementPercent'; text: string }
  | { type: 'setPurpose'; text: string }
  | { type: 'setErrors'; errors: SetupErrors }
  | { type: 'goToStep'; step: SetupStepId }
  | { type: 'next' }
  | { type: 'back' };

/**
 * A new goal (in the school year the page shows), a Draft's Continue setup (at its first incomplete step), or Edit
 * of a Scheduled or Active goal (at Review, every step complete).
 */
export function createSetupState(goal: Goal | null = null, schoolYear: SchoolYear = CURRENT_SCHOOL_YEAR): SetupState {
  const answers = goal ? answersFromGoal(goal) : emptyAnswers(schoolYear);
  const mode: SetupMode = !goal ? 'new' : goal.state === 'draft' ? 'continue' : 'edit';
  return {
    mode,
    source: null,
    goalId: goal?.id ?? null,
    original: mode === 'edit' ? goal : null,
    answers,
    initial: answers,
    current: mode === 'new' ? 'measure' : mode === 'edit' ? 'review' : getFirstIncompleteStep(answers),
    errors: {},
    review: {},
  };
}

/**
 * Clone (NXT-78518, §12.1): the copy's answers (see setup/setupClone.ts), opened at Review with every copied step
 * complete. Steps the copy couldn't carry over (custom dates in another year) come flagged for review.
 */
export function createCloneSetupState(source: Goal, answers: SetupAnswers, review: Partial<Record<SetupStepId, string>> = {}): SetupState {
  return { mode: 'clone', source, goalId: null, original: null, answers, initial: answers, current: 'review', errors: {}, review };
}

/** Prefills a Draft's saved answers (Continue setup). */
export function answersFromGoal(goal: Goal): SetupAnswers {
  const d = goal.definition;
  const a = emptyAnswers(d.schoolYear);
  a.kpi = d.kpi;
  if (d.kpi === 'Waste') a.wasteUnit = d.measure.unit === 'percent' ? 'percent' : 'dollars';
  a.sites = d.sites.selection;
  a.scope = d.scope;
  if (d.dates) {
    const preset = getDatePresets(d.schoolYear).find(p => p.label === d.dates?.smartDateLabel && p.start === d.dates.start && p.end === d.dates.end);
    if (preset) a.datePreset = preset.id;
    else {
      a.datePreset = 'custom';
      a.customStart = d.dates.start;
      a.customEnd = d.dates.end;
    }
  }
  if (d.pattern?.kind === 'recurring') {
    a.patternKind = 'recurring';
    a.cadence = d.pattern.cadence;
    if (d.pattern.successRequirement.kind === 'percentOfIntervals') {
      a.requirementKind = 'percent';
      a.requirementPercent = String(d.pattern.successRequirement.percent);
    }
  } else if (d.pattern?.kind === 'final') {
    a.patternKind = 'final';
    if (d.pattern.timing.kind === 'endpoint') {
      a.finalWindow = 'endpoint';
      a.endpointDate = d.pattern.timing.date;
    } else if (d.dates && d.pattern.timing.start === d.dates.start && d.pattern.timing.end === d.dates.end) a.finalWindow = 'goal';
    else if (d.dates && (() => {
      const w = getLastMonthWindow(d.dates.start, d.dates.end);
      return d.pattern.kind === 'final' && d.pattern.timing.kind === 'window' && w.start === d.pattern.timing.start && w.end === d.pattern.timing.end;
    })()) a.finalWindow = 'lastMonth';
    else {
      a.finalWindow = 'custom';
      a.windowStart = d.pattern.timing.start;
      a.windowEnd = d.pattern.timing.end;
    }
  }
  if (d.target) {
    a.targetKind = d.target.kind;
    const text = (n: number | null) => (n === null ? '' : String(n));
    if (d.target.kind === 'range') {
      a.targetMin = text(d.target.min);
      a.targetMax = text(d.target.max);
    } else a.targetValue = text(d.target.value);
  } else a.targetKind = defaultTargetKind(d.kpi);
  // Individual goals: each site's own target; a goal saved with one target gives every site that target.
  if (d.scope === 'individual' && d.target) {
    const text = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n));
    for (const siteId of d.sites.siteIds) {
      const t = d.siteTargets?.find(s => s.siteId === siteId)?.target ?? d.target;
      a.siteTargetTexts[siteId] = t.kind === 'range' ? { value: '', min: text(t.min), max: text(t.max) } : { value: text(t.value), min: '', max: '' };
    }
  }
  a.baselineSaved = d.baseline;
  a.purpose = d.purpose ?? '';
  return a;
}

/** Fields each step owns; answering any of them clears that step's review banner. */
const STEP_OF_ACTION: Partial<Record<SetupAction['type'], SetupStepId>> = {
  setKpi: 'measure',
  setWasteUnit: 'measure',
  setSites: 'sites',
  setScope: 'scope',
  setSchoolYear: 'dates',
  setDatePreset: 'dates',
  setCustomDates: 'dates',
  setPatternKind: 'pattern',
  setCadence: 'pattern',
  setFinalWindow: 'pattern',
  setWindowDates: 'pattern',
  setEndpointDate: 'pattern',
  setBaselinePeriod: 'target',
  setBaselineCustom: 'target',
  setTargetKind: 'target',
  setTargetText: 'target',
  setSiteTarget: 'target',
  setAllSiteTargets: 'target',
  setRequirementKind: 'requirement',
  setRequirementPercent: 'requirement',
  setPurpose: 'review',
};

/**
 * Invalidation (§4.3): after an answer changes, clear only the later answers it made invalid, and flag their
 * steps with a short banner. Everything else is kept.
 */
export function invalidate(prev: SetupAnswers, next: SetupAnswers): { answers: SetupAnswers; review: Partial<Record<SetupStepId, string>> } {
  const a = { ...next };
  const review: Partial<Record<SetupStepId, string>> = {};

  // Measure: Waste's unit only applies to Waste; "On a specific date" only to Inventory Value; a target in other units is cleared.
  // Each rule reacts only to a change in the earlier answer it depends on, so a later answer the user is
  // entering is validated (inline error), never silently cleared.
  const kpiChanged = a.kpi !== prev.kpi;
  if (kpiChanged && !needsMeasureChoice(a.kpi)) a.wasteUnit = null;
  if (kpiChanged && a.finalWindow === 'endpoint' && a.kpi !== 'Inventory Value') {
    a.finalWindow = null;
    a.endpointDate = null;
    review.pattern = 'Your measure change means "On a specific date" no longer applies. Choose when the result is measured.';
  }
  const before = getMeasureFor(prev.kpi, prev.wasteUnit);
  const after = getMeasureFor(a.kpi, a.wasteUnit);
  const hadTarget = isStepComplete('target', prev);
  if (hadTarget && before && (!after || after.unit !== before.unit || after.aggregation !== before.aggregation)) {
    a.targetValue = '';
    a.targetMin = '';
    a.targetMax = '';
    a.siteTargetTexts = {};
    review.target = 'Your measure change cleared the target. Set a new one.';
  }
  // Switching between one target and per-site targets carries the values over (Phase 10 review).
  const wasPerSite = usesSiteTargets(prev);
  const isPerSite = usesSiteTargets(a);
  if (!wasPerSite && isPerSite && (a.targetValue || a.targetMin || a.targetMax)) {
    const filled = { ...a.siteTargetTexts };
    for (const siteId of resolveSiteScope(a.sites)) if (!filled[siteId]) filled[siteId] = { value: a.targetValue, min: a.targetMin, max: a.targetMax };
    a.siteTargetTexts = filled;
  } else if (wasPerSite && !isPerSite && !a.targetValue && !a.targetMin && !a.targetMax) {
    const t = getTarget(prev);
    if (t?.kind === 'range') {
      a.targetMin = t.min === null ? '' : String(t.min);
      a.targetMax = t.max === null ? '' : String(t.max);
    } else if (t) a.targetValue = t.value === null ? '' : String(t.value);
  }
  // A new KPI brings its own default direction while no target value has been typed.
  if (kpiChanged && !a.targetValue && !a.targetMin && !a.targetMax) a.targetKind = defaultTargetKind(a.kpi);
  // §6.2: a saved baseline belongs to the measure, sites and scope it was taken for.
  const sitesChanged = JSON.stringify(resolveSiteScope(a.sites)) !== JSON.stringify(resolveSiteScope(prev.sites));
  // The school year too: the baseline periods are relative to it (Clone, Phase 9).
  const yearChanged = a.schoolYear !== prev.schoolYear;
  const baselineBasisChanged = kpiChanged || a.wasteUnit !== prev.wasteUnit || sitesChanged || a.scope !== prev.scope || yearChanged;
  const what = yearChanged && !kpiChanged && !sitesChanged ? 'The school year changed' : 'The measure or sites changed';
  if (baselineBasisChanged && a.baselineSaved) {
    a.baselineSaved = null;
    if (!review.target) review.target = `${what}, so the baseline was recalculated. Review the baseline and target.`;
  } else if (baselineBasisChanged && hadTarget && !review.target) {
    review.target = `${what}, so the baseline was recalculated. Review the target.`;
  }

  // Sites: one site means the scope question no longer applies.
  if (siteCount(a) <= 1 && a.scope !== null) {
    a.scope = null;
    review.scope = 'You now have one site, so this question no longer applies. Choose again if you add sites.';
  }

  // School year: custom dates outside the new year are cleared.
  const sy = getGoalsSchoolYear(a.schoolYear);
  if (a.schoolYear !== prev.schoolYear && a.datePreset === 'custom' && sy && ((a.customStart && (a.customStart < sy.start || a.customStart > sy.end)) || (a.customEnd && (a.customEnd < sy.start || a.customEnd > sy.end)))) {
    a.customStart = null;
    a.customEnd = null;
    review.dates = 'Your school year change moved the custom dates outside the year. Choose new dates.';
  }

  // Dates: a cadence longer than the goal, or a window or measurement date outside it, is cleared.
  const dates = resolveDates(a);
  const datesChanged = JSON.stringify(dates) !== JSON.stringify(resolveDates(prev));
  if (dates && datesChanged) {
    if (a.cadence && !cadenceFits(a.cadence, dates.start, dates.end)) {
      review.pattern = `Your date change made checking every ${cadenceNoun(a.cadence)} longer than the goal. Choose how often to check.`;
      a.cadence = null;
    }
    if (a.finalWindow === 'custom' && a.windowStart && a.windowEnd && (a.windowStart < dates.start || a.windowEnd > dates.end)) {
      a.windowStart = null;
      a.windowEnd = null;
      review.pattern = 'Your date change moved this window outside the goal. Choose a new window.';
    }
    if (a.finalWindow === 'endpoint' && a.endpointDate && (a.endpointDate < dates.start || a.endpointDate > dates.end)) {
      a.endpointDate = null;
      review.pattern = 'Your date change moved the measurement date outside the goal. Choose a new date.';
    }
  }
  return { answers: a, review };
}

function applyAnswerChange(state: SetupState, change: Partial<SetupAnswers>, actionType: SetupAction['type']): SetupState {
  const { answers, review } = invalidate(state.answers, { ...state.answers, ...change });
  const merged = { ...state.review, ...review };
  const own = STEP_OF_ACTION[actionType];
  // Answering a step clears its own banner (unless this very change flagged it).
  if (own && !review[own]) delete merged[own];
  return { ...state, answers, review: merged, errors: {} };
}

export function setupReducer(state: SetupState, action: SetupAction): SetupState {
  const a = state.answers;
  switch (action.type) {
    case 'setKpi':
      return applyAnswerChange(state, { kpi: action.kpi }, action.type);
    case 'setWasteUnit':
      return applyAnswerChange(state, { wasteUnit: action.unit }, action.type);
    case 'setSites':
      return applyAnswerChange(state, { sites: action.sites }, action.type);
    case 'setScope':
      return applyAnswerChange(state, { scope: action.scope }, action.type);
    case 'setSchoolYear':
      return applyAnswerChange(state, { schoolYear: action.schoolYear }, action.type);
    case 'setDatePreset':
      return applyAnswerChange(state, { datePreset: action.preset }, action.type);
    case 'setCustomDates':
      return applyAnswerChange(state, { datePreset: 'custom', customStart: action.start, customEnd: action.end }, action.type);
    case 'setPatternKind':
      return applyAnswerChange(state, { patternKind: action.kind }, action.type);
    case 'setCadence':
      return applyAnswerChange(state, { cadence: action.cadence }, action.type);
    case 'setFinalWindow': {
      // A custom window starts as the goal's last month, ready to adjust; the endpoint as the goal's last day.
      const dates = resolveDates(a);
      const extra: Partial<SetupAnswers> = {};
      if (action.option === 'custom' && dates && !a.windowStart) {
        const w = getLastMonthWindow(dates.start, dates.end);
        extra.windowStart = w.start;
        extra.windowEnd = w.end;
      }
      if (action.option === 'endpoint' && dates && !a.endpointDate) extra.endpointDate = dates.end;
      return applyAnswerChange(state, { finalWindow: action.option, ...extra }, action.type);
    }
    case 'setWindowDates':
      return applyAnswerChange(state, { windowStart: action.start, windowEnd: action.end }, action.type);
    case 'setEndpointDate':
      return applyAnswerChange(state, { endpointDate: action.date }, action.type);
    case 'setBaselinePeriod':
      // Choosing a period replaces any saved baseline with the one computed for it.
      return applyAnswerChange(state, { baselinePeriod: action.period, baselineSaved: null }, action.type);
    case 'setBaselineCustom':
      return applyAnswerChange(state, { baselinePeriod: 'custom', baselineCustomStart: action.start, baselineCustomEnd: action.end, baselineSaved: null }, action.type);
    case 'setTargetKind':
      return applyAnswerChange(state, { targetKind: action.kind }, action.type);
    case 'setTargetText':
      return applyAnswerChange(state, { [action.field]: action.text }, action.type);
    case 'setSiteTarget': {
      const current = a.siteTargetTexts[action.siteId] ?? EMPTY_SITE_TARGET;
      return applyAnswerChange(state, { siteTargetTexts: { ...a.siteTargetTexts, [action.siteId]: { ...current, [action.field]: action.text } } }, action.type);
    }
    case 'setAllSiteTargets': {
      const next = { ...a.siteTargetTexts };
      for (const siteId of resolveSiteScope(a.sites)) next[siteId] = { ...(next[siteId] ?? EMPTY_SITE_TARGET), [action.field]: action.text };
      return applyAnswerChange(state, { siteTargetTexts: next }, action.type);
    }
    case 'setRequirementKind':
      return applyAnswerChange(state, { requirementKind: action.kind }, action.type);
    case 'setRequirementPercent':
      return applyAnswerChange(state, { requirementPercent: action.text }, action.type);
    case 'setPurpose':
      return applyAnswerChange(state, { purpose: action.text.slice(0, PURPOSE_MAX) }, action.type);
    case 'setErrors':
      return { ...state, errors: action.errors };
    case 'goToStep':
      return { ...state, current: action.step, errors: {} };
    case 'next': {
      const errors = validateStep(state.current, a);
      if (Object.keys(errors).length) return { ...state, errors };
      const steps = getVisibleSteps(a);
      const i = steps.findIndex(s => s.id === state.current);
      return { ...state, current: steps[Math.min(i + 1, steps.length - 1)].id, errors: {} };
    }
    case 'back': {
      const steps = getVisibleSteps(a);
      const i = steps.findIndex(s => s.id === state.current);
      return { ...state, current: steps[Math.max(i - 1, 0)].id, errors: {} };
    }
  }
}

/** Unsaved changes: answers differ from those the setup opened with. */
export function isDirty(state: SetupState): boolean {
  return JSON.stringify(state.answers) !== JSON.stringify(state.initial);
}

export type StepStatus = 'current' | 'complete' | 'review' | 'todo' | 'skipped';

/** How each step shows in the rail; completed and flagged steps are clickable. */
export function getStepStatus(step: SetupStepId, state: SetupState): StepStatus {
  if (isStepSkipped(step, state.answers)) return 'skipped';
  if (step === state.current) return 'current';
  if (state.review[step]) return 'review';
  return isStepComplete(step, state.answers) ? 'complete' : 'todo';
}
