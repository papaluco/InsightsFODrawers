// Display formatting for result cells (brief screen 4: "Format: By type: number, currency, percent, date style").
// Formatting changes how a value looks, never the query. Stored timestamps are UTC and show in the district's time zone;
// plain dates (no time) are shown as they are. Pure TypeScript.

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

const dtf = new Map<string, Intl.DateTimeFormat>();
const dateFormatter = (tz: string | undefined, style: NonNullable<ColumnFormat['dateStyle']>): Intl.DateTimeFormat => {
  const key = `${tz ?? 'utc'}|${style}`;
  let f = dtf.get(key);
  if (!f) {
    const opts: Intl.DateTimeFormatOptions =
      style === 'short' ? { year: 'numeric', month: 'numeric', day: 'numeric' }
      : style === 'long' ? { year: 'numeric', month: 'long', day: 'numeric' }
      : style === 'dateTime' ? { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
      : { year: 'numeric', month: 'short', day: 'numeric' };
    f = new Intl.DateTimeFormat('en-US', { ...opts, ...(tz ? { timeZone: tz } : {}) });
    dtf.set(key, f);
  }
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
    const style = format?.kind === 'date' ? format.dateStyle ?? 'medium' : kind === 'timestamp' ? 'dateTime' : 'medium';
    return dateFormatter(kind === 'timestamp' ? timeZone : 'UTC', style).format(date);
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
