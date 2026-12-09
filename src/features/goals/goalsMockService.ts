/**
 * Goals data service (NXT-78505, NXT-78517). The only way the Goals UI reads data.
 *
 * PRODUCTION NOTE: replace this file with real API calls that return the same shapes
 * (types.ts). The prototype resolves mock data after a short fake delay so the UI can
 * show its loading state.
 */

import { MOCK_GOALS } from './data/mockGoals';
import type { Goal, SchoolYear } from './types';

/** Fake network delay, long enough to see skeleton cards. */
const MOCK_DELAY_MS = 600;
/** Fake save delay, long enough to see buttons disabled while saving. */
const SAVE_DELAY_MS = 350;

/**
 * PROTOTYPE-ONLY demo control (spec §2.2): forces the page's error or empty state so all
 * four page states can be shown. 'normal' returns the real mock data. Not part of the
 * production contract; production has no equivalent argument.
 */
export type SimulatedGoalsState = 'normal' | 'error' | 'empty';

export interface GoalsRequestOptions {
  /** PROTOTYPE ONLY. See SimulatedGoalsState. */
  simulateState?: SimulatedGoalsState;
  /** Override the fake delay (tests pass 0). */
  delayMs?: number;
}

export class GoalsServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoalsServiceError';
  }
}

function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Copies so callers can't change the mock catalog. */
function copy<T>(value: T): T {
  return structuredClone(value);
}

/**
 * PROTOTYPE ONLY: goals created or edited in the guided setup are kept in memory for the session, on top of the
 * mock catalog. Everything resets on reload. Production saves through the Goals API.
 */
let sessionGoals: Goal[] | null = null;
const store = (): Goal[] => (sessionGoals ??= copy([...MOCK_GOALS]));

/** PROTOTYPE ONLY (tests): back to the mock catalog. */
export function resetGoalsStore(): void {
  sessionGoals = null;
}

/** All goals for a school year (start year: SY 2026–27 → 2026), in catalog order, then goals created this session. */
export async function getGoals(schoolYear: SchoolYear, options: GoalsRequestOptions = {}): Promise<Goal[]> {
  await wait(options.delayMs ?? MOCK_DELAY_MS);
  if (options.simulateState === 'error') throw new GoalsServiceError('Goals could not be retrieved. (Simulated error)');
  if (options.simulateState === 'empty') return [];
  return copy(store().filter(goal => goal.definition.schoolYear === schoolYear));
}

/** One goal by id; null when it doesn't exist. */
export async function getGoal(id: string, options: GoalsRequestOptions = {}): Promise<Goal | null> {
  await wait(options.delayMs ?? MOCK_DELAY_MS);
  if (options.simulateState === 'error') throw new GoalsServiceError('The goal could not be retrieved. (Simulated error)');
  const goal = store().find(g => g.id === id);
  return goal ? copy(goal) : null;
}

/** Next catalog-style id: G18, G19, … */
function nextId(): string {
  const max = Math.max(...store().map(g => Number(g.id.replace(/\D/g, '')) || 0));
  return `G${max + 1}`;
}

/** Saves a new goal (Draft or activated) and returns it with its id. PROTOTYPE: in memory only. */
export async function createGoal(goal: Goal, options: GoalsRequestOptions = {}): Promise<Goal> {
  await wait(options.delayMs ?? SAVE_DELAY_MS);
  const saved = { ...copy(goal), id: nextId() };
  store().push(saved);
  return copy(saved);
}

/** Replaces a goal (Continue setup, activation, edits and revisions). PROTOTYPE: in memory only. */
export async function updateGoal(goal: Goal, options: GoalsRequestOptions = {}): Promise<Goal> {
  await wait(options.delayMs ?? SAVE_DELAY_MS);
  const goals = store();
  const i = goals.findIndex(g => g.id === goal.id);
  if (i < 0) throw new GoalsServiceError(`Goal ${goal.id} doesn't exist.`);
  goals[i] = copy(goal);
  return copy(goal);
}

/**
 * PROTOTYPE ONLY: extra cards for the Card variants review page: a newly activated goal with no results yet
 * (G4's definition, starting this week).
 */
export function getVariantExamples(): Goal[] {
  const g4 = MOCK_GOALS.find(g => g.id === 'G4');
  if (!g4) return [];
  const example = copy(g4);
  example.id = 'NEW';
  example.definition.dates = { smartDateLabel: 'Custom', start: '2026-12-07', end: '2027-03-26' };
  example.results = {
    progress: { variant: 'noResults', expectedAfter: '2026-12-11' },
    intervals: null,
    siteSeries: null,
    siteBreakdown: null,
    trend: { points: [], label: 'notEnoughData', direction: null, sentence: 'Results will appear as data is recorded.', isContextOnly: false },
    observations: [{ tone: 'neutral', text: 'Results will appear as data is recorded.' }],
    history: [
      { at: '2026-12-09T09:30:00', actor: 'Demo Admin', action: 'Activated', changes: [{ field: 'Status', from: 'Draft', to: 'Active' }], note: null, relatedGoalId: null },
      { at: '2026-12-09T09:30:00', actor: 'Demo Admin', action: 'Created', changes: [], note: null, relatedGoalId: null },
    ],
    dataRefreshedAt: null,
  };
  return [example];
}
