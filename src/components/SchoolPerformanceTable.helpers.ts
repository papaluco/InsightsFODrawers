import { SchoolPerformance } from '../types';

export type PerformanceTableColumnKey = string;
export type SortDirection = 'asc' | 'desc';

export type PerformanceTableColumn = {
  key: PerformanceTableColumnKey;
  align: 'left' | 'right' | 'center';
  visible?: boolean;
  noWrap?: boolean;
  sortAccessor?: keyof SchoolPerformance | ((metric: SchoolPerformance) => string | number | null | undefined);
};

export type SortConfig = {
  key: PerformanceTableColumnKey;
  direction: SortDirection;
};

export const DEFAULT_SCHOOL_PERFORMANCE_SORT: SortConfig = {
  key: 'SCHOOL',
  direction: 'asc',
};

const getSortValue = (
  metric: SchoolPerformance,
  column?: PerformanceTableColumn,
): string | number => {
  if (!column?.sortAccessor) {
    return metric.schoolName ?? '';
  }

  if (typeof column.sortAccessor === 'function') {
    return column.sortAccessor(metric) ?? '';
  }

  return metric[column.sortAccessor] ?? '';
};

export const sortSchoolPerformanceMetrics = (
  metrics: SchoolPerformance[],
  columns: PerformanceTableColumn[],
  sortConfig: SortConfig,
) => {
  const sortColumn = columns.find((column) => column.key === sortConfig.key);
  const sorted = [...metrics].sort((a, b) => {
    const aValue = getSortValue(a, sortColumn);
    const bValue = getSortValue(b, sortColumn);

    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return aValue - bValue;
    }

    return String(aValue).toLowerCase().localeCompare(String(bValue).toLowerCase());
  });

  return sortConfig.direction === 'asc' ? sorted : sorted.reverse();
};

export const getColumnHoverClass = (
  hoveredColumn: PerformanceTableColumnKey | null,
  columnKey: PerformanceTableColumnKey,
  darkMode: boolean,
) => {
  if (hoveredColumn !== columnKey) {
    return '';
  }

  return darkMode ? 'bg-gray-600/40' : 'bg-sky-100';
};
