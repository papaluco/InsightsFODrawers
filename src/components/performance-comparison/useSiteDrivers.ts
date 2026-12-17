import { useCallback, useEffect, useMemo, useState } from "react";
import { logger } from "../../lib/logger";
import { buildSiteDriversRequest, fetchSiteDrivers } from "./comparisonApiService";
import type { KpiComparisonRequest } from "./comparisonTypes";
import { mapSiteDrivers, type SiteDriversNoDataSides } from "./siteDriversMapper";
import type { SiteDriversModel } from "./siteDriversTypes";

export interface SiteDriversState {
  /** null while loading, on error, or when the drawer is closed. */
  model: SiteDriversModel | null;
  isLoading: boolean;
  error: string | null;
  /** Sends the current request again (error state Retry). */
  retry: () => void;
}

interface Loaded {
  key: string;
  model: SiteDriversModel | null;
  error: string | null;
}

/**
 * Site Drivers for one KPI under the current comparison (NXT-77212), loaded only while the
 * drawer is open. Same rules as useKpiComparison:
 * - keyed by the request, so a change to either side, a swap, or another KPI refreshes it and
 *   a previous context's sites are never shown under the new one;
 * - a superseded request is aborted and its response ignored.
 * `noDataSides` are the KPI row's No Data sides (NXT-79250), so unmatched zero sites on them
 * read No Data like the row does.
 */
export const useSiteDrivers = (
  comparisonRequest: KpiComparisonRequest | null,
  benchmarkId: number | null,
  noDataSides?: SiteDriversNoDataSides,
): SiteDriversState => {
  const request = useMemo(
    () => (comparisonRequest && benchmarkId !== null ? buildSiteDriversRequest(comparisonRequest, benchmarkId) : null),
    [comparisonRequest, benchmarkId],
  );
  const noDataLeft = noDataSides?.left === true;
  const noDataRight = noDataSides?.right === true;
  // The row's No Data sides are part of the key: the model is mapped with them.
  const key = request ? `${JSON.stringify(request)}|${noDataLeft}|${noDataRight}` : null;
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
    fetchSiteDrivers(request, controller.signal)
      .then((response) => mapSiteDrivers(response, request.benchmarkId, { left: noDataLeft, right: noDataRight }))
      .then(
        (model) => {
          if (isCurrent) setLoaded({ key, model, error: null });
        },
        (error: unknown) => {
          if (!isCurrent) return;
          const message = error instanceof Error ? error.message : String(error);
          logger.warn("Site Drivers unavailable", { benchmarkId: request.benchmarkId, message });
          setLoaded({ key, model: null, error: message });
        },
      );
    return () => {
      isCurrent = false;
      controller.abort();
    };
    // `key` captures the request and the row's No Data sides; `attempt` changes only on Retry.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);

  if (!key) return { model: null, isLoading: false, error: null, retry };
  const isSettled = loaded?.key === key;
  return {
    model: isSettled ? loaded.model : null,
    isLoading: !isSettled,
    error: isSettled ? loaded.error : null,
    retry,
  };
};
