/**
 * Step 8 (purpose and review) and saving rules for the guided setup (NXT-78516, BRD §5.1, §8.2, §8.3). Pure:
 * the definition the answers describe, what is missing to activate, how the goal will be evaluated, what
 * activating does, and whether an edit is a revision.
 */

import { diffDays, type IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY } from '../data/goalsCalendar';
import type { Goal, GoalDefinition } from '../types';
import { cadenceNoun, formatGoalDate, formatGoalRange, formatGoalTarget } from '../ui/goalFormat';
import { getDefinitionAnswers } from '../ui/goalDetailsView';
import { formatTargetSummary, getSiteTargets as getDefinitionSiteTargets, listSiteTargets, statementTargetValue } from '../ui/goalTargets';
import { perIntervalSuffix } from '../ui/goalCardView';
import { previewCadence } from './setupCalendar';
import { getMeasureFor } from './setupMeasures';
import {
  getEffectiveBaseline,
  getGoalSites,
  getSiteTargets,
  getSuccessRequirement,
  getTarget,
  getVisibleSteps,
  isStepComplete,
  resolveDates,
  resolvePattern,
  siteCount,
  type SetupAnswers,
  type SetupStepId,
} from './setupState';

/** The definition the answers describe; null until there is at least a KPI with its measure. */
export function buildDefinition(a: SetupAnswers): GoalDefinition | null {
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  if (!a.kpi || !measure) return null;
  const sites = getGoalSites(a.sites) ?? { selection: [], siteIds: [], label: 'No sites yet' };
  return {
    schoolYear: a.schoolYear,
    kpi: a.kpi,
    measure,
    target: getTarget(a),
    // Individual goals: each site's own target (Phase 10 review).
    siteTargets: getSiteTargets(a),
    pattern: resolvePattern(a),
    sites,
    scope: sites.siteIds.length > 1 ? a.scope : null,
    dates: resolveDates(a),
    purpose: a.purpose.trim() || null,
    baseline: getEffectiveBaseline(a),
  };
}

// ─── Activation ───────────────────────────────────────────────────────────────

const MISSING_LABELS: Record<SetupStepId, string> = {
  measure: 'What to measure',
  sites: 'Sites',
  scope: 'How the sites are measured',
  dates: 'Dates',
  pattern: 'How success is measured',
  target: 'Target',
  requirement: 'Success requirement',
  review: 'Purpose (required to activate)',
};

/** What must be answered before activating, in step order, with the step to jump to (§8.2). */
export function getMissingForActivation(a: SetupAnswers): Array<{ step: SetupStepId; label: string }> {
  return getVisibleSteps(a)
    // The success requirement follows from the pattern: until one is chosen, "How success is measured" covers it.
    .filter(s => !(s.id === 'requirement' && a.patternKind === null))
    .filter(s => !isStepComplete(s.id, a))
    .map(s => ({ step: s.id, label: MISSING_LABELS[s.id] }));
}

/** The Draft card's "Missing: …" labels (without the activation note). */
export function getDraftMissingLabels(a: SetupAnswers): string[] {
  return getMissingForActivation(a).map(m => (m.step === 'review' ? 'Purpose' : m.step === 'pattern' ? 'Measurement pattern' : MISSING_LABELS[m.step]));
}

/**
 * The activation line (§8.2): Active now, Scheduled with its start, or already ended. A goal whose dates have
 * passed is evaluated as soon as it's activated.
 */
export function getActivationOutcome(a: SetupAnswers, today: IsoDate = DEMO_TODAY): string | null {
  const dates = resolveDates(a);
  if (!dates) return null;
  if (dates.end < today) return "This goal has already ended. It will be evaluated as soon as it's activated.";
  if (dates.start > today) {
    const days = diffDays(today, dates.start);
    return `This goal will be Scheduled and start ${formatGoalDate(dates.start)} (in ${days} ${days === 1 ? 'day' : 'days'}).`;
  }
  return 'Activating makes this goal Active now.';
}

