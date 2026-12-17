import React, { useMemo, useRef, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { addMonths, format, isSameMonth, startOfMonth, subMonths } from 'date-fns';
import {
  SchoolYearOption,
  findSchoolYear,
  formatDateInput,
  getMonthsInBounds,
  getOverallBounds,
  maskDateInput,
  parseDateInput,
  validateCustomRange,
} from './customDateRange';

type Field = 'start' | 'end';

interface CustomRangePickerProps {
  darkMode: boolean;
  initialStart: Date | null;
  initialEnd: Date | null;
  /** Newest first, as returned by the API. */
  schoolYears: SchoolYearOption[];
  onApply: (start: Date, end: Date) => void;
  onClose: () => void;
}

const MONTHS_SHOWN = 2;
const ERROR_ID = 'custom-range-error';
const SUMMARY_FORMAT = 'MMM d, yyyy';

export const CustomRangePicker = ({
  darkMode,
  initialStart,
  initialEnd,
  schoolYears,
  onApply,
  onClose,
}: CustomRangePickerProps) => {
  const [start, setStart] = useState<Date | null>(initialStart);
  const [end, setEnd] = useState<Date | null>(initialEnd);
  const [startText, setStartText] = useState(formatDateInput(initialStart));
  const [endText, setEndText] = useState(formatDateInput(initialEnd));
  // With a range already set, calendar clicks adjust the end; the Start box must be chosen to move the start.
  const [activeField, setActiveField] = useState<Field>(initialStart ? 'end' : 'start');
  const [touched, setTouched] = useState<Record<Field, boolean>>({ start: false, end: false });
  const startInputRef = useRef<HTMLInputElement>(null);
  const endInputRef = useRef<HTMLInputElement>(null);

  const overall = useMemo(() => getOverallBounds(schoolYears), [schoolYears]);

  // Keeps both visible months inside the allowed years.
  const clampView = (date: Date) => {
    const month = startOfMonth(date);
    if (!overall) return month;
    const first = startOfMonth(overall.start);
    const last = subMonths(startOfMonth(overall.end), MONTHS_SHOWN - 1);
    if (month < first || last < first) return first;
    return month > last ? last : month;
  };

  const [view, setView] = useState(() => ({
    date: clampView(initialStart ?? subMonths(overall?.end && overall.end < new Date() ? overall.end : new Date(), 1)),
    key: 0,
  }));
  // First visible month, kept in sync with arrow paging so we know what is on screen.
  const shownMonthRef = useRef(view.date);

  // Remounts the calendar on the target month; react-datepicker only honours openToDate on mount.
  const jumpTo = (date: Date, asSecondMonth = false) => {
    const target = clampView(asSecondMonth ? subMonths(date, 1) : date);
    shownMonthRef.current = target;
    setView((v) => ({ date: target, key: v.key + 1 }));
  };

  // Only remounts when the date is off screen, so focusing a field doesn't jolt the calendar.
  const reveal = (date: Date, asSecondMonth = false) => {
    const first = shownMonthRef.current;
    if (date < first || date >= addMonths(first, MONTHS_SHOWN)) jumpTo(date, asSecondMonth);
  };

  // While choosing the end date, lock the calendar to the start date's school year.
  const bounds = (activeField === 'end' && start && findSchoolYear(start, schoolYears)) || overall;
  const monthOptions = useMemo(() => (bounds ? getMonthsInBounds(bounds) : []), [bounds]);

  const error = validateCustomRange(startText, endText, schoolYears);
  const errorText = error?.field === 'start' ? startText : endText;
  const visibleError = error && (touched[error.field] || errorText.length === 10) ? error : null;
  const canApply = !error;

  const setRange = (s: Date | null, e: Date | null, next: Field) => {
    setStart(s);
    setEnd(e);
    setStartText(formatDateInput(s));
    setEndText(formatDateInput(e));
    setTouched({ start: false, end: false });
    setActiveField(next);
  };

  // react-datepicker's range logic ignores which field is active, so only take the clicked day from it.
  // Clicks never apply; the range is only sent on Apply/Enter so APIs don't fire mid-edit.
  const handleCalendarChange = ([s, e]: [Date | null, Date | null]) => {
    const date = e ?? s;
    if (!date) return;

    if (activeField === 'end') {
      if (!start) {
        setRange(null, date, 'start');
        startInputRef.current?.focus();
      } else if (date >= start) {
        setRange(start, date, 'end');
      } else {
        // Before the start: extend the range backwards (bounds keep it in the same school year).
        setRange(date, end, 'end');
      }
      return;
    }

    // New start: keep the end only if it still forms a valid range in the same school year.
    const year = findSchoolYear(date, schoolYears);
    const keepEnd = end && end >= date && (!year || end <= year.end) ? end : null;
    setRange(date, keepEnd, 'end');
  };

  const clearField = (field: Field) => {
    if (field === 'start') {
      setStart(null);
      setStartText('');
    } else {
      setEnd(null);
      setEndText('');
    }
    setTouched((t) => ({ ...t, [field]: false }));
    setActiveField(field);
    (field === 'start' ? startInputRef : endInputRef).current?.focus();
  };

  const clearAll = () => {
    setRange(null, null, 'start');
    startInputRef.current?.focus();
  };

  const handleTextChange = (field: Field, raw: string) => {
    const text = maskDateInput(raw);
    const date = parseDateInput(text);

    if (field === 'start') {
      setStartText(text);
      setStart(date);
      if (!date) return;
      jumpTo(date);
      if (end && end < date) {
        setEnd(null);
        setEndText('');
      }
      if (validateCustomRange(text, endText, schoolYears)?.field !== 'start') {
        endInputRef.current?.focus();
      }
      return;
    }

    setEndText(text);
    setEnd(date && (!start || date >= start) ? date : null);
    if (date) jumpTo(date, true);
  };

  const handleApply = () => {
    const s = parseDateInput(startText);
    const e = parseDateInput(endText);
    if (canApply && s && e) onApply(s, e);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') onClose();
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      event.preventDefault();
      if (canApply) handleApply();
      else setTouched({ start: true, end: true });
    }
  };

  const tone = darkMode
    ? {
        panel: 'bg-gray-800 border-gray-700',
        divider: 'border-gray-700',
        title: 'text-gray-100',
        muted: 'text-gray-400',
        label: 'text-gray-400',
        field: 'bg-gray-900/60 border-gray-600 hover:border-gray-500',
        input: 'text-gray-100 placeholder-gray-500',
        iconBtn: 'text-gray-400 hover:bg-gray-700 hover:text-gray-200',
        secondary: 'text-gray-300 hover:bg-gray-700',
        disabled: 'bg-gray-700 text-gray-500',
      }
    : {
        panel: 'bg-white border-gray-200',
        divider: 'border-gray-200',
        title: 'text-gray-900',
        muted: 'text-gray-500',
        label: 'text-gray-500',
        field: 'bg-white border-gray-300 hover:border-gray-400',
        input: 'text-gray-900 placeholder-gray-400',
        iconBtn: 'text-gray-500 hover:bg-gray-100 hover:text-gray-700',
        secondary: 'text-gray-700 hover:bg-gray-100',
        disabled: 'bg-gray-100 text-gray-400',
      };

  const renderField = (field: Field, label: string, value: string) => {
    const invalid = visibleError?.field === field;
    const active = activeField === field;
    const id = `custom-range-${field}`;
    return (
      <label
        htmlFor={id}
        className={`flex-1 min-w-0 cursor-text rounded-lg border px-3 py-2 transition-shadow ${tone.field} ${
          invalid
            ? '!border-red-500 ring-2 ring-red-500/20'
            : active
              ? '!border-indigo-500 ring-2 ring-indigo-500/20'
              : ''
        }`}
      >
        <span className={`block text-[11px] font-semibold tracking-wide ${tone.label}`}>{label}</span>
        <span className="mt-0.5 flex items-center gap-2">
          <CalendarDays className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-500' : tone.muted}`} aria-hidden />
          <input
            id={id}
            ref={field === 'start' ? startInputRef : endInputRef}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="MM/DD/YYYY"
            maxLength={10}
            value={value}
            onChange={(e) => handleTextChange(field, e.target.value)}
            onFocus={() => {
              setActiveField(field);
              const date = field === 'start' ? start : end;
              if (date) reveal(date, field === 'end');
            }}
            onBlur={() => value && setTouched((t) => ({ ...t, [field]: true }))}
            aria-invalid={invalid}
            aria-describedby={invalid ? ERROR_ID : undefined}
            className={`w-full bg-transparent text-sm font-medium tabular-nums outline-none ${tone.input}`}
          />
          {value && (
            <button
              type="button"
              onClick={() => clearField(field)}
              aria-label={`Clear ${label.toLowerCase()}`}
              className={`shrink-0 rounded p-0.5 transition-colors ${tone.iconBtn}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
      </label>
    );
  };

  const renderSummary = () => {
    if (visibleError) {
      return (
        <p id={ERROR_ID} role="alert" className="text-xs font-medium text-red-500">
          {visibleError.message}
        </p>
      );
    }
    if (start && end) {
      return (
        <p className={`text-sm ${tone.title}`}>
          <span className="font-medium">
            {format(start, SUMMARY_FORMAT)} – {format(end, SUMMARY_FORMAT)}
          </span>
        </p>
      );
    }
    return (
      <p className={`text-sm ${tone.muted}`}>
        {start ? 'Pick an End Date, or type it' : 'Pick a Start Date, or type both dates'}
      </p>
    );
  };

  return (
    <div
      role="dialog"
      aria-label="Custom date range"
      onKeyDown={handleKeyDown}
      className={`cr-picker overflow-hidden rounded-xl border shadow-xl ${tone.panel}`}
    >
      <div className="flex">
        <div className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className={`text-sm font-semibold ${tone.title}`}>Custom Range</h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`rounded-md p-1 transition-colors ${tone.iconBtn}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-4 flex items-center gap-2">
            {renderField('start', 'Start Date', startText)}
            <ArrowRight className={`h-4 w-4 shrink-0 ${tone.muted}`} aria-hidden />
            {renderField('end', 'End Date', endText)}
          </div>

          <DatePicker
            key={view.key}
            inline
            selectsRange
            // A lone end is passed as the start, otherwise the library swallows the click.
            startDate={start ?? end}
            endDate={start ? end : null}
            openToDate={view.date}
            onChange={handleCalendarChange}
            onMonthChange={(date) => {
              shownMonthRef.current = startOfMonth(date);
            }}
            minDate={bounds?.start}
            maxDate={bounds?.end}
            monthsShown={MONTHS_SHOWN}
            calendarClassName={`cr-calendar ${darkMode ? 'cr-dark' : ''}`}
            renderCustomHeader={({
              monthDate,
              customHeaderCount,
              decreaseMonth,
              increaseMonth,
              prevMonthButtonDisabled,
              nextMonthButtonDisabled,
            }) => (
              <div className="flex items-center justify-between pb-1">
                {customHeaderCount === 0 ? (
                  <button
                    type="button"
                    onClick={decreaseMonth}
                    disabled={prevMonthButtonDisabled}
                    aria-label="Previous month"
                    className={`rounded-md p-1 transition-colors disabled:opacity-30 ${tone.iconBtn}`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="w-6" />
                )}

                {/* Month menu lets users leap across the year without paging. */}
                <div className="relative">
                  <select
                    aria-label="Jump to month"
                    value={format(monthDate, 'yyyy-MM')}
                    onChange={(e) => {
                      const target = monthOptions.find((m) => format(m, 'yyyy-MM') === e.target.value);
                      if (target) jumpTo(target, customHeaderCount === MONTHS_SHOWN - 1);
                    }}
                    className={`cursor-pointer appearance-none rounded-md border py-1 pl-2.5 pr-7 text-sm font-semibold shadow-sm outline-none transition-colors focus-visible:border-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500/30 ${tone.title} ${
                      darkMode
                        ? 'border-gray-600 bg-gray-900 hover:border-gray-500'
                        : 'border-gray-300 bg-white hover:border-indigo-400'
                    }`}
                  >
                    {!monthOptions.some((m) => isSameMonth(m, monthDate)) && (
                      <option value={format(monthDate, 'yyyy-MM')}>{format(monthDate, 'MMMM yyyy')}</option>
                    )}
                    {monthOptions.map((m) => (
                      <option key={m.getTime()} value={format(m, 'yyyy-MM')}>
                        {format(m, 'MMMM yyyy')}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className={`pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
                      darkMode ? 'text-gray-300' : 'text-gray-600'
                    }`}
                    aria-hidden
                  />
                </div>

                {customHeaderCount === MONTHS_SHOWN - 1 ? (
                  <button
                    type="button"
                    onClick={increaseMonth}
                    disabled={nextMonthButtonDisabled}
                    aria-label="Next month"
                    className={`rounded-md p-1 transition-colors disabled:opacity-30 ${tone.iconBtn}`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <span className="w-6" />
                )}
              </div>
            )}
          />
        </div>
      </div>

      <div className={`flex items-center justify-between gap-4 border-t px-4 py-3 ${tone.divider}`}>
        <div className="min-w-0" aria-live="polite">
          {renderSummary()}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {(startText || endText) && (
            <button
              type="button"
              onClick={clearAll}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${tone.secondary}`}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${tone.secondary}`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={!canApply}
            className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition-colors ${
              canApply
                ? 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
                : `cursor-not-allowed ${tone.disabled}`
            }`}
          >
            Apply
          </button>
        </div>
      </div>

      <style>{`
        .cr-calendar {
          --cr-accent: #4f46e5;
          --cr-accent-soft: #eef2ff;
          --cr-accent-soft-text: #3730a3;
          --cr-text: #111827;
          --cr-muted: #6b7280;
          --cr-disabled: #d1d5db;
          --cr-hover: #f3f4f6;
          display: flex;
          gap: 1.5rem;
          font-family: inherit;
          border: none;
          background: transparent;
          color: var(--cr-text);
        }
        .cr-calendar.cr-dark {
          --cr-accent: #6366f1;
          --cr-accent-soft: rgba(99, 102, 241, 0.2);
          --cr-accent-soft-text: #c7d2fe;
          --cr-text: #e5e7eb;
          --cr-muted: #9ca3af;
          --cr-disabled: #4b5563;
          --cr-hover: #374151;
        }
        .cr-calendar .react-datepicker__month-container { float: none; }
        .cr-calendar .react-datepicker__header {
          background: transparent;
          border: none;
          padding: 0;
        }
        .cr-calendar .react-datepicker__day-names { margin: 0.25rem 0 0; display: flex; }
        .cr-calendar .react-datepicker__day-name {
          width: 2.25rem;
          margin: 0;
          line-height: 2rem;
          font-size: 0.6875rem;
          font-weight: 600;
          text-transform: uppercase;
          color: var(--cr-muted);
        }
        .cr-calendar .react-datepicker__month { margin: 0; }
        .cr-calendar .react-datepicker__week { display: flex; }
        .cr-calendar .react-datepicker__day {
          width: 2.25rem;
          margin: 1px 0;
          line-height: 2.25rem;
          border-radius: 9999px;
          font-size: 0.8125rem;
          color: var(--cr-text);
          font-variant-numeric: tabular-nums;
        }
        .cr-calendar .react-datepicker__day:not(.react-datepicker__day--in-range):not(.react-datepicker__day--in-selecting-range):hover {
          background: var(--cr-hover);
        }
        .cr-calendar .react-datepicker__day:focus-visible { outline: 2px solid var(--cr-accent); outline-offset: -2px; }
        .cr-calendar .react-datepicker__day--today { font-weight: 700; color: var(--cr-accent); }
        .cr-calendar .react-datepicker__day--outside-month { visibility: hidden; pointer-events: none; }
        .cr-calendar .react-datepicker__day--keyboard-selected { background: transparent; }
        .cr-calendar .react-datepicker__month .react-datepicker__day--in-range,
        .cr-calendar .react-datepicker__month .react-datepicker__day--in-selecting-range {
          background: var(--cr-accent-soft);
          color: var(--cr-accent-soft-text);
          border-radius: 0;
        }
        .cr-calendar .react-datepicker__month .react-datepicker__day--range-start,
        .cr-calendar .react-datepicker__month .react-datepicker__day--range-end,
        .cr-calendar .react-datepicker__month .react-datepicker__day--selecting-range-start,
        .cr-calendar .react-datepicker__month .react-datepicker__day--selecting-range-end {
          background: var(--cr-accent);
          color: #fff;
          font-weight: 600;
        }
        .cr-calendar .react-datepicker__month .react-datepicker__day--range-start,
        .cr-calendar .react-datepicker__month .react-datepicker__day--selecting-range-start { border-radius: 9999px 0 0 9999px; }
        .cr-calendar .react-datepicker__month .react-datepicker__day--range-end,
        .cr-calendar .react-datepicker__month .react-datepicker__day--selecting-range-end { border-radius: 0 9999px 9999px 0; }
        .cr-calendar .react-datepicker__month .react-datepicker__day--range-start.react-datepicker__day--range-end,
        .cr-calendar .react-datepicker__month .react-datepicker__day--selecting-range-start.react-datepicker__day--selecting-range-end {
          border-radius: 9999px;
        }
        .cr-calendar .react-datepicker__day--disabled,
        .cr-calendar .react-datepicker__day--disabled:hover {
          background: transparent;
          color: var(--cr-disabled);
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};
