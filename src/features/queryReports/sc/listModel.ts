// Query Reports list (brief screen 1) and Templates list (screen 2): filtering, sorting, labels. Pure TypeScript.

import type { ExportTable } from '../engine/files';
import type { ReportMode, ReportModule, SavedReport } from '../service/reportsService';

export interface ListFilters {
  name: string;
  module: '' | ReportModule;
  mode: '' | ReportMode;
  scheduled: '' | 'Yes' | 'No';
  distributed: '' | 'Email' | 'Inbox' | 'FTP' | 'SFTP';
  ownerUserId: '' | number;
}

export const EMPTY_FILTERS: ListFilters = { name: '', module: '', mode: '', scheduled: '', distributed: '', ownerUserId: '' };

export const MODULE_LABEL: Record<ReportModule, string> = { System: 'System', DataExchange: 'Data Exchange' };

/** Brief screen 1 filters: Name contains; Module; Mode; Scheduled; Distributed; Owner. */
export function filterReports(reports: SavedReport[], f: ListFilters): SavedReport[] {
  const name = f.name.trim().toLowerCase();
  return reports.filter(
    (r) =>
      (!name || r.name.toLowerCase().includes(name) || (r.description ?? '').toLowerCase().includes(name)) &&
      (!f.module || r.module === f.module) &&
      (!f.mode || r.mode === f.mode) &&
      (!f.scheduled || r.scheduled === (f.scheduled === 'Yes')) &&
      (!f.distributed || r.distributedMethods.includes(f.distributed)) &&
      (f.ownerUserId === '' || r.ownerUserId === f.ownerUserId),
  );
}

export type SortKey = 'name' | 'module' | 'mode' | 'scheduled' | 'distributed' | 'owner' | 'lastRun' | 'description' | 'version' | 'updated';
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

const sortValue = (r: SavedReport, key: SortKey): string | number => {
  switch (key) {
    case 'name': return r.name.toLowerCase();
    case 'module': return MODULE_LABEL[r.module];
    case 'mode': return r.mode;
    case 'scheduled': return r.scheduled ? 1 : 0;
    case 'distributed': return r.distributedMethods.join(',');
    case 'owner': return (r.ownerName ?? '').toLowerCase();
    case 'lastRun': return r.lastRun ?? '';
    case 'description': return (r.description ?? '').toLowerCase();
    case 'version': return r.templateVersion ?? 0;
    case 'updated': return r.updatedOn ?? r.createdOn;
  }
};

/** Default sort is Name ascending (brief). Blank values (never run) sort last whichever way. */
export function sortReports(rows: SavedReport[], sort: SortState): SavedReport[] {
  const dir = sort.dir === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = sortValue(a, sort.key);
    const bv = sortValue(b, sort.key);
    if (av === '' && bv !== '') return 1;
    if (bv === '' && av !== '') return -1;
    return (av < bv ? -1 : av > bv ? 1 : 0) * dir || a.name.localeCompare(b.name);
  });
}

export function nextSort(current: SortState, key: SortKey): SortState {
  return current.key === key ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' };
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();

/** "Dec 9, 2026, 7:50 AM" in the district's time zone (stored timestamps are UTC). */
export function formatDateTime(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return '';
  let f = fmtCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    fmtCache.set(timeZone, f);
  }
  return f.format(new Date(iso));
}

export function formatDate(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en-US', { timeZone, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
}

export function healthTooltip(r: SavedReport): string | null {
  if (r.health.status === 'Healthy') return null;
  return `${r.health.status}: ${r.health.issues.join(' ')}`;
}

/** "Weekly on Mon at 6:00 AM" for the workspace meta line. */
export function scheduleSummary(r: SavedReport): string | null {
  const s = r.schedule;
  if (!r.scheduled || !s) return null;
  const [h, m] = s.time_local.split(':').map(Number);
  const time = `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  const days = s.days.length === 7 ? 'daily' : s.days.length === 5 && !s.days.includes('Sat') && !s.days.includes('Sun') ? 'on weekdays' : `on ${s.days.join(', ')}`;
  return `${s.kind === 'Once' ? 'Once' : 'Recurring'} ${days} at ${time}`;
}

/** The list as a table for "Export the list": the columns the grid shows, as text. */
export function listExportTable(rows: SavedReport[], tab: 'reports' | 'templates', timeZone: string): ExportTable {
  const yn = (b: boolean) => (b ? 'Yes' : 'No');
  const defs: Array<[string, (r: SavedReport) => string]> =
    tab === 'reports'
      ? [
          ['Name', (r) => r.name], ['Module', (r) => MODULE_LABEL[r.module]], ['Mode', (r) => r.mode], ['Scheduled', (r) => yn(r.scheduled)],
          ['Distributed', (r) => yn(r.distributedMethods.length > 0)], ['Owner', (r) => r.ownerName ?? ''], ['Last run', (r) => formatDateTime(r.lastRun, timeZone)],
        ]
      : [
          ['Name', (r) => r.name], ['Module', (r) => MODULE_LABEL[r.module]], ['Description', (r) => r.description ?? ''],
          ['Version', (r) => String(r.templateVersion ?? '')], ['Updated', (r) => formatDate(r.updatedOn ?? r.createdOn, timeZone)],
        ];
  const text = rows.map((r) => defs.map(([, f]) => f(r)));
  return { columns: defs.map(([name]) => ({ name, kind: 'text' as const, pii: false })), raw: text, text };
}
