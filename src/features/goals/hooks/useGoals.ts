/**
 * Loads a school year's goals through goalsMockService (NXT-78505, BRD §4.2 page states).
 */

import { useCallback, useEffect, useState } from 'react';
import { GOALS_SCHOOL_YEARS } from '../data/goalsCalendar';
import { getGoals, getVariantExamples } from '../goalsMockService';
import type { Goal, SchoolYear } from '../types';

/**
 * PROTOTYPE ONLY: the page state forced by the bottom-left "Prototype" control.
 * 'loading' never resolves, so the skeleton can be reviewed; 'empty' and 'error' go through
 * goalsMockService's simulateState; 'variants' loads every school year so all card variants can
 * be reviewed side by side. Production has no equivalent.
 */
export type DemoPageState = 'normal' | 'loading' | 'empty' | 'error' | 'variants';

/** PROTOTYPE ONLY: every year's goals, in catalog order (G1–G17), for the Card variants page. */
async function getAllYearsForReview(): Promise<Goal[]> {
  const years = await Promise.all(GOALS_SCHOOL_YEARS.map(y => getGoals(y.schoolYear)));
  // The "No results yet" example (a new goal) is listed last.
  return [...years.flat().sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true })), ...getVariantExamples()];
}

export type GoalsLoadState = { status: 'loading' } | { status: 'ready'; goals: Goal[] } | { status: 'error'; message: string };

export function useGoals(
  schoolYear: SchoolYear,
  demoState: DemoPageState,
): { state: GoalsLoadState; retry: () => void; upsertGoal: (goal: Goal) => void } {
  const [state, setState] = useState<GoalsLoadState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setState({ status: 'loading' });
    if (demoState === 'loading') return;
    let cancelled = false;
    const request = demoState === 'variants' ? getAllYearsForReview() : getGoals(schoolYear, { simulateState: demoState });
    request
      .then(goals => {
        if (!cancelled) setState({ status: 'ready', goals });
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: error instanceof Error ? error.message : 'Unknown error' });
      });
    return () => {
      cancelled = true;
    };
  }, [schoolYear, demoState, attempt]);

  const retry = useCallback(() => setAttempt(a => a + 1), []);
  /** After the setup saves: replace the goal in the list, or add it when it belongs to the year shown. */
  const upsertGoal = useCallback(
    (goal: Goal) =>
      setState(s => {
        if (s.status !== 'ready') return s;
        const i = s.goals.findIndex(g => g.id === goal.id);
        if (i >= 0) return { status: 'ready', goals: s.goals.map(g => (g.id === goal.id ? goal : g)) };
        if (demoState !== 'variants' && goal.definition.schoolYear !== schoolYear) return s;
        return { status: 'ready', goals: [...s.goals, goal] };
      }),
    [schoolYear, demoState],
  );
  return { state, retry, upsertGoal };
}
