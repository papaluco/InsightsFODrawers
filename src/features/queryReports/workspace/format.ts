// Display formatting for result cells (brief screen 4: "Format: By type: number, currency, percent, date style").
// Formatting changes how a value looks, never the query. Stored timestamps are UTC and show in the district's time zone;
// plain dates (no time) are shown as they are. Pure TypeScript.

import { formatDateTimeUS, formatDateUS } from '../engine/dateFormat';
import type { ColumnFormat } from '../engine/visual';

export type CellKind = 'text' | 'number' | 'timestamp' | 'date' | 'boolean';

/** Result column type (Postgres name from qr_run_query) → how to show it. */
export function cellKind(pgType: string): CellKind {
  const t = pgType.toLowerCase();
  if (t.startsWith('timestamp')) return 'timestamp';
  if (t === 'date') return 'date';
  if (t === 'boolean') return 'boolean';
  if (/^(integer|smallint|bigint|numeric|double|real|decimal)/.test(t)) return 'number';
  return 'text';
}

const longFmt = new Map<string, Intl.DateTimeFormat>();
const longDate = (tz: string): Intl.DateTimeFormat => {
  let f = longFmt.get(tz);
  if (!f) longFmt.set(tz, (f = new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'long', day: 'numeric' })));
  return f;
};

export function formatCell(value: unknown, kind: CellKind, format: ColumnFormat | undefined, timeZone: string): string {
  if (value === null || value === undefined) return '';
  if (kind === 'boolean') return value === true || value === 'true' ? 'Yes' : 'No';
  if (kind === 'timestamp' || kind === 'date') {
    const s = String(value);
    // Timestamps come back without a zone and are UTC; a bare date stays a calendar date.
    const date = kind === 'timestamp' ? new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`) : new Date(`${s.slice(0, 10)}T12:00:00Z`);
    if (Number.isNaN(date.getTime())) return s;
    // MM/DD/YYYY, with the time for a timestamp; "long" is the one spelled-out choice (Prompt 3b item 8).
    const style = format?.kind === 'date' ? format.dateStyle ?? 'medium' : kind === 'timestamp' ? 'dateTime' : 'medium';
    const zone = kind === 'timestamp' ? timeZone : 'UTC';
    if (style === 'long') return longDate(zone).format(date);
    return style === 'dateTime' ? formatDateTimeUS(date, zone) : formatDateUS(date, zone);
  }
  if (kind === 'number') {
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    const d = format?.decimals;
    switch (format?.kind) {
      case 'currency': return n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: d ?? 2, maximumFractionDigits: d ?? 2 });
      case 'percent': return `${(n * 100).toLocaleString('en-US', { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 0 })}%`;
      case 'number': return n.toLocaleString('en-US', { minimumFractionDigits: d ?? 0, maximumFractionDigits: d ?? 0 });
      default: return n.toLocaleString('en-US', { maximumFractionDigits: 4 });
    }
  }
  return String(value);
}

/** Sort value for a cell (numbers as numbers, everything else as text). */
export const sortKey = (value: unknown, kind: CellKind): number | string => {
  if (value === null || value === undefined) return '';
  return kind === 'number' ? Number(value) : String(value).toLowerCase();
};
