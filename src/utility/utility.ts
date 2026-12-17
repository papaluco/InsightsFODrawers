import { TODAY, YESTERDAY } from '../components/dashboard/constants';
import { format } from 'date-fns';
import {
  AcademicYear,
  BenchmarkResponse,
  BenchmarkSaveResponse,
  BenchMarkHistoryEntry,
  ChangeItem,
  DateRange,
  FeatureReleaseVersion,
  Filters,
  HistoryApiResponse,
  LegacyHistoryValueItem,
  KPI,
  RegionSites,
  Site,
  SiteType,
} from '../types';
import { nameMapping } from '../constants';
import { benchmarkFieldMap, KPI_MAP } from '../constants';
import { getKpiDisplayLabel } from './kpiLabelMapper';

export const getEcoAsOfDate = (
  selectedTimeframe: number,
  dateRange: DateRange,
) => {
  let ecoAsOfDate = '';
  if ([TODAY, YESTERDAY].includes(selectedTimeframe)) {
    ecoAsOfDate = format(dateRange.start, 'MM/dd/yyyy');
  } else {
    ecoAsOfDate = format(dateRange.end, 'MM/dd/yyyy');
  }
  return ecoAsOfDate;
};

export function formatDateRange(start: Date, end: Date) {
  if (!start || !end) return '';
  // If the start and end date are the same day, or less than a day apart, just show the end date
  const isSameOrLessThanOneDay =
    Math.abs(end.getTime() - start.getTime()) < 24 * 60 * 60 * 1000;
  if (isSameOrLessThanOneDay) {
    return format(end, 'MMM d, yyyy');
  }
  const sameMonth =
    start.getMonth() === end.getMonth() &&
    start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    return `${format(start, 'MMM d')} - ${format(end, 'd, yyyy')}`;
  }
  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameYear) {
    return `${format(start, 'MMM d')} - ${format(end, 'MMM d, yyyy')}`;
  }
  return `${format(start, 'MMM d, yyyy')} - ${format(end, 'MMM d, yyyy')}`;
}

