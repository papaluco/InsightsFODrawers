import { useRef } from "react";

/** Most responses held at once — enough to cover a few pages plus the drill-out target. */
const MAX_ENTRIES = 12;

export interface FetchedResponses<T> {
  get: (requestKey: string) => T | undefined;
  set: (requestKey: string, response: T) => void;
}

/**
 * Remembers the responses one KPI detail drawer has already fetched, keyed by the
 * request payload, so revisiting a request it has seen — drilling back out to the
 * district grid, stepping back to a page already viewed — renders from memory instead
 * of going to the API again.
 *
 * This is drawer-lifetime memory, not a cache: it is held in a ref, so it lives and
 * dies with the component instance. Switching KPI cards swaps the child component type
 * and closing the drawer unmounts the panel, either of which drops everything held
 * here. It can never surface another card's data, and reopening a card always fetches
 * fresh.
 *
 * `contextKey` must cover everything outside the drawer that changes the result set
 * (date range, school/site-type filters) but NOT the drilled-into siteId — a change
 * there discards what's held so nothing stale can render.
 */
export function useFetchedResponses<T>(contextKey: string): FetchedResponses<T> {
  const ref = useRef({ contextKey, entries: new Map<string, T>() });

  if (ref.current.contextKey !== contextKey) {
    ref.current = { contextKey, entries: new Map<string, T>() };
  }

  // Stable identity so callers can safely list this as an effect dependency.
  const apiRef = useRef<FetchedResponses<T>>({
    get: (requestKey) => ref.current.entries.get(requestKey),
    set: (requestKey, response) => {
      const { entries } = ref.current;
      // Re-insert so the eviction below is least-recently-written.
      entries.delete(requestKey);
      entries.set(requestKey, response);
      if (entries.size > MAX_ENTRIES) {
        entries.delete(entries.keys().next().value as string);
      }
    },
  });

  return apiRef.current;
}
