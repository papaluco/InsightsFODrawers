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

/** All goals for a school year (start year: SY 2026–27 → 2026), in catalog order. */
export async function getGoals(schoolYear: SchoolYear, options: GoalsRequestOptions = {}): Promise<Goal[]> {
  await wait(options.delayMs ?? MOCK_DELAY_MS);
  if (options.simulateState === 'error') throw new GoalsServiceError('Goals could not be retrieved. (Simulated error)');
  if (options.simulateState === 'empty') return [];
  return copy(MOCK_GOALS.filter(goal => goal.definition.schoolYear === schoolYear));
}

/** One goal by id; null when it doesn't exist. */
export async function getGoal(id: string, options: GoalsRequestOptions = {}): Promise<Goal | null> {
  await wait(options.delayMs ?? MOCK_DELAY_MS);
  if (options.simulateState === 'error') throw new GoalsServiceError('The goal could not be retrieved. (Simulated error)');
  const goal = MOCK_GOALS.find(g => g.id === id);
  return goal ? copy(goal) : null;
}
