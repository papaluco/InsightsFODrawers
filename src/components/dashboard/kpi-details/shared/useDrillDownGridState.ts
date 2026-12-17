import { useState } from "react";

interface UseDrillDownGridStateOptions<T> {
  /** 0 = district view, > 0 = drilled into a single school */
  siteId: number;
  /** Reads the district grid state that is about to be replaced. */
  capture: () => T;
  /** Clears the grid state for the single-school view. */
  reset: () => void;
  /** Puts the captured district grid state back. */
  restore: (captured: T) => void;
}

interface DrillDownNav<T> {
  siteId: number;
  captured: T | null;
}

/**
 * Preserves a KPI drawer's district grid state (page, page size, search, filters)
 * across a drill-into-a-school-and-come-back round trip.
 *
 * The single-school view can't reuse the district state — page 2 of a one-row result
 * renders empty — so it has to be cleared on the way in. This captures it first and
 * restores it on the way out, so "back" returns to the page the user left instead of
 * page 1. Paired with useFetchedResponses, the restored view renders without a refetch.
 *
 * The transition runs during render rather than in an effect: React re-renders
 * immediately with the adjusted state, so the fetch effect only ever sees the final
 * values and never fires a request for the state being replaced.
 *
 * Both the previous siteId and the captured state live in useState, NOT a ref. Under
 * StrictMode React invokes render twice and commits the second pass, so a ref mutated
 * here would leave the second invocation reading already-consumed state, taking a
 * different branch, and dropping the restore. Reading only state keeps both
 * invocations identical and the render pure.
 */
export function useDrillDownGridState<T>({
  siteId,
  capture,
  reset,
  restore,
}: UseDrillDownGridStateOptions<T>): void {
  const [nav, setNav] = useState<DrillDownNav<T>>({ siteId, captured: null });

  if (nav.siteId !== siteId) {
    if (siteId > 0 && nav.siteId === 0) {
      setNav({ siteId, captured: capture() });
      reset();
    } else if (siteId === 0 && nav.captured !== null) {
      restore(nav.captured);
      setNav({ siteId, captured: null });
    } else {
      // School-to-school, or back out with nothing captured — nothing to move.
      setNav({ siteId, captured: nav.captured });
    }
  }
}
