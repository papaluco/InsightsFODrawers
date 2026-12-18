// The one place dates are written for people (Prompt 3b item 8): MM/DD/YYYY and h:mm AM/PM, everywhere: grids, meta lines,
// history, the inbox, charts, parameter hints and PDF footers. Stored timestamps are UTC and shown in the district's time zone; a
// plain calendar date (no time) is never shifted. File names keep yyyy-mm-dd on purpose (they sort). Pure TypeScript.

const cache = new Map<string, Intl.DateTimeFormat>();

function parts(at: Date, timeZone: string | undefined): Record<string, string> {
  const key = timeZone ?? 'utc';
  let f = cache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: timeZone ?? 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: 'numeric', minute: '2-digit', hour12: true });
    cache.set(key, f);
  }
  return Object.fromEntries(f.formatToParts(at).map((p) => [p.type, p.value]));
}

const toDate = (v: string | Date | null | undefined): Date | null => {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "12/09/2026 8:15 AM" */
export function formatDateTimeUS(v: string | Date | null | undefined, timeZone?: string): string {
  const d = toDate(v);
  if (!d) return '';
  const p = parts(d, timeZone);
  return `${p.month}/${p.day}/${p.year} ${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}

/** "12/09/2026" */
export function formatDateUS(v: string | Date | null | undefined, timeZone?: string): string {
  const d = toDate(v);
  if (!d) return '';
  const p = parts(d, timeZone);
  return `${p.month}/${p.day}/${p.year}`;
}

/** "8:15 AM" */
export function formatTimeUS(v: string | Date | null | undefined, timeZone?: string): string {
  const d = toDate(v);
  if (!d) return '';
  const p = parts(d, timeZone);
  return `${p.hour}:${p.minute} ${p.dayPeriod.toUpperCase()}`;
}

/** A calendar date as yyyy-mm-dd (or a full ISO string's date part) → "12/09/2026", with no time-zone shift. */
export function formatIsoDateUS(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${m[2]}/${m[3]}/${m[1]}` : iso ?? '';
}

/** "HH:mm" (24 hours) → "7:00 AM". */
export function formatClockUS(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