/** "How it will be evaluated": 2–4 plain bullets from the answers. */
export function getEvaluationBullets(a: SetupAnswers): string[] {
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const target = getTarget(a);
  const pattern = resolvePattern(a);
  const dates = resolveDates(a);
  if (!measure || !target || !pattern) return [];
  const siteTargets = getSiteTargets(a);
  const perSite = siteTargets ? statementTargetValue({ target, measure, scope: 'individual', siteTargets }) : null;
  const targetText = perSite
    ? `that site's target (${target.kind === 'atLeast' ? 'at least ' : target.kind === 'atMost' ? 'at most ' : 'within '}${perSite.replace(/ by site$/, '')})`
    : target.kind === 'range'
      ? target.min !== null && target.max !== null
        ? `the ${formatGoalRange(target.min, target.max, measure.unit)} band`
        : 'the target band'
      : target.value !== null
        ? `${target.kind === 'atLeast' ? 'at least' : 'at most'} ${formatGoalTarget(target.value, measure.unit)}`
        : 'the target';
  const bullets: string[] = [];
  const individual = siteCount(a) > 1 && a.scope === 'individual';
  if (pattern.kind === 'recurring') {
    const noun = cadenceNoun(pattern.cadence);
    const total = measure.aggregation === 'total';
    bullets.push(`Each ${perSite ? `site's ${noun}` : noun} is checked against ${targetText}${total && target.kind !== 'range' ? ` per ${noun}` : ''}.`);
    const preview = dates ? previewCadence(pattern.cadence, dates.start, dates.end, a.schoolYear, total) : null;
    const parts: string[] = [];
    if (total && preview?.short) parts.push(`short ${noun}s use prorated targets`);
    if (preview?.excluded) parts.push(`${noun}s with no operating days don't count`);
    if (parts.length) bullets.push(`${parts[0].charAt(0).toUpperCase()}${parts.join('; ').slice(1)}.`);
    bullets.push(`${noun.charAt(0).toUpperCase()}${noun.slice(1)}s missing data show Awaiting Data and don't count as met or missed.`);
    const req = getSuccessRequirement(a);
    const reqText = req.kind === 'everyInterval' ? `every ${noun}` : `at least ${req.percent}% of ${noun}s`;
    bullets.push(individual ? `Every site must meet ${perSite ? 'its' : 'the'} target in ${reqText} for the goal to be achieved.` : `The goal is achieved if ${reqText} meet the target.`);
  } else {
    const when = pattern.timing.kind === 'endpoint' ? `on ${formatGoalDate(pattern.timing.date)}` : 'at the end of the measurement window';
    bullets.push(`${perSite ? 'Each site is' : 'One result is'} measured ${when} and compared with ${targetText}.`);
    if (measure.aggregation === 'total' && pattern.timing.kind === 'window') bullets.push('Totals add up across the window.');
    if (individual) bullets.push(`Every site must meet ${perSite ? 'its' : 'the'} target for the goal to be achieved.`);
    else if (siteCount(a) > 1) bullets.push('The sites are measured together, using their combined volumes.');
  }
  return bullets.slice(0, 4);
}

/** Which step each Definition question belongs to, for the Review's "Change" links. */
export const STEP_FOR_QUESTION: Record<string, SetupStepId> = {
  'What are you measuring?': 'measure',
  'Which sites?': 'sites',
  'How should the sites be measured?': 'scope',
  'When does the goal run?': 'dates',
  'How is success measured?': 'pattern',
  "What's the target?": 'target',
  'How often must it be met?': 'requirement',
  "What's the starting point?": 'target',
  'Why is this goal important?': 'review',
};

// ─── Edits and revisions (§8.3) ───────────────────────────────────────────────

export interface AnswerChange {
  question: string;
  /** Short field name for dialogs and history ("Target"). */
  field: string;
  from: string;
  to: string;
}

const FIELD_NAMES: Record<string, string> = {
  'What are you measuring?': 'Measure',
  'Which sites?': 'Sites',
  'How should the sites be measured?': 'Scope',
  'When does the goal run?': 'Dates',
  'How is success measured?': 'Measurement',
  "What's the target?": 'Target',
  'How often must it be met?': 'Success requirement',
  "What's the starting point?": 'Baseline',
  'Why is this goal important?': 'Purpose',
};

/** The answers that differ between two definitions, in Definition order. */
export function getAnswerChanges(before: GoalDefinition, after: GoalDefinition): AnswerChange[] {
  const asGoal = (definition: GoalDefinition) => ({ definition }) as Goal;
  const was = getDefinitionAnswers(asGoal(before));
  const now = getDefinitionAnswers(asGoal(after));
  const questions = [...new Set([...was.map(x => x.question), ...now.map(x => x.question)])];
  const changes = questions
    .map(q => ({ q, b: was.find(x => x.question === q)?.answer ?? 'Not set', n: now.find(x => x.question === q)?.answer ?? 'Not set' }))
    .filter(({ b, n }) => b !== n)
    .map(({ q, b, n }) => ({ question: q, field: FIELD_NAMES[q] ?? q, from: b, to: n }));
  // Per-site targets (Phase 10 review): a change to one site's target is listed for that site, even when the
  // summary ("At least 58–62%, by site") reads the same.
  const beforeSites = getDefinitionSiteTargets(before);
  const afterSites = getDefinitionSiteTargets(after);
  if (beforeSites || afterSites) {
    const suffixB = perIntervalSuffix(asGoal(before));
    const suffixA = perIntervalSuffix(asGoal(after));
    const listB = beforeSites ? listSiteTargets(before, suffixB) : null;
    const listA = afterSites ? listSiteTargets(after, suffixA) : null;
    if (listB && listA) {
      const perSite: AnswerChange[] = [];
      for (const s of listA) {
        const prev = listB.find(x => x.siteId === s.siteId);
        if (prev && prev.text !== s.text) perSite.push({ question: "What's the target?", field: `Target (${s.name})`, from: prev.text, to: s.text });
      }
      if (perSite.length) {
        const i = changes.findIndex(c => c.question === "What's the target?");
        if (i >= 0) changes.splice(i, 1, ...perSite);
        else changes.push(...perSite);
      }
    } else {
      const i = changes.findIndex(c => c.question === "What's the target?");
      const from = formatTargetSummary(before, suffixB);
      const to = formatTargetSummary(after, suffixA);
      if (i < 0 && from !== to) changes.push({ question: "What's the target?", field: 'Target', from, to });
    }
  }
  return changes;
}

/**
 * §8.3: changing what's measured, sites, scope, dates, baseline, target, pattern or success requirement is a
 * revision. A purpose-only change is logged as an edit and doesn't mark the goal Revised.
 */
export function classifyEdit(before: GoalDefinition, after: GoalDefinition): { kind: 'revision' | 'purpose' | 'none'; material: AnswerChange[]; purpose: AnswerChange | null } {
  const changes = getAnswerChanges(before, after);
  const purpose = changes.find(c => c.field === 'Purpose') ?? null;
  const material = changes.filter(c => c.field !== 'Purpose');
  return { kind: material.length ? 'revision' : purpose ? 'purpose' : 'none', material, purpose };
}