export function toCapitalCase(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

export function updateBenchmarkResponse(
  prev: BenchmarkSaveResponse[],
  siteId: number,
  kpiObj: { benchmarkId: number } | undefined,
  value: number,
  userId: number,
  academicYearId: number,
): BenchmarkSaveResponse[] {
  const updated = [...prev];

  // Always work on a single container (one BenchmarkSave object)
  let container = updated[0];
  if (!container) {
    container = { benchmarkSaveList: [], userId, academicYearId };
    updated.push(container);
  } else {
    // keep userId/academicYearId updated
    container.userId = userId;
    container.academicYearId = academicYearId;
  }

  // Find site entry
  let siteEntry = container.benchmarkSaveList.find(s => s.siteId === siteId);
  if (!siteEntry) {
    siteEntry = { siteId, benchmarks: [] };
    container.benchmarkSaveList.push(siteEntry);
  }

  // Replace or insert benchmark
  siteEntry.benchmarks = [
    ...siteEntry.benchmarks.filter(b => b.benchmarkId !== kpiObj?.benchmarkId),
    {
      benchmarkId: kpiObj?.benchmarkId ?? 0,
      benchmarkValue: value,
    },
  ];

  return updated;
}

/**
 * removeBenchmarkResponse
 * Remove a specific benchmark entry (by benchmarkId) for a site from the pending save payload.
 * If the site has no more benchmarks after removal, remove the site entry.
 * If the container has no more site entries, remove the container.
 */
export function removeBenchmarkResponse(
  prev: BenchmarkSaveResponse[],
  siteId: number,
  benchmarkId: number,
): BenchmarkSaveResponse[] {
  const updated = [...prev];

  const container = updated[0];
  if (!container) return updated;

  const siteEntry = container.benchmarkSaveList.find(s => s.siteId === siteId);
  if (!siteEntry) return updated;

  siteEntry.benchmarks = siteEntry.benchmarks.filter(
    b => b.benchmarkId !== benchmarkId,
  );

  // remove site entry if empty
  if (siteEntry.benchmarks.length === 0) {
    container.benchmarkSaveList = container.benchmarkSaveList.filter(
      s => s.siteId !== siteId,
    );
  }

  // remove container if empty
  if (container.benchmarkSaveList.length === 0) {
    return [];
  }

  return updated;
}

export function buildFilters(
  filtersArray: number[],
  sitesData: RegionSites,
): Filters {
  // if "All Schools" selected
  if (filtersArray.includes(0)) {
    return {
      siteIdList: [],
      siteTypeIdList: [],
    };
  }

  const siteIds = sitesData.siteList.map((s: Site) => s.siteId);
  const siteTypeIds = sitesData.siteTypeList.map(
    (st: SiteType) => st.siteTypeId,
  );

  const siteIdList = filtersArray.filter(f => siteIds.includes(f));
  const siteTypeIdList = filtersArray.filter(f => siteTypeIds.includes(f));

  return { siteIdList, siteTypeIdList };
}

export function buildBenchMarkSiteHistoryList(
  savePayload: BenchmarkSaveResponse,
  originalData: BenchmarkResponse,
  kpis?: KPI[],
) {
  const { benchmarkSaveList } = savePayload;
  const originalList = originalData.benchmarkSelectList;

  const result = benchmarkSaveList.map(site => {
    const originalSite = originalList.find(s => s.siteId === site.siteId);

    if (!originalSite) {
      throw new Error(`Original data missing for siteId: ${site.siteId}`);
    }

    const benchMarkHistoryList = site.benchmarks
      .map(bm => {
        let fieldName: string | undefined = benchmarkFieldMap[bm.benchmarkId];

        if (!fieldName && Array.isArray(kpis)) {
          const kpi = kpis.find(
            k => Number(k.benchmarkId) === Number(bm.benchmarkId),
          );
          if (kpi?.name) {
            fieldName = nameMapping[kpi.name] as string;
          }
        }

        if (!fieldName) {
          console.warn(`No benchmark mapping found for id: ${bm.benchmarkId}`);
          return null;
        }

        const oldValue = (originalSite as any)[fieldName] ?? 0;
        const newValue = bm.benchmarkValue;

        if (oldValue === newValue) {
          return null;
        }

        return {
          benchmarkId: bm.benchmarkId,
          oldValue,
          newValue,
        };
      })
      .filter(Boolean);

    return {
      siteId: site.siteId,
      sitename: originalSite.siteName,
      benchMarkHistoryList,
    };
  });

  return result;
}

export function buildBenchmarkHistorySavePayload(
  savePayload: BenchmarkSaveResponse,
  originalData: BenchmarkResponse,
  comments = '',
  regionId = 0,
  academicYearName: string = '',
  kpis?: KPI[],
) {
  return {
    benchMarkSiteHistoryList: buildBenchMarkSiteHistoryList(
      savePayload,
      originalData,
      kpis,
    ),
    academicYearId: savePayload.academicYearId,
    academicYear: academicYearName,
    userId: savePayload.userId,
    comments,
    regionId,
  };
}

export function getAcademicYearName(
  academicYears: AcademicYear[],
  academicYearId: number,
): string {
  const yearObj = academicYears.find(y => y.academicYearId === academicYearId);
  return yearObj ? yearObj.academicYearDescription : '';
}

const toDisplay = (val: number | null | undefined) =>
  val === null || typeof val === 'undefined' ? '' : String(val);

const stripUnitSymbol = (kpiName: string): string => {
  return kpiName.replace(/\s*\([#$%]\)\s*$/, '').trim();
};

const historyKey = (item: {
  kpiName: string;
  siteName: string;
  benchmarkId?: number;
  siteId?: number;
}) =>
  `${item.siteId ?? ''}::${item.benchmarkId ?? ''}::${item.siteName}::${item.kpiName}`;

/**
 * transformHistoryResponse
 * Convert API response to UI-friendly benchmark history entries.
 */
export function transformHistoryResponse(
  apiResponse: HistoryApiResponse,
): BenchMarkHistoryEntry[] {
  if (
    !apiResponse?.historySelectList ||
    !Array.isArray(apiResponse.historySelectList)
  ) {
    return [];
  }

  return apiResponse.historySelectList.map(item => {
    const history = Array.isArray(item.history) ? item.history : [];
    const oldValues = Array.isArray(item.oldValues) ? item.oldValues : [];
    const newValues = Array.isArray(item.newValues) ? item.newValues : [];

    const changes: ChangeItem[] =
      history.length > 0
        ? history.map(change => {
            const cleanKpiName = stripUnitSymbol(change.kpiName);
            const field = getKpiDisplayLabel(KPI_MAP[cleanKpiName] ?? cleanKpiName);

            return {
              school: change.siteName ?? 'Unknown Site',
              field,
              oldValue: toDisplay(change.oldValue),
              newValue: toDisplay(change.newValue),
              action: change.action,
            };
          })
        : (() => {
            const oldValueMap = new Map<string, LegacyHistoryValueItem>(
              oldValues.map(value => [historyKey(value), value]),
            );
            const newValueMap = new Map<string, LegacyHistoryValueItem>(
              newValues.map(value => [historyKey(value), value]),
            );

            return Array.from(
              new Set([...oldValueMap.keys(), ...newValueMap.keys()]),
            ).map(key => {
              const oldValue = oldValueMap.get(key);
              const newValue = newValueMap.get(key);
              const kpiName = newValue?.kpiName ?? oldValue?.kpiName ?? '';
              const cleanKpiName = stripUnitSymbol(kpiName);

              return {
                school: newValue?.siteName ?? oldValue?.siteName ?? 'Unknown Site',
                field: getKpiDisplayLabel(KPI_MAP[cleanKpiName] ?? cleanKpiName),
                oldValue: toDisplay(oldValue?.value),
                newValue: toDisplay(newValue?.value),
                action: newValue?.action ?? oldValue?.action,
              };
            });
          })();

    const primaryAction =
      changes.find(change => change.action)?.action ??
      (changes.some(change => change.oldValue === '' && change.newValue !== '')
        ? 'Add'
        : 'Update');

    return {
      id: String(item.benchmarkHistoryId),
      timestamp: item.createdDate ?? new Date().toISOString(),
      user: item.createdByUserName ?? 'Unknown',
      action: primaryAction,
      details: item.comment ?? '',
      changes,
    };
  });
}

export const isFeatureActive = (
  benchmarkId: number,
  featureList: FeatureReleaseVersion[],
): boolean => {
  return featureList.some(
    feature => feature.benchmarkId === benchmarkId && feature.isActive,
  );
};

const dashDatePattern = /^[A-Za-z]{3}-\d{2}-\d{4}$/;

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
});

export const formatLabelIfDashDate = (label: string) => {
  if (dashDatePattern.test(label)) {
    return dateFormatter.format(new Date(label.replace(/-/g, ' ')));
  }
  return label;
};
