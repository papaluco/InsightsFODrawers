/**
 * Loads a school year's goals through goalsMockService (NXT-78505, BRD §4.2 page states).
 */

import { useCallback, useEffect, useState } from 'react';
import { GOALS_SCHOOL_YEARS } from '../data/goalsCalendar';
import { getGoals } from '../goalsMockService';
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
  return years.flat().sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

export type GoalsLoadState = { status: 'loading' } | { status: 'ready'; goals: Goal[] } | { status: 'error'; message: string };

export function useGoals(schoolYear: SchoolYear, demoState: DemoPageState): { state: GoalsLoadState; retry: () => void } {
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
  return { state, retry };
}
