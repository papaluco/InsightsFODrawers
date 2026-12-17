import { Filters } from "../../types";

// When specific schools are selected, site type should not be included in the filter
export const normalizeFilters = (filters: Filters) => {
  const siteIdList = filters?.siteIdList?.length ? filters.siteIdList : [];
  const siteTypeIdList = siteIdList.length > 0 ? [] : (filters?.siteTypeIdList?.length ? filters.siteTypeIdList : []);
  return { siteIdList, siteTypeIdList };
};

export const getEcoDisPayLoad = (ecoAsOfDate: string, regionId: number, userId: number, filters: Filters) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        asOfDate: ecoAsOfDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
    }
};
export const getMultiselectPayLoad = (startDate: string, endDate: string, regionId: number, userId: number, filters: Filters) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        startDate,
        endDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
    }
};
export const getInventoryMultiselectPayLoad = (startDate: string, endDate: string, regionId: number, userId: number, filters: Filters, dateRangeId) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        startDate,
        endDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
        dateRangeId
    }
};
export const getSchoolPerformancePayLoad = (startDate: string, endDate: string, regionId: number, userId: number, filters: Filters, pageSize: number, pageNumber: number, selectedTimeframe: string) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        startDate,
        endDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
        pageSize,
        pageNumber,
        dateRangeId: selectedTimeframe
    }
};

export const getMealsADPDetailsPayLoad = (startDate: string, endDate: string, regionId: number, userId: number, filters: Filters, mealType: string) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        startDate,
        endDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
        mealType
    }
};

export const getPerformanceMultiselectPayLoad = (customStartDate: string, customEndDate: string, regionId: number, userId: number, filters: Filters, dataRangeId: number, benchmarkId: number) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        customStartDate,
        customEndDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
        dataRangeId,
        benchmarkId
    }
};
export const getPerformanceInventoryPayLoad = (startDate: string, endDate: string, regionId: number, userId: number, filters: Filters, dateRangeId: number, benchmarkId: number) => {
    const { siteIdList, siteTypeIdList } = normalizeFilters(filters);
    return {
        startDate,
        endDate,
        regionId,
        userId,
        siteIdList,
        siteTypeIdList,
        dateRangeId,
        benchmarkId
    }
};