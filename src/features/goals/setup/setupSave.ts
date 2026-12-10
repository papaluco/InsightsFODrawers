/**
 * Builds the Goal records the guided setup saves (NXT-78516, BRD §8). PROTOTYPE: the results of a new goal are
 * an empty "No results yet" state; an edited goal keeps its existing results (they aren't recalculated here, see
 * feature-notes "Known prototype gaps"). The service stores the records in memory for the session.
 */

import { addDays, getWeekday, type IsoDate } from '../../../utils/dateOnly';
import { DEMO_TODAY } from '../data/goalsCalendar';
import type { Goal, GoalDefinition, GoalProgress, GoalResults, GoalState, HistoryEntry } from '../types';
import { GOAL_STATE_LABELS } from '../ui/goalList';
import { buildGoalStatement } from '../ui/goalStatement';
import { getCalendarIntervals } from './setupCalendar';
import { buildDefinition, classifyEdit, getDraftMissingLabels, type AnswerChange } from './setupReview';
import type { SetupAnswers } from './setupState';

/** The signed-in user in the prototype (MOCK_CURRENT_USER is "Demo Admin"). */
export const SETUP_ACTOR = 'Demo Admin';

/** The last weekday on or before a date (results are expected after an interval's last school day). */
function lastWeekday(date: IsoDate): IsoDate {
  const wd = getWeekday(date);
  return wd === 0 ? addDays(date, -2) : wd === 6 ? addDays(date, -1) : date;
}

/**
 * When the first results are expected: the end of the first interval that hasn't ended (weekly: "after Dec 11"),
 * or the end of the measurement window, or the endpoint.
 */
export function getFirstResultsExpected(d: GoalDefinition, today: IsoDate = DEMO_TODAY): IsoDate | null {
  if (!d.dates || !d.pattern) return null;
  if (d.pattern.kind === 'final') return d.pattern.timing.kind === 'endpoint' ? d.pattern.timing.date : d.pattern.timing.end;
  const intervals = getCalendarIntervals(d.pattern.cadence, d.dates.start, d.dates.end, d.schoolYear);
  const first = intervals.find(i => i.end >= today) ?? intervals[intervals.length - 1];
  return first ? lastWeekday(first.end) : null;
}

/**
 * Activated goals: Scheduled before the start date, otherwise Active. A goal that already ended stays Active
 * while its results are evaluated (the engine then sets the outcome; see feature-notes "Known prototype gaps").
 */
export function stateOnActivation(d: GoalDefinition, today: IsoDate = DEMO_TODAY): GoalState {
  return d.dates && d.dates.start > today ? 'scheduled' : 'active';
}

/** The end of the goal's first interval, or of its measurement window (or the endpoint date). */
function firstResultDate(d: GoalDefinition): IsoDate | null {
  if (!d.dates || !d.pattern) return null;
  if (d.pattern.kind === 'final') return d.pattern.timing.kind === 'endpoint' ? d.pattern.timing.date : d.pattern.timing.end;
  return getCalendarIntervals(d.pattern.cadence, d.dates.start, d.dates.end, d.schoolYear)[0]?.end ?? null;
}

/**
 * What an activated goal shows before the engine has run (Phase 9 review, BRD §6.1, §8.2):
 *  - "No results yet · First results expected after …" while the first interval or window hasn't finished;
 *  - "Evaluating results since <start>…" for a backdated goal whose first interval or window has finished;
 *  - "Evaluating results…" for a goal that ended before it was activated.
 */
export function getActivatedProgress(d: GoalDefinition, today: IsoDate = DEMO_TODAY): GoalProgress {
  const first = firstResultDate(d);
  if (d.dates && first && first < today) return { variant: 'evaluating', since: d.dates.start, ended: d.dates.end < today };
  return { variant: 'noResults', expectedAfter: getFirstResultsExpected(d, today) };
}

/**
 * The neutral observation and trend sentence that go with an activated goal's first state. Evaluating goals explain
 * why in the drawer's Summary, so these don't repeat it.
 */
function activatedNote(p: GoalProgress): string {
  return p.variant === 'evaluating' ? "Results will appear once they're evaluated." : 'Results will appear as data is recorded.';
}

function emptyResults(d: GoalDefinition, activated: boolean, missing: string[], history: HistoryEntry[]): GoalResults {
  const multiSite = d.sites.siteIds.length > 1;
  const progress: GoalProgress = activated ? getActivatedProgress(d) : { variant: 'draft', missing };
  const note = activatedNote(progress);
  return {
    // Running and nothing recorded yet: "Not measured yet". A goal that ended before activation is Evaluating (no health).
    health: activated && !(progress.variant === 'evaluating' && progress.ended) ? 'notMeasured' : null,
    progress,
    intervals: null,
    siteSeries: null,
    siteBreakdown: multiSite ? { kind: 'notYetAvailable', reason: activated ? 'Available once results are recorded.' : 'Available once the goal is active.' } : null,
    trend: activated ? { points: [], label: 'notEnoughData', direction: null, sentence: note, isContextOnly: false } : null,
    observations: activated ? [{ tone: 'neutral', text: note }] : [],
    history,
    dataRefreshedAt: null,
  };
}

