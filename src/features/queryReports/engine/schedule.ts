// Scheduling rules for the Distribute drawer (brief screen 7, "Scheduling": Schedule yes/no, Once or Recurring, Start date,
// End date, Days, Time). Pure TypeScript: no React, no Supabase.
//
// A schedule's time is the district's local time (feature-notes: timestamps are stored as UTC and resolved in the district's
// time zone). The prototype has no background job; a "Run due schedules now" button stands in for it (plan 9.2).

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface ScheduleDef {
  kind: 'Once' | 'Recurring';
  /** yyyy-mm-dd, the district's calendar. */
  startDate: string;
  /** Recurring only. null = no end. */
  endDate: string | null;
  days: string[];
  /** HH:mm (or HH:mm:ss), district local time. */
  timeLocal: string;
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);

/** Offset (ms) of a zone from UTC at an instant: positive east of Greenwich. */
function zoneOffsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** A wall-clock date and time in a zone → the UTC instant. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - zoneOffsetMs(new Date(guess), timeZone);
  utc = guess - zoneOffsetMs(new Date(utc), timeZone); // second pass settles across a daylight-saving change
  return new Date(utc);
}

/** The calendar date and weekday of an instant in a zone. */
export function localDay(at: Date, timeZone: string): { date: string; weekday: Weekday } {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, weekday: get('weekday').slice(0, 3) as Weekday };
}

/** The first run after `after`, or null when the schedule has finished. */
export function nextOccurrence(s: ScheduleDef, after: Date, timeZone: string): Date | null {
  const time = s.timeLocal.slice(0, 5);
  if (s.kind === 'Once') {
    const at = zonedToUtc(s.startDate, time, timeZone);
    return at > after ? at : null;
  }
  if (!s.days.length) return null;
  const start = localDay(after, timeZone).date;
  let day = new Date(`${(s.startDate > start ? s.startDate : start)}T12:00:00Z`);
  for (let i = 0; i < 400; i++, day = new Date(day.getTime() + 86_400_000)) {
    const date = ymd(day);
    if (s.endDate && date > s.endDate) return null;
    const weekday = WEEKDAYS[(day.getUTCDay() + 6) % 7];
    if (!s.days.includes(weekday)) continue;
    const at = zonedToUtc(date, time, timeZone);
    if (at > after) return at;
  }
  return null;
}

/**
 * The instant a saved schedule is due. `nextRun` is set when the schedule is saved or has run; a seeded schedule without
 * one is due at its first occurrence after it was last saved.
 */
export function dueAt(s: ScheduleDef & { nextRun?: string | null; updatedOn?: string | null }, timeZone: string): Date | null {
  if (s.nextRun) return new Date(s.nextRun);
  return nextOccurrence(s, s.updatedOn ? new Date(s.updatedOn) : new Date(0), timeZone);
}

export const isDue = (s: Parameters<typeof dueAt>[0], now: Date, timeZone: string): boolean => {
  const at = dueAt(s, timeZone);
  return !!at && at <= now;
};

/** Messages for the Distribute drawer; empty = valid. */
export function validateSchedule(s: ScheduleDef): Record<string, string> {
  const e: Record<string, string> = {};
  if (!s.startDate) e.startDate = 'Choose a start date.';
  if (s.kind === 'Recurring') {
    // Custom Reports marks End Date required; the sample schedules run with no end, so a blank end date means "keeps running".
    if (s.endDate && s.startDate && s.endDate < s.startDate) e.endDate = 'The end date is before the start date.';
    if (!s.days.length) e.days = 'Choose at least one day.';
  }
  if (!s.timeLocal) e.timeLocal = 'Choose a time.';
  return e;
}
