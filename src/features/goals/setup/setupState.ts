/**
 * Guided setup state (NXT-78516, BRD §4.3, §5–7). A pure reducer: answers, the current step, validation errors,
 * and steps flagged for review after an earlier change invalidated them. Components dispatch actions and render
 * what the selectors return. Steps 6–8 (baseline and target, success requirement, purpose and review) are
 * placeholders in this phase; their answers are carried so Continue setup and invalidation already handle them.
 */

import { ALL_SITES_ID, DEMO_SITES, getSiteById, getSiteIdsForType, resolveSiteScope, type SiteSelection } from '../../../data/siteRegistry';
import type { IsoDate } from '../../../utils/dateOnly';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import { CURRENT_SCHOOL_YEAR, DEMO_TODAY, getGoalsSchoolYear } from '../data/goalsCalendar';
import type { Cadence, Goal, GoalDates, GoalScope, GoalSites, MeasurementPattern, SchoolYear, SuccessRequirement, TargetCondition } from '../types';
import { cadenceNoun, formatGoalDate, formatGoalDateRange } from '../ui/goalFormat';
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

// ─── Steps ────────────────────────────────────────────────────────────────────

export type SetupStepId = 'measure' | 'sites' | 'scope' | 'dates' | 'pattern' | 'target' | 'requirement' | 'review';

export interface SetupStep {
  id: SetupStepId;
  number: number;
  title: string;
  question: string;
  /** Built in a later phase. */
  placeholder: boolean;
}

export const SETUP_STEPS: readonly SetupStep[] = [
  { id: 'measure', number: 1, title: 'Measure', question: 'What do you want to measure?', placeholder: false },
  { id: 'sites', number: 2, title: 'Sites', question: 'Which sites does this goal cover?', placeholder: false },
  {
    id: 'scope',
    number: 3,
    title: 'Site scope',
    // BRD §5.4 wording, with sites instead of schools.
    question: 'Should each site meet the target individually, or should the selected sites meet it together?',
    placeholder: false,
  },
  { id: 'dates', number: 4, title: 'Dates', question: 'When does this goal run?', placeholder: false },
  { id: 'pattern', number: 5, title: "How it's measured", question: 'How should success be measured?', placeholder: false },
  { id: 'target', number: 6, title: 'Baseline & target', question: 'What is the starting point, and what is the target?', placeholder: true },
  { id: 'requirement', number: 7, title: 'Success requirement', question: 'How often must the target be met?', placeholder: true },
  { id: 'review', number: 8, title: 'Purpose & review', question: 'Why is this goal important?', placeholder: true },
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
  // Steps 6–8 (later phase); carried so Continue setup and invalidation work now.
  target: TargetCondition | null;
  successRequirement: SuccessRequirement | null;
  purpose: string | null;
}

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
    target: null,
    successRequirement: null,
    purpose: null,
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

/** The measurement pattern the answers resolve to (success requirement comes in step 7; until then "every interval"). */
export function resolvePattern(a: SetupAnswers): MeasurementPattern | null {
  if (a.patternKind === 'recurring') {
    return a.cadence ? { kind: 'recurring', cadence: a.cadence, successRequirement: a.successRequirement ?? { kind: 'everyInterval' } } : null;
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

/** Input for the growing goal statement (the existing builder handles partial answers). */
export function toStatementInput(a: SetupAnswers): GoalStatementInput {
  const sites = getGoalSites(a.sites);
  return {
    kpi: a.kpi,
    measure: getMeasureFor(a.kpi, a.wasteUnit),
    target: a.target,
    pattern: resolvePattern(a),
    sites,
    scope: sites && sites.siteIds.length > 1 ? a.scope : null,
    dates: resolveDates(a),
    baseline: null,
  };
}

// ─── Validation ───────────────────────────────────────────────────────────────

export type SetupErrors = Partial<Record<'kpi' | 'wasteUnit' | 'sites' | 'scope' | 'dates' | 'customStart' | 'customEnd' | 'patternKind' | 'cadence' | 'finalWindow' | 'window', string>>;

/** Inline errors for a step; empty when it can move on. Steps 6–8 are placeholders and never block. */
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
  }
  return e;
}

/** Whether a step has a valid answer. Site scope counts as done when there's one site (the step is skipped). */
export function isStepComplete(step: SetupStepId, a: SetupAnswers): boolean {
  switch (step) {
    case 'scope':
      return siteCount(a) <= 1 || a.scope !== null;
    case 'target':
      return a.target !== null && (a.target.kind === 'range' ? a.target.min !== null && a.target.max !== null : a.target.value !== null);
    case 'requirement':
      return a.patternKind === 'final' || a.successRequirement !== null;
    case 'review':
      return !!a.purpose;
    default:
      return Object.keys(validateStep(step, a)).length === 0;
  }
}

/** Site scope is skipped (not shown as a step to answer) when only one site is selected (§5.4). */
export function isStepSkipped(step: SetupStepId, a: SetupAnswers): boolean {
  return step === 'scope' && siteCount(a) <= 1;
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
    case 'requirement':
      // Final results have no per-interval requirement (§7.1).
      return a.patternKind === 'final' ? 'Not needed for a final result' : null;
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
};

/** Faint hint after the statement for the next missing piece. */
export function getStatementHint(a: SetupAnswers): string | null {
  const next = getVisibleSteps(a).find(s => !isStepComplete(s.id, a));
  return next ? (HINTS[next.id] ?? null) : null;
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

export interface SetupState {
  mode: 'new' | 'continue';
  /** The Draft being continued. */
  goalId: string | null;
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
  | { type: 'goToStep'; step: SetupStepId }
  | { type: 'next' }
  | { type: 'back' };

export function createSetupState(goal: Goal | null = null, schoolYear: SchoolYear = CURRENT_SCHOOL_YEAR): SetupState {
  const answers = goal ? answersFromGoal(goal) : emptyAnswers(schoolYear);
  return {
    mode: goal ? 'continue' : 'new',
    goalId: goal?.id ?? null,
    answers,
    initial: answers,
    current: goal ? getFirstIncompleteStep(answers) : 'measure',
    errors: {},
    review: {},
  };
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
    a.successRequirement = d.pattern.successRequirement;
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
  a.target = d.target;
  a.purpose = d.purpose;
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
  if (a.target && before && (!after || after.unit !== before.unit || after.aggregation !== before.aggregation)) {
    a.target = null;
    review.target = 'Your measure change cleared the target. Set a new one.';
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
