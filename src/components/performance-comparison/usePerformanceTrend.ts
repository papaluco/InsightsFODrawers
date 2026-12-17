import { useCallback, useEffect, useMemo, useState } from "react";
import { logger } from "../../lib/logger";
import { buildPerformanceTrendRequest, fetchPerformanceTrend } from "./comparisonApiService";
import type { KpiComparisonRequest } from "./comparisonTypes";
import { mapPerformanceTrend } from "./performanceTrendMapper";
import type { PerformanceTrendResponse } from "./performanceTrendTypes";

export interface PerformanceTrendState {
  /** null while loading, on error, or when no KPI is focused. */
  data: PerformanceTrendResponse | null;
  isLoading: boolean;
  error: string | null;
  /** Sends the current request again (error state Retry). */
  retry: () => void;
}

interface Loaded {
  key: string;
  data: PerformanceTrendResponse | null;
  error: string | null;
}

/**
 * Performance Trend for the focused KPI under the current comparison (NXT-77211). Same lifecycle
 * as useSiteDrivers / useKpiComparison:
 * - keyed by the request, so a change to either side's sites or timeframe, a swap, another KPI, or
 *   another interval refetches, and a previous context's trend is never returned under the new one;
 * - a superseded request is aborted and its response ignored;
 * - success and failure both settle the current key, so loading never sticks after an error.
 *
 * @param comparisonRequest The current KpiComparison request (null until both sides are set).
 * @param benchmarkId The focused KPI; null = no trend requested.
 * @param intervalId An id from the response's `intervalList`; null = the API's default (sent as 0).
 */
export const usePerformanceTrend = (
  comparisonRequest: KpiComparisonRequest | null,
  benchmarkId: number | null,
  intervalId: number | null,
): PerformanceTrendState => {
  const request = useMemo(
    () =>
      comparisonRequest && benchmarkId !== null
        ? buildPerformanceTrendRequest(comparisonRequest, benchmarkId, intervalId)
        : null,
    [comparisonRequest, benchmarkId, intervalId],
  );
  const key = request ? JSON.stringify(request) : null;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // Retry re-sends the same request; clearing the settled result shows loading again.
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setLoaded(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!key || !request) {
      setLoaded(null);
      return;
    }
    let isCurrent = true;
    const controller = new AbortController();
    fetchPerformanceTrend(request, controller.signal)
      .then((response) => mapPerformanceTrend(response, request.benchmarkId))
      .then(
        (data) => {
          if (isCurrent) setLoaded({ key, data, error: null });
        },
        (error: unknown) => {
          if (!isCurrent) return;
          const message = error instanceof Error ? error.message : String(error);
          logger.warn("Performance Trend unavailable", { benchmarkId: request.benchmarkId, message });
          setLoaded({ key, data: null, error: message });
        },
      );
    return () => {
      isCurrent = false;
      controller.abort();
    };
    // `key` captures everything the request depends on; `attempt` changes only on Retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  if (!key) return { data: null, isLoading: false, error: null, retry };
  const isSettled = loaded?.key === key;
  return {
    data: isSettled ? loaded.data : null,
    isLoading: !isSettled,
    error: isSettled ? loaded.error : null,
    retry,
  };
};
