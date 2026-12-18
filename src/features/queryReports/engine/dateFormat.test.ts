import { describe, expect, it } from 'vitest';
import { formatClockUS, formatDateTimeUS, formatDateUS, formatIsoDateUS, formatTimeUS } from './dateFormat';

describe('dates for people: MM/DD/YYYY h:mm AM/PM (Prompt 3b item 8)', () => {
  const at = '2026-12-09T14:15:00Z';
  it('shows a timestamp in the district\'s time zone', () => {
    expect(formatDateTimeUS(at, 'America/Chicago')).toBe('12/09/2026 8:15 AM');
    expect(formatDateTimeUS(at, 'America/New_York')).toBe('12/09/2026 9:15 AM');
    expect(formatDateTimeUS('2026-12-09T23:30:00Z', 'America/Denver')).toBe('12/09/2026 4:30 PM');
  });
  it('zero-pads the month and day, not the hour, and rolls the date over with the zone', () => {
    expect(formatDateTimeUS('2026-01-05T13:05:00Z', 'America/Chicago')).toBe('01/05/2026 7:05 AM');
    expect(formatDateUS('2026-12-10T03:30:00Z', 'America/Chicago')).toBe('12/09/2026');
  });
  it('writes noon and midnight as 12', () => {
    expect(formatTimeUS('2026-12-09T18:00:00Z', 'America/Chicago')).toBe('12:00 PM');
    expect(formatTimeUS('2026-12-09T06:00:00Z', 'America/Chicago')).toBe('12:00 AM');
  });
  it('does not shift a plain calendar date, and handles blanks', () => {
    expect(formatIsoDateUS('2026-12-09')).toBe('12/09/2026');
    expect(formatIsoDateUS(null)).toBe('');
    expect(formatDateTimeUS(null)).toBe('');
    expect(formatDateTimeUS('nonsense')).toBe('');
  });
  it('writes a 24-hour time of day as h:mm AM/PM', () => {
    expect(formatClockUS('07:00')).toBe('7:00 AM');
    expect(formatClockUS('13:30')).toBe('1:30 PM');
    expect(formatClockUS('00:05')).toBe('12:05 AM');
  });
});
