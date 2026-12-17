import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { DEFAULT_SCHOOL_PERFORMANCE_SORT, type SortConfig } from '../components/SchoolPerformanceTable.helpers';
import { APP_NAMES, DATE_FORMATS, SCHOOL_PERFORMANCE_GRID_SORTING_V2 } from '../constants';
import { getSchoolPerformance, getSchoolPerformanceMultiSelect, type SchoolPerformanceRequest } from '../lib/service/schoolperformance';
import { fetchSource } from '../lib/service';
import { storage } from '../lib/storage';
import { SchoolPerformance } from '../types';
import { useStore } from '../store/useStore';
import { getSchoolPerformancePayLoad } from '../lib/payloads/KPIDetailsPayload';
import { shouldShowSchoolPerformance } from '../lib/schoolPerformanceGating';
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from '../utility/buildAuthorizedScope';

interface UseSchoolMetricsProps {
  districtId: string;
  selectedSchool: number;
  dateRange: {
    start: Date;
    end: Date;
  };
}

const DEFAULT_PAGE_SIZE = 50;

export const useSchoolMetrics = ({
  districtId,
  selectedSchool,
  dateRange
}: UseSchoolMetricsProps) => {

  const [metrics, setMetrics] = useState<SchoolPerformance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [sortConfig, setSortConfig] = useState<SortConfig>(DEFAULT_SCHOOL_PERFORMANCE_SORT);

  // Ref so getSchoolsPerformanceData can read totalRecords for "All" without adding it to useCallback deps
  const totalRecordsRef = useRef(0);

  const [pagination, setPagination] = useState({
    pageSize: DEFAULT_PAGE_SIZE,
    pageNumber: 1,
    totalRecords: 0,
    selectedTimeframe: '',
  });

  const handlePageChange = (newPageNumber: number) => {
    setPagination((prev) => ({
      ...prev,
      pageNumber: newPageNumber,
    }));
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPagination((prev) => ({
      ...prev,
      pageSize: newPageSize,
      pageNumber: 1, // Reset to the first page when page size changes
    }));
  };

  const handleTotalPageRecords = (totalRecords: number) => {
    totalRecordsRef.current = totalRecords;
    setPagination((prev) => ({
      ...prev,
      totalRecords,
    }));
  };
  const { selectedTimeframe, filters, globalFeatures, setSchoolPerformanceLoading, authorizedSites } = useStore();

  const isRegionLevelSelection = useMemo(() => {
    const siteIdList = filters?.siteIdList ?? [];
    const siteTypeIdList = filters?.siteTypeIdList ?? [];

    return (
      (siteIdList.includes(0) || siteIdList.length === 0) &&      
      siteTypeIdList.length === 0
    );
  }, [filters?.siteIdList, filters?.siteTypeIdList]);

  const isSchoolPerformanceGridSortingV2Enabled = useMemo(
    () =>
      (globalFeatures ?? []).some(
        (f) => f.featureName === SCHOOL_PERFORMANCE_GRID_SORTING_V2 && f.isActive,
      ),
    [globalFeatures],
  );

  const isSchoolCafe = useMemo(
    () => fetchSource() === APP_NAMES.SCHOOL_CAFE,
    [],
  );

  const shouldUseServerSorting =
    isSchoolCafe || isSchoolPerformanceGridSortingV2Enabled;

  const getApiSortColumn = (key: SortConfig['key']) => {
    const sortColumnMap: Record<string, string> = {
      SCHOOL: 'schoolName',
      ECODIS: 'ecoDis',
      MEALS: 'meals',
      MEQS: 'meQs',
      BREAKFAST: 'breakfast',
      LUNCH: 'lunch',
      SNACK: 'snack',
      SUPPER: 'supper',
      REVENUE: 'revenue',
      WASTE: 'waste',
      INVENTORY: 'inventoryValue',
      INVENTORY_TURNOVER_RATE: 'inventoryTurnoverRate',
      PHYSICAL_INVENTORY_DISCREPANCY: 'physicalInvDiscrepancy',
      MPLH: 'mplh',
      PNA: 'pna',
      ENP: 'enp',
      A_LA_CARTE: 'alaCarte',
      REIMBURSABLES: 'reimbursables',
    };

    return sortColumnMap[key] ?? 'schoolName';
  };

  const handleSortChange = (nextSortConfig: SortConfig) => {
    if (!shouldUseServerSorting) {
      return;
    }

    setSortConfig(nextSortConfig);
    setPagination((prev) => ({
      ...prev,
      pageNumber: 1,
    }));
  };

  const getSchoolsPerformanceData = useCallback(async (regionId: number, userId: number, pageNumber: number, pageSize: number) => {
    // pageSize === 0 is the sentinel for "All" — use the known total so the API returns every record.
    // Fall back to DEFAULT_PAGE_SIZE on the edge case where totalRecords hasn't been set yet.
    const effectivePageSize = pageSize === 0 ? (totalRecordsRef.current || DEFAULT_PAGE_SIZE) : pageSize;
    let schoolsData = null;
    try {
      setSchoolPerformanceLoading(true);
      const showPerformance = shouldShowSchoolPerformance(filters);
      if (showPerformance) {
        const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;
        // PE All Schools: MultiSelect with every region site (Region API only until sites load)
        const peAllSchools = isRegionLevelSelection ? getPeAllSchoolsScope() : null;
        const sortOptions = shouldUseServerSorting
          ? {
              useV2: true,
              sortColumn: getApiSortColumn(sortConfig.key),
              sortDirection: sortConfig.direction,
              isWasteBenchmarkPercentage: useStore.getState().wasteDisplayUnit === 'percent',
            }
          : undefined;

        if (hasAuthorizationSource) {
          const authorizedScope = buildAuthorizedMultiSelectScope(
            authorizedSites!,
            filters || { siteIdList: [], siteTypeIdList: [] }
          );
          const authorizedFilters = {
            siteIdList: authorizedScope.siteIdList,
            siteTypeIdList: authorizedScope.siteTypeIdList,
          };

          schoolsData = await getSchoolPerformanceMultiSelect(
            getSchoolPerformancePayLoad(
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              regionId,
              userId,
              authorizedFilters,
              effectivePageSize,
              pageNumber,
              selectedTimeframe.toString(),
            ) as SchoolPerformanceRequest,
            sortOptions,
          );
        } else if (isRegionLevelSelection && !peAllSchools) {
          schoolsData = await getSchoolPerformance(
            regionId,
            userId,
            format(dateRange.start, DATE_FORMATS.API),
            format(dateRange.end, DATE_FORMATS.API),
            effectivePageSize,
            pageNumber,
            selectedTimeframe.toString(),
            sortOptions,
          );
        } else {
          schoolsData = await getSchoolPerformanceMultiSelect(
            getSchoolPerformancePayLoad(
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              regionId,
              userId,
              peAllSchools ?? filters,
              effectivePageSize,
              pageNumber,
              selectedTimeframe.toString(),
            ) as SchoolPerformanceRequest,
            sortOptions,
          );
        }
      }

      if (
        schoolsData &&
        'schoolPerformanceList' in schoolsData &&
        Array.isArray(schoolsData.schoolPerformanceList) &&
        schoolsData.schoolPerformanceList.length > 0
      ) {
        setMetrics(schoolsData.schoolPerformanceList);
        if ('totalCount' in schoolsData && typeof schoolsData.totalCount === 'number') {
          handleTotalPageRecords(schoolsData.totalCount);
        }
      }

    } catch (error) {
      console.error('Error fetching schools:', error instanceof Error ? error.message : error);
      throw error;
    } finally {
      setSchoolPerformanceLoading(false);
    }
  }, [authorizedSites, dateRange.end, dateRange.start, filters, isRegionLevelSelection, selectedTimeframe, shouldUseServerSorting, sortConfig, setSchoolPerformanceLoading]);

  /* useEffect(() => {
    // Reset pagination when selectedTimeframe changes
    setPagination((prev) => {
      if (selectedSchool !== 0 && pagination.pageSize !== 10 || pagination.pageNumber !== 1) {
        // Reset to page 1 and page size 10 if selectedSchool is not 0 or if selectedTimeframe changes
        return {
          ...prev,
          pageNumber: 1,
          pageSize: 10,
          selectedTimeframe: String(selectedTimeframe),
        };
      }
      return prev;
    });

  }, [selectedSchool]); */

  const prevRef = useRef<{ districtId: string; selectedSchool: number; start: number; end: number; pageNumber: number; pageSize: number; selectedTimeframe: string; serverSortSignature: string; filterSignature: string } | null>(null);
  const fetchMetricsRef = useRef<() => Promise<void>>(async () => {});
  const serverSortSignature = shouldUseServerSorting
    ? `${sortConfig.key}:${sortConfig.direction}`
    : 'legacy';

  useEffect(() => {
    // When the timeframe changes we will reset pagination to page 1 / size 10 inside
    // fetchMetrics. Pre-compute those effective values here so that prevRef is stored
    // with the post-reset values. Without this, prevRef ends up holding the stale
    // pageNumber (e.g. 2) and the subsequent re-render caused by setPagination
    // incorrectly sees a change, firing a duplicate API call.
    const isTimeframeChanged = prevRef.current !== null && prevRef.current.selectedTimeframe !== String(selectedTimeframe);
    const effectivePageNumber = isTimeframeChanged ? 1 : pagination.pageNumber;
    const effectivePageSize = isTimeframeChanged ? 50 : pagination.pageSize;
    const filterSignature = JSON.stringify({ siteIdList: filters?.siteIdList, siteTypeIdList: filters?.siteTypeIdList });
    const current = { districtId, selectedSchool, start: dateRange.start.getTime(), end: dateRange.end.getTime(), pageNumber: effectivePageNumber, pageSize: effectivePageSize, selectedTimeframe: String(selectedTimeframe), serverSortSignature, filterSignature };
    const prev = prevRef.current;
    const hasChanged = !prev || prev.districtId !== current.districtId || prev.selectedSchool !== current.selectedSchool || prev.start !== current.start || prev.end !== current.end || prev.pageNumber !== current.pageNumber || prev.pageSize !== current.pageSize || prev.selectedTimeframe !== current.selectedTimeframe || prev.serverSortSignature !== current.serverSortSignature || prev.filterSignature !== current.filterSignature;
    if (!hasChanged) return;
    prevRef.current = current;

    const fetchMetrics = async () => {
      if (!districtId) return;
      try {
        if (pagination.selectedTimeframe !== String(selectedTimeframe)) {
          setPagination((prev) => ({
            ...prev,
            pageNumber: 1,
            pageSize: 50,
            selectedTimeframe: String(selectedTimeframe),
          }));
        }
        setLoading(true);
        setError(null);
        const userId = Number(storage.get('userId'));
        const regionId = Number(storage.get('regionId'));

        const showPerformance = shouldShowSchoolPerformance(filters);

        if (selectedSchool === 0 && showPerformance && (dateRange.start.getTime() !== dateRange.end.getTime())) {
          if (pagination.selectedTimeframe !== String(selectedTimeframe)) {
            await getSchoolsPerformanceData(regionId, userId, 1, DEFAULT_PAGE_SIZE);
          } else {
            await getSchoolsPerformanceData(regionId, userId, pagination?.pageNumber, pagination?.pageSize);
          }
        } else {
          // Single siteId selected or no filters: school performance is not fetched, ensure the flag is reset
          // This allows Performance Trends to execute without waiting for school performance loading
          setSchoolPerformanceLoading(false);
        }

      } catch (err) {
        if (err instanceof Error) {
          setError(err);
        } else {
          setError(new Error('An unknown error occurred'));
        }
      } finally {
        setLoading(false);
      }
    };

    fetchMetricsRef.current = fetchMetrics;
    fetchMetrics();
  }, [districtId, selectedSchool, dateRange, getSchoolsPerformanceData, pagination?.pageNumber, pagination?.pageSize, pagination.selectedTimeframe, selectedTimeframe, serverSortSignature, setSchoolPerformanceLoading, filters]);

  const refetch = useCallback(() => fetchMetricsRef.current(), []);

  /** Fetches all records in one call without touching pagination state. Used for image capture. */
  const fetchAllForCapture = useCallback(async (): Promise<SchoolPerformance[]> => {
    const total = pagination.totalRecords;
    if (total === 0) return metrics;
    const userId = Number(storage.get('userId'));
    const regionId = Number(storage.get('regionId'));
    try {
      let data = null;
      const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;
      // PE All Schools: MultiSelect with every region site (Region API only until sites load)
      const peAllSchools = isRegionLevelSelection ? getPeAllSchoolsScope() : null;
      const sortOptions = shouldUseServerSorting
        ? { useV2: true, sortColumn: getApiSortColumn(sortConfig.key), sortDirection: sortConfig.direction, isWasteBenchmarkPercentage: useStore.getState().wasteDisplayUnit === 'percent' }
        : undefined;

      if (hasAuthorizationSource) {
        const authorizedScope = buildAuthorizedMultiSelectScope(
          authorizedSites!,
          filters || { siteIdList: [], siteTypeIdList: [] }
        );
        const authorizedFilters = {
          siteIdList: authorizedScope.siteIdList,
          siteTypeIdList: authorizedScope.siteTypeIdList,
        };

        data = await getSchoolPerformanceMultiSelect(
          getSchoolPerformancePayLoad(
            format(dateRange.start, DATE_FORMATS.API),
            format(dateRange.end, DATE_FORMATS.API),
            regionId, userId, authorizedFilters,
            total, 1,
            selectedTimeframe.toString(),
          ) as SchoolPerformanceRequest,
          sortOptions,
        );
      } else if (isRegionLevelSelection && !peAllSchools) {
        data = await getSchoolPerformance(
          regionId, userId,
          format(dateRange.start, DATE_FORMATS.API),
          format(dateRange.end, DATE_FORMATS.API),
          total, 1,
          selectedTimeframe.toString(),
          sortOptions,
        );
      } else {
        data = await getSchoolPerformanceMultiSelect(
          getSchoolPerformancePayLoad(
            format(dateRange.start, DATE_FORMATS.API),
            format(dateRange.end, DATE_FORMATS.API),
            regionId, userId, peAllSchools ?? filters,
            total, 1,
            selectedTimeframe.toString(),
          ) as SchoolPerformanceRequest,
          sortOptions,
        );
      }
      if (data && 'schoolPerformanceList' in data && Array.isArray(data.schoolPerformanceList)) {
        return data.schoolPerformanceList;
      }
    } catch {
      // fall back to currently loaded page on error
    }
    return metrics;
  }, [authorizedSites, dateRange, filters, isRegionLevelSelection, metrics, pagination.totalRecords, selectedTimeframe, shouldUseServerSorting, sortConfig]);

  const shouldShowPerformanceTable = useMemo(() => {
    const isRegionLevel = filters?.siteIdList?.includes(0) || filters?.siteIdList?.length === 0;
    const isMultiSelectSiteType = (filters?.siteTypeIdList?.length ?? 0) > 1;
    const isMultiSelectSiteId = (filters?.siteIdList?.length ?? 0) > 1;
    return isRegionLevel || isMultiSelectSiteType || isMultiSelectSiteId;
  }, [filters?.siteIdList, filters?.siteTypeIdList]);

  return {
    metrics,
    loading,
    error,
    refetch,
    fetchAllForCapture,
    handlePageChange,
    handlePageSizeChange,
    handleTotalPageRecords,
    handleSortChange,
    isSortingEnabled: shouldUseServerSorting,
    pagination,
    sortConfig,
    shouldShowPerformanceTable
  };
};
