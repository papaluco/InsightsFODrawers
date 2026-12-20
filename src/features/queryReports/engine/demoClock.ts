// Fixed "today" for the Query Reports prototype (plan section 7, feature-notes "Fixed today").
// Wednesday, December 9, 2026, 8:15 AM Central = 14:15 UTC. The seed data (qr_demo) has no run later than this.
// Separate from Goals' DEMO_TODAY (same day) and Performance Comparison's DEMO_AS_OF_DATE.
// Production uses the real clock; every rule takes `now` as an argument so it can be tested near midnight
// and at the school-year rollover.

export const QR_DEMO_NOW_ISO = '2026-12-09T14:15:00Z';
export const QR_DEMO_NOW = new Date(QR_DEMO_NOW_ISO);

/** Wall-clock parts of an instant in an IANA time zone. */
export interface ZonedParts {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // ISO: Monday = 1 … Sunday = 7
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let f = formatterCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    formatterCache.set(timeZone, f);
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

export function zonedParts(instant: Date, timeZone: string): ZonedParts {
  const parts = formatterFor(timeZone).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
    hour: Number(get('hour')),
    minute: Number(get('minute')),
    second: Number(get('second')),
    weekday: WEEKDAYS[get('weekday')] ?? 1,
  };
}

/** Offset of the zone from UTC at an instant, in minutes (Central in winter = -360). */
export function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60000);
}

/** The UTC instant of a wall-clock time in a zone (handles DST by re-checking the offset). */
export function zonedToUtc(year: number, month: number, day: number, hour: number, minute: number, timeZone: string): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute, 0);
  let guess = wall - zoneOffsetMinutes(new Date(wall), timeZone) * 60000;
  guess = wall - zoneOffsetMinutes(new Date(guess), timeZone) * 60000;
  return new Date(guess);
}

/** A plain calendar date (no time, no zone). */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

export function toCalendarDate(iso: string): CalendarDate {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function calendarDateIso(d: CalendarDate): string {
  return `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function addDays(d: CalendarDate, days: number): CalendarDate {
  const t = new Date(Date.UTC(d.year, d.month - 1, d.day + days));
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return calendarDateIso(a).localeCompare(calendarDateIso(b));
}

/** The district's local calendar date at an instant. */
export function localDate(instant: Date, timeZone: string): CalendarDate {
  const p = zonedParts(instant, timeZone);
  return { year: p.year, month: p.month, day: p.day };
}

/** UTC instant of local midnight at the start of a calendar date. */
export function startOfLocalDay(d: CalendarDate, timeZone: string): Date {
  return zonedToUtc(d.year, d.month, d.day, 0, 0, timeZone);
}

// --- The demo clock ticks from the fixed "today" -----------------------------------------------------------
// The prototype's "now" starts at QR_DEMO_NOW when the page loads and moves forward in real time, so saves and runs get
// distinct timestamps that still fall on the demo day. Rules never read this directly: they take `now` as an argument.
const APP_STARTED = Date.now();
export const demoNow = (): Date => new Date(QR_DEMO_NOW.getTime() + (Date.now() - APP_STARTED));
