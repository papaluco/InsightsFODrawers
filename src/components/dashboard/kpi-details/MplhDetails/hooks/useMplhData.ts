import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { getMplhDetails } from "../../../../../lib/service/dashboard/mplh";
import { storage } from "../../../../../lib/storage";
import { DATE_FORMATS } from "../../../../../constants";
import { MplhDetailsResponse } from "../types";
import { useFetchedResponses } from "../../shared/useFetchedResponses";
import { normalizeFilters } from "../../../../../lib/payloads/KPIDetailsPayload";

export interface IFetchParams {
  dateRange: { start: Date; end: Date };
  siteId: number;
  siteIdList?: number[];
  siteTypeIdList?: number[];
  debouncedSearch: string;
  showNeedsAttentionOnly: boolean;
  pageSize: number;
  pageNumber: number;
  sortColumn: string;
  sortOrder: "asc" | "desc";
}

export interface UseMplhDataResult {
  data: MplhDetailsResponse | undefined;
  loading: boolean;
  isTableLoading: boolean;
  fetchError: string | null;
}

export function useMplhData(params: IFetchParams): UseMplhDataResult {
  const [data, setData] = useState<MplhDetailsResponse | undefined>();
  const [loading, setLoading] = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const {
    dateRange,
    siteId,
    siteIdList,
    siteTypeIdList,
    debouncedSearch,
    showNeedsAttentionOnly,
    pageSize,
    pageNumber,
    sortColumn,
    sortOrder,
  } = params;

  const contextRef = useRef({
    dateRange,
    siteId,
    siteIdList: siteIdList?.length,
    siteTypeIdList: siteTypeIdList?.length,
  });
  const hasInitializedRef = useRef(false);

  // Everything outside the drawer that changes the result set — a change here discards
  // what's been fetched. siteId is deliberately excluded so drilling out can reuse the
  // district response instead of refetching it.
  const fetchedResponses = useFetchedResponses<MplhDetailsResponse>(
    JSON.stringify([
      format(dateRange.start, DATE_FORMATS.API),
      format(dateRange.end, DATE_FORMATS.API),
      siteIdList ?? [],
      siteTypeIdList ?? [],
    ]),
  );

  useEffect(() => {
    const regionId = Number(storage.get("regionId"));
    const userId = Number(storage.get("userId"));
    if (!regionId || !userId) return;

    const isContextChange =
      contextRef.current.dateRange !== dateRange ||
      contextRef.current.siteId !== siteId ||
      contextRef.current.siteIdList !== siteIdList?.length ||
      contextRef.current.siteTypeIdList !== siteTypeIdList?.length;

    if (!hasInitializedRef.current || isContextChange) {
      contextRef.current = {
        dateRange,
        siteId,
        siteIdList: siteIdList?.length,
        siteTypeIdList: siteTypeIdList?.length,
      };
      hasInitializedRef.current = true;
      setLoading(true);
      setIsTableLoading(false);
    } else {
      setIsTableLoading(true);
      setLoading(false);
    }

    setFetchError(null);

    const normalizedFilters = normalizeFilters({
      siteIdList: siteId > 0 ? [siteId] : (siteIdList ?? []),
      siteTypeIdList: siteId > 0 ? [] : (siteTypeIdList ?? []),
    });

    const payload = {
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      regionId,
      userId,
      siteIdList: normalizedFilters.siteIdList,
      siteTypeIdList: normalizedFilters.siteTypeIdList,
      sortColumn,
      sortOrder,
      isNeedsAttention: showNeedsAttentionOnly,
      searchSchoolText: debouncedSearch,
      pageSize,
      pageNumber,
    };
    const requestKey = JSON.stringify(payload);

    // Already fetched this exact request in this drawer — render it without a round trip.
    const alreadyFetched = fetchedResponses.get(requestKey);
    if (alreadyFetched) {
      setData(alreadyFetched);
      setLoading(false);
      setIsTableLoading(false);
      return;
    }

    let cancelled = false;

    getMplhDetails(payload)
      .then((resp) => {
        if (cancelled) return;
        if (resp && !("exceptionMessage" in resp)) {
          setData(resp as MplhDetailsResponse);
          fetchedResponses.set(requestKey, resp as MplhDetailsResponse);
        } else {
          setData(undefined);
          setFetchError("No MPLH data available for this period.");
        }
      })
      .catch(() => {
        if (!cancelled) setFetchError("Failed to load MPLH details.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setIsTableLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    dateRange,
    siteId,
    siteIdList,
    siteTypeIdList,
    debouncedSearch,
    showNeedsAttentionOnly,
    pageSize,
    pageNumber,
    sortColumn,
    sortOrder,
    fetchedResponses,
  ]);

  return { data, loading, isTableLoading, fetchError };
}
