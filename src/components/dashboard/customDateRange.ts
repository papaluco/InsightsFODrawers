import { addMonths, differenceInCalendarDays, format, isValid, parse, startOfMonth } from 'date-fns';

export const DATE_INPUT_FORMAT = 'MM/dd/yyyy';

export interface DateBounds {
  start: Date;
  end: Date;
}

export interface SchoolYearOption extends DateBounds {
  label: string;
}

export interface CustomRangeError {
  field: 'start' | 'end';
  message: string;
}

// Last Quarter = the three complete calendar months before the current month.
export const getLastQuarterRange = (today: Date = new Date()): DateBounds => ({
  start: new Date(today.getFullYear(), today.getMonth() - 3, 1),
  end: new Date(today.getFullYear(), today.getMonth(), 0),
});

// Masks free typing into MM/DD/YYYY so users can enter digits only.
export const maskDateInput = (raw: string): string => {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
};

export const parseDateInput = (value: string): Date | null => {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(value)) return null;
  const date = parse(value, DATE_INPUT_FORMAT, new Date());
  return isValid(date) ? date : null;
};

export const formatDateInput = (date: Date | null): string =>
  date ? format(date, DATE_INPUT_FORMAT) : '';

export const getOverallBounds = (years: DateBounds[]): DateBounds | null =>
  years.length
    ? {
        start: new Date(Math.min(...years.map((y) => y.start.getTime()))),
        end: new Date(Math.max(...years.map((y) => y.end.getTime()))),
      }
    : null;

export const findSchoolYear = <T extends DateBounds>(date: Date, years: T[]): T | undefined =>
  years.find((y) => date >= y.start && date <= y.end);

// First day of every month touching the bounds, oldest first; feeds the month jump menu.
export const getMonthsInBounds = (bounds: DateBounds): Date[] => {
  const months: Date[] = [];
  for (let m = startOfMonth(bounds.start); m <= bounds.end; m = addMonths(m, 1)) months.push(m);
  return months;
};

// Inclusive, so a single-day range counts as 1 day.
export const countRangeDays = (start: Date, end: Date): number =>
  differenceInCalendarDays(end, start) + 1;

// Same rules as the calendar: within the available academic years, end >= start, one academic year.
export const validateCustomRange = (
  startText: string,
  endText: string,
  academicYears: DateBounds[]
): CustomRangeError | null => {
  const start = parseDateInput(startText);
  if (!start) return { field: 'start', message: 'Enter a valid start date (MM/DD/YYYY).' };

  const end = parseDateInput(endText);
  if (!end) return { field: 'end', message: 'Enter a valid end date (MM/DD/YYYY).' };

  const overall = getOverallBounds(academicYears);
  if (overall) {
    const allowed = `${formatDateInput(overall.start)} and ${formatDateInput(overall.end)}`;

    if (start < overall.start || start > overall.end) {
      return { field: 'start', message: `Start date must be between ${allowed}.` };
    }
    if (end < overall.start || end > overall.end) {
      return { field: 'end', message: `End date must be between ${allowed}.` };
    }
  }

  if (end < start) {
    return { field: 'end', message: 'End date must be on or after the start date.' };
  }

  const year = findSchoolYear(start, academicYears);
  if (year && end > year.end) {
    return {
      field: 'end',
      message: `Start and end dates must be in the same school year (${formatDateInput(year.start)} - ${formatDateInput(year.end)}).`,
    };
  }

  return null;
};
