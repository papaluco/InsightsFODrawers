import { Filters } from '../types';

export const shouldShowSchoolPerformance = (
  filters: Filters | null,
): boolean => {
  const siteCount = filters?.siteIdList?.length ?? 0;
  const siteTypeCount = filters?.siteTypeIdList?.length ?? 0;

  const isRegionLevel =
    filters?.siteIdList?.includes(0) || siteCount === 0;

  return (
    isRegionLevel ||
    siteTypeCount > 1 ||
    siteCount > 1
  );
};
