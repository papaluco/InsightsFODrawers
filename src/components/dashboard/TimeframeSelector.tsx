import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useStore } from '../../store/useStore';
import {
  Calendar,
  ChevronDown,
  Clock,
  CalendarDays,
  CalendarRange,
  History,
  BookOpen,
  LucideIcon
} from 'lucide-react';
import {
  format,
  isSameDay,
} from 'date-fns';

import { CUSTOM, PRIORYEAR5, YEAR } from './constants';
import { DateFilterOption } from '../../types';
import { CustomRangePicker } from './CustomRangePicker';
import { SchoolYearOption } from './customDateRange';

const IconComponent: Record<string, LucideIcon> = {
  Calendar,
  Clock,
  History,
  CalendarDays,
  CalendarRange,
  BookOpen,
};

/** A timeframe chosen in controlled mode: a DateFilter option id, plus the dates for Custom Range. */
export interface TimeframeValue {
  id: number;
  customRange?: { start: Date; end: Date };
}

interface TimeframeSelectorProps {
  fromPage?: string;
  isDisabled?: boolean;
  onBeforeTimeframeChange?: () => void;
  /** Stretch the trigger to its container, e.g. in a form grid. */
  fullWidth?: boolean;
  /**
   * Controlled mode (e.g. Performance Comparison sides): when `onChange` is given the selector
   * reports changes through it and never reads or writes the dashboard's timeframe in the store.
   * `value` null shows `placeholder`. Without `onChange` the selector behaves exactly as before.
   */
  value?: TimeframeValue | null;
  onChange?: (value: TimeframeValue) => void;
  /** Options to list instead of the DateFilter API options (controlled mode). */
  options?: DateFilterOption[];
  placeholder?: string;
}