const entry = (at: string, action: HistoryEntry['action'], changes: HistoryEntry['changes'] = [], note: string | null = null): HistoryEntry => ({
  at,
  actor: SETUP_ACTOR,
  action,
  changes,
  note,
  relatedGoalId: null,
});

/** A new goal from the setup: a Draft, or activated (Created + Activated in history). The service assigns the id. */
export function buildNewGoal(a: SetupAnswers, activate: boolean, now: string): Goal {
  const definition = buildDefinition(a);
  if (!definition) throw new Error('Choose what to measure before saving.');
  const state: GoalState = activate ? stateOnActivation(definition) : 'draft';
  const history = [entry(now, 'Created')];
  if (activate) history.unshift(entry(now, 'Activated', [{ field: 'Status', from: 'Draft', to: GOAL_STATE_LABELS[state] }]));
  return {
    id: '',
    state,
    definition,
    isRevised: false,
    originalDefinition: null,
    cancellation: null,
    clonedFromGoalId: null,
    results: emptyResults(definition, activate, getDraftMissingLabels(a), history),
  };
}

/**
 * A copy (Clone, NXT-78518 §12): a new goal whose history starts with "Cloned from <source>" (linking to it), plus
 * Activated when activated. Results, Revised, history and cancellation are never copied.
 */
export function buildClonedGoal(source: Goal, a: SetupAnswers, activate: boolean, now: string): Goal {
  const goal = buildNewGoal(a, activate, now);
  const cloned: HistoryEntry = { ...entry(now, 'Cloned from', [], buildGoalStatement(source.definition)), relatedGoalId: source.id };
  const history = goal.results.history.map(h => (h.action === 'Created' ? cloned : h));
  return { ...goal, clonedFromGoalId: source.id, results: { ...goal.results, history } };
}

/** A Draft saved again (Edited) or activated from Continue setup. */
export function buildUpdatedDraft(draft: Goal, a: SetupAnswers, activate: boolean, now: string): Goal {
  const definition = buildDefinition(a);
  if (!definition) throw new Error('Choose what to measure before saving.');
  const state: GoalState = activate ? stateOnActivation(definition) : 'draft';
  const added = activate ? entry(now, 'Activated', [{ field: 'Status', from: 'Draft', to: GOAL_STATE_LABELS[state] }]) : entry(now, 'Edited', [], 'Draft updated.');
  return { ...draft, state, definition, results: emptyResults(definition, activate, getDraftMissingLabels(a), [added, ...draft.results.history]) };
}

/**
 * An edit of a Scheduled or Active goal (§8.3). A material change is a revision: the original definition is kept
 * (the first one, if revised before), the goal shows Revised, and history gets a Revised entry with old → new values.
 * A purpose-only change is an Edited entry. Results are kept as they are (prototype; see feature-notes).
 */
export function buildEditedGoal(original: Goal, a: SetupAnswers, now: string): { goal: Goal; kind: 'revision' | 'purpose' | 'none'; changes: AnswerChange[] } {
  const definition = buildDefinition(a);
  if (!definition) throw new Error('Choose what to measure before saving.');
  const { kind, material, purpose } = classifyEdit(original.definition, definition);
  if (kind === 'none') return { goal: original, kind, changes: [] };
  if (kind === 'purpose' && purpose) {
    return {
      goal: { ...original, definition, results: { ...original.results, history: [entry(now, 'Edited', [{ field: 'Purpose', from: purpose.from, to: purpose.to }]), ...original.results.history] } },
      kind,
      changes: [purpose],
    };
  }
  const revised = entry(
    now,
    'Revised',
    material.map(c => ({ field: c.field, from: c.from, to: c.to })),
    'Results, including completed intervals, are recalculated using the revised definition.',
  );
  const extra = purpose ? [{ field: 'Purpose', from: purpose.from, to: purpose.to }] : [];
  revised.changes.push(...extra);
  return {
    goal: {
      ...original,
      definition,
      isRevised: true,
      originalDefinition: original.originalDefinition ?? original.definition,
      results: { ...original.results, history: [revised, ...original.results.history] },
    },
    kind,
    changes: [...material, ...(purpose ? [purpose] : [])],
  };
}

/** Local timestamp for history entries: today's demo date with the current clock time. */
export function nowStamp(clock: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${DEMO_TODAY}T${pad(clock.getHours())}:${pad(clock.getMinutes())}:${pad(clock.getSeconds())}`;
}
