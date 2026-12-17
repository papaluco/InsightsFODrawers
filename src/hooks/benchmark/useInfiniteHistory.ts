import { useState, useCallback, useEffect } from 'react';
import { getBenchMarkHistory } from '../../lib/api';
import { storage } from '../../lib/storage';
import { transformHistoryResponse } from '../../utility/utility';

interface UseInfiniteHistoryReturn<BenchMarkHistoryEntry> {
  data: BenchMarkHistoryEntry[];
  isInitialLoading: boolean;
  isFetchingMore: boolean;
  page: number;
  pageSize: number;
  totalCount: number;
  hasMore: boolean;
  loadMore: () => void;
  reset: () => void;
}

export const useInfiniteHistory = <BenchMarkHistoryEntry>(
  selectedYear: number,
  pageSize: number = 10,
  isHistoryEnabled: boolean,
): UseInfiniteHistoryReturn<BenchMarkHistoryEntry> => {
  const [data, setData] = useState<BenchMarkHistoryEntry[]>([]);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [isInitialLoading, setIsInitialLoading] = useState(false);
  const [isFetchingMore, setIsFetchingMore] = useState(false);

  const hasMore = data.length < totalCount;

  const fetchPage = useCallback(
    async (pageNumber: number, append: boolean) => {
      try {
        if (pageNumber === 1) {
          setIsInitialLoading(true);
        } else {
          setIsFetchingMore(true);
        }

        const response = await getBenchMarkHistory(
          Number(storage.get('regionId')),
          selectedYear || 0,
          pageNumber,
          pageSize,
          '',
          isHistoryEnabled,
        );

        const transformed = transformHistoryResponse(
          response,
        ) as BenchMarkHistoryEntry[];

        setTotalCount(response.totalCount);

        setData(prev => (append ? [...prev, ...transformed] : transformed));
      } catch (error) {
        console.error('Error fetching history:', error);
      } finally {
        setIsInitialLoading(false);
        setIsFetchingMore(false);
      }
    },
    [isHistoryEnabled, pageSize, selectedYear],
  );

  // Initial load
  useEffect(() => {
    setPage(1);
    fetchPage(1, false);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!hasMore || isFetchingMore) return;

    const nextPage = page + 1;
    setPage(nextPage);
    fetchPage(nextPage, true);
  }, [page, hasMore, isFetchingMore, fetchPage]);

  const reset = useCallback(() => {
    setPage(1);
    setData([]);
    setTotalCount(0);
  }, []);

  return {
    data,
    isInitialLoading,
    isFetchingMore,
    page,
    pageSize,
    totalCount,
    hasMore,
    loadMore,
    reset,
  };
};