export const TimeframeSelector = ({
  isDisabled,
  onBeforeTimeframeChange,
  fullWidth,
  value,
  onChange,
  options,
  placeholder = 'Select timeframe',
}: TimeframeSelectorProps) => {
  const {
    selectedTimeframe,
    setSelectedTimeframe,
    customDateRange,
    setCustomDateRange,
    setSchoolPerformanceTrendsLoading,
    setSchoolPerformanceLoading,
    setItemFilters
  } = useStore();
  const darkMode = useStore((state) => state.darkMode);
  const isControlled = onChange !== undefined;
  // Custom range shown and edited: the caller's in controlled mode, the dashboard's otherwise.
  const activeCustomRange = isControlled ? value?.customRange ?? null : customDateRange;
  const [isOpen, setIsOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [startDate, setStartDate] = useState<Date | null>(
    activeCustomRange?.start || null
  );
  const [endDate, setEndDate] = useState<Date | null>(
    activeCustomRange?.end || null
  );

  const dropdownRef = useRef<HTMLDivElement>(null);
  const { dateFilterOptions, setDashboardLoading } = useStore();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setShowDatePicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const timeframeOptions: DateFilterOption[] = useMemo(
    () => options ?? dateFilterOptions?.dateFilters ?? [],
    [options, dateFilterOptions]
  );

  const activeTimeframeId: number | null = isControlled ? value?.id ?? null : selectedTimeframe;

  // Controlled mode has no implicit default: nothing chosen shows the placeholder.
  const selectedOption: DateFilterOption | null =
    timeframeOptions.find((t) => t.id === activeTimeframeId) ??
    (isControlled ? null : timeframeOptions[0]) ??
    null;

  const Icon =
    selectedOption?.icon && IconComponent[selectedOption?.icon]
      ? IconComponent[selectedOption?.icon]
      : Calendar;

  const openCustomDatePicker = () => {
    if (isControlled) {
      setStartDate(activeCustomRange?.start ?? null);
      setEndDate(activeCustomRange?.end ?? null);
    }
    setShowDatePicker(true);
  };

  const closeCustomDatePicker = () => {
    setShowDatePicker(false);
    setIsOpen(false);
  };

  const applyCustomRange = (start: Date, end: Date, id: number) => {
    onBeforeTimeframeChange?.();
    setCustomDateRange({ start, end, id });
    setSelectedTimeframe(CUSTOM);
    setItemFilters(null);
    setIsOpen(false);
    setShowDatePicker(false);
    setDashboardLoading(true)
  };


  const getCustomRangeDescription = () => {
    if (!activeCustomRange?.start || !activeCustomRange?.end) return 'Select dates';
    return `${format(activeCustomRange.start, 'MMM d, yyyy')} - ${format(
      activeCustomRange.end,
      'MMM d, yyyy'
    )}`;
  };

  // Helper to parse MM/DD/YYYY safely
  const parseDate = (str?: string) => {
    if (!str) return null;
    const [mm, dd, yyyy] = str.split('/');
    if (!mm || !dd || !yyyy) return null;
    const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
    return isNaN(date.getTime()) ? null : date;
  };

  const schoolYears = useMemo<SchoolYearOption[]>(
    () =>
      (dateFilterOptions?.dateFilters ?? [])
        .filter((f) => f.id >= YEAR && f.id <= PRIORYEAR5)
        .map((f) => ({ label: f.label, start: parseDate(f.startDate), end: parseDate(f.endDate) }))
        .filter((y): y is SchoolYearOption => y.start !== null && y.end !== null),
    [dateFilterOptions]
  );

  const handleCustomRangeApply = (start: Date, end: Date) => {
    // Same range won't trigger a refetch, so skip to avoid a stuck loading state
    if (
      activeTimeframeId === CUSTOM &&
      activeCustomRange?.start &&
      activeCustomRange?.end &&
      isSameDay(activeCustomRange.start, start) &&
      isSameDay(activeCustomRange.end, end)
    ) {
      closeCustomDatePicker();
      return;
    }
    if (isControlled) {
      onChange?.({ id: CUSTOM, customRange: { start, end } });
      closeCustomDatePicker();
      return;
    }
    setStartDate(start);
    setEndDate(end);
    applyCustomRange(start, end, CUSTOM);
    setSchoolPerformanceTrendsLoading(false);
    setSchoolPerformanceLoading(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        disabled={isDisabled}
        onClick={() => !isDisabled && setIsOpen(!isOpen)}
        className={`flex items-center space-x-2 px-4 rounded-lg transition-colors border ${
          fullWidth ? 'w-full py-2.5' : 'py-2'
        } ${
          isDisabled
            ? darkMode
              ? 'bg-gray-700 text-gray-500 cursor-not-allowed border-gray-600'
              : 'bg-gray-100 text-gray-400 cursor-not-allowed border-gray-300'
            : darkMode
              ? 'bg-gray-800 text-gray-200 hover:bg-gray-700 border-gray-700'
              : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-200'
        }`}
      >
        <Icon className="w-4 h-4" />
        <span className={`text-sm font-medium ${fullWidth ? 'flex-1 text-left' : ''}`}>
          {activeTimeframeId === CUSTOM
            ? 'Custom Range'
            : (selectedOption && 'label' in selectedOption
              ? selectedOption.label
              : isControlled ? placeholder : '')}
        </span>
        <ChevronDown
          className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''
            }`}
        />
      </button>

      {isOpen && !showDatePicker && !isDisabled && (
        <div
          className={`absolute left-0 mt-2 w-64 rounded-lg shadow-lg overflow-hidden z-50 ${darkMode
            ? 'bg-gray-800 border border-gray-700'
            : 'bg-white border border-gray-200'
            }`}
        >
          <div className="py-2 max-h-80 overflow-y-auto">
            {timeframeOptions.map((timeframe) => {
              const TimeframeIcon =
                timeframe.icon && IconComponent[timeframe.icon]
                  ? IconComponent[timeframe.icon]
                  : Calendar;
              const isSelected = activeTimeframeId === timeframe.id;

              return (
                <button
                  key={timeframe?.id}
                  onClick={() => {

                    if (timeframe?.id === CUSTOM) {
                      openCustomDatePicker();
                    } else if (timeframe.id === activeTimeframeId) {
                      // Same timeframe won't trigger a refetch, so skip to avoid a stuck loading state
                      setIsOpen(false);
                    } else if (isControlled) {
                      onChange?.({ id: timeframe.id });
                      setIsOpen(false);
                    } else {
                      onBeforeTimeframeChange?.();
                      setDashboardLoading(true);
                      setStartDate(null);
                      setEndDate(null);
                      setSelectedTimeframe(timeframe.id);
                      setItemFilters(null);
                      if (timeframe?.id !== CUSTOM) {
                        setCustomDateRange(null);
                      }
                      setIsOpen(false);
                    }
                  }}
                  className={`w-full flex items-start px-4 py-2 text-left ${isSelected
                    ? darkMode
                      ? 'bg-gray-700 text-white'
                      : 'bg-indigo-50 text-indigo-600'
                    : darkMode
                      ? 'text-gray-300 hover:bg-gray-700'
                      : 'text-gray-700 hover:bg-gray-50'
                    }`}
                >
                  <TimeframeIcon
                    className={`w-4 h-4 mt-0.5 ${isSelected
                      ? darkMode
                        ? 'text-white'
                        : 'text-indigo-600'
                      : darkMode
                        ? 'text-gray-400'
                        : 'text-gray-500'
                      }`}
                  />
                  <div className="ml-3">
                    <div
                      className={`text-sm font-medium ${isSelected
                        ? darkMode
                          ? 'text-white'
                          : 'text-indigo-600'
                        : darkMode
                          ? 'text-gray-200'
                          : 'text-gray-900'
                        }`}
                    >
                      {timeframe.label}
                    </div>
                    <div
                      className={`text-xs ${isSelected
                        ? darkMode
                          ? 'text-gray-300'
                          : 'text-indigo-500'
                        : darkMode
                          ? 'text-gray-400'
                          : 'text-gray-500'
                        }`}
                    >
                      {timeframe?.id === CUSTOM &&
                        activeTimeframeId === CUSTOM
                        ? getCustomRangeDescription()
                        : timeframe.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {showDatePicker && !isDisabled && (
        <div className="absolute right-0 z-50 mt-2">
          <CustomRangePicker
            darkMode={darkMode}
            initialStart={startDate}
            initialEnd={endDate}
            schoolYears={schoolYears}
            onApply={handleCustomRangeApply}
            onClose={closeCustomDatePicker}
          />
        </div>
      )}
    </div>
  );
};
