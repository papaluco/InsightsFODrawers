import { endOfDay, startOfDay } from "date-fns";
import { CUSTOM } from "../dashboard/constants";
import { ArrowDown, ArrowUp } from "lucide-react";

export const getDateRange = (dateFilterOptions: any, customDateRange: any, selectedTimeframe: any) => {
  let start = new Date(),
    end = new Date();
  let description = '';
  if (selectedTimeframe !== CUSTOM) {
    const selectedOption = dateFilterOptions?.dateFilters?.find(option => option.id === selectedTimeframe);
    if (selectedOption) {
      start = startOfDay(new Date(selectedOption.startDate));
      end = endOfDay(new Date(selectedOption.endDate));
      description = selectedOption.description || '';
    }
  } else {
    if (customDateRange?.start && customDateRange?.end) {
      start = startOfDay(customDateRange.start);
      end = endOfDay(customDateRange.end);
    } else {
      start = startOfDay(new Date());
    }
  }
  return { start, end, description };
}

type SortOrder = 'asc' | 'desc';

export function sortByKey<T>(
  data: T[],
  key: keyof T,
  order: SortOrder = 'asc'
): T[] {
  return [...data].sort((a, b) => {
    const valueA = a[key];
    const valueB = b[key];

    if (valueA == null || valueB == null) return 0;

    if (typeof valueA === 'number' && typeof valueB === 'number') {
      return order === 'asc' ? valueA - valueB : valueB - valueA;
    }

    return order === 'asc'
      ? String(valueA).localeCompare(String(valueB))
      : String(valueB).localeCompare(String(valueA));
  });
}

export const getScoreColor = (score: number, darkMode: any) => {
  if (score >= 90) return {
    text: darkMode ? 'text-green-400' : 'text-green-700',
    bg: darkMode ? 'bg-green-400/10' : 'bg-green-50'
  };
  if (score >= 80) return {
    text: darkMode ? 'text-blue-400' : 'text-blue-600',
    bg: darkMode ? 'bg-blue-400/10' : 'bg-blue-50'
  };
  if (score >= 70) return {
    text: darkMode ? 'text-amber-400' : 'text-amber-700',
    bg: darkMode ? 'bg-amber-400/10' : 'bg-amber-50'
  };
  return {
    text: darkMode ? 'text-red-400' : 'text-red-700',
    bg: darkMode ? 'bg-red-400/10' : 'bg-red-50'
  };
};

export const viewSortIcon = (key: string, sortKeyState: any) => {
  if (sortKeyState.key === key && sortKeyState.order) {
    return sortKeyState.order === 'asc' ? <ArrowUp className="inline-block w-4 h-4" /> : <ArrowDown className="inline-block w-4 h-4" />;
  }
  return null;
};

export const handleSort = (key: string, props: any) => {
  const { filteredschoolPerformanceDetails, data, setData, sortKeyState, setSortKeyState } = props;
  if (data.length <= 1) return;
  const order = sortKeyState.key !== key ? 'asc' : sortKeyState.key === key && sortKeyState.order === null ? 'asc' : sortKeyState.order === 'asc' ? 'desc' : null;
  setSortKeyState({ key, order });
  if (order === null) {
    setData(filteredschoolPerformanceDetails);
    return;
  }
  const sortedData = sortByKey(data, key, order || 'asc');
  setData(sortedData);
}

export const getSiteIdsList = (filters: any, schools: any,) => {
  const noFilters =
    !filters ||
    (filters.siteIdList.length === 0 && filters.siteTypeIdList.length === 0);

  return (noFilters ? schools.filter(s => s.siteId !== 0).map(s => s.siteId) : filters.siteIdList) || [];
}

export const FormulaIcon = (width: number, height: number, color: string, darkMode: boolean) => {
  return (
    <div className={`mr-2 rounded-full border ${darkMode ? 'border-indigo-400' : 'border-indigo-600'}`} style={{padding:"2px"}}>
      <svg xmlns="http://www.w3.org/2000/svg" height={height} viewBox="0 -960 960 960" width={width} className={`${darkMode ? 'fill-indigo-400' : 'fill-indigo-600'}`} ><path d="M400-240v-80h62l105-120-105-120h-66l-64 344q-8 45-37 70.5T221-120q-45 0-73-24t-28-64q0-32 17-51.5t43-19.5q25 0 42.5 17t17.5 41q0 5-.5 9t-1.5 9q5-1 8.5-5.5T252-221l62-339H200v-80h129l21-114q7-38 37.5-62t72.5-24q44 0 72 26t28 65q0 30-17 49.5T500-680q-25 0-42.5-17T440-739q0-5 .5-9t1.5-9q-6 2-9 6t-5 12l-17 99h189v80h-32l52 59 52-59h-32v-80h200v80h-62L673-440l105 120h62v80H640v-80h32l-52-60-52 60h32v80H400Z" /></svg>
    </div>
  )
}