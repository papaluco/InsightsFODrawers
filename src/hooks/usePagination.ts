import { useState, useMemo, useCallback, useEffect } from 'react';
import { BenchmarkItem } from '../types';
import { useStore } from '../store/useStore';

export const usePagination = (data: BenchmarkItem[]) => {
  const [pageSize, setPageSize] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const { selectedYear } = useStore();

  useEffect(() => {
    setPageSize('all');
    setCurrentPage(1);
  }, [selectedYear]);

  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize]);

  const { paginatedData, totalPages } = useMemo(() => {
    if (pageSize === 'all') {
      return {
        paginatedData: data,
        totalPages: 1
      };
    }

    const size = parseInt(pageSize);
    const totalPages = Math.ceil(data.length / size);
    const startIndex = (currentPage - 1) * size;
    const endIndex = startIndex + size;
    const paginatedData = data.slice(startIndex, endIndex);

    return {
      paginatedData,
      totalPages
    };
  }, [data, pageSize, currentPage]);

  const goToNextPage = useCallback(() => {
    if (pageSize !== 'all') {
      const size = parseInt(pageSize);
      const maxPages = Math.ceil(data.length / size);
      setCurrentPage(prev => Math.min(prev + 1, maxPages));
    }
  }, [pageSize, data.length]);

  const goToPreviousPage = useCallback(() => {
    if (pageSize !== 'all') {
      setCurrentPage(prev => Math.max(prev - 1, 1));
    }
  }, [pageSize]);

  const handlePageSizeChange = useCallback((newSize: string) => {
    setPageSize(newSize);
    setCurrentPage(1); // Reset to first page when changing page size
  }, []);

  return {
    pageSize,
    currentPage,
    totalPages,
    paginatedData,
    setPageSize: handlePageSizeChange,
    setCurrentPage,
    goToNextPage,
    goToPreviousPage
  };
};