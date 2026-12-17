import { describe, expect, it } from 'vitest';
import type { SavedReport } from '../service/reportsService';
import { EMPTY_FILTERS, filterReports, formatDateTime, nextSort, scheduleSummary, sortReports } from './listModel';

const base = {
  id: 'x', version: 1, description: null, product: 'SchoolCafe', scopeLevel: 'District', regionIds: [101], ownerUserId: 1, ownerName: 'Zed Owner',
  module: 'DataExchange', database: 'System', mode: 'Visual', visual: null, sqlText: null, parameters: [], views: [], defaultViewId: 'v1', templateOrigin: null,
  dependencies: { tables: [], columns: [] }, health: { status: 'Healthy', issues: [] }, createdBy: 1, createdByName: null, createdOn: '2026-11-01T00:00:00Z',
  updatedBy: null, updatedByName: null, updatedOn: null, isFavorite: false, lastRun: null, scheduled: false, schedule: null, distributedMethods: [], canEdit: true, canDelete: true,
  templateStatus: null, templateVersion: null, copies: null,
} as unknown as SavedReport;
const r = (o: Partial<SavedReport>): SavedReport => ({ ...base, ...o });

const rows = [
  r({ id: 'a', name: 'Weekly runs', module: 'DataExchange', mode: 'Visual', scheduled: true, distributedMethods: ['Email'], ownerUserId: 1, ownerName: 'Ann Smith', lastRun: '2026-12-07T12:00:00Z' }),
  r({ id: 'b', name: 'active sites', module: 'System', mode: 'Visual', ownerUserId: 2, ownerName: 'Bo Jones' }),
  r({ id: 'c', name: 'Duration (SQL)', module: 'DataExchange', mode: 'SQL', distributedMethods: ['SFTP'], ownerUserId: 1, ownerName: 'Ann Smith', lastRun: '2026-12-08T20:00:00Z' }),
];

describe('Query Reports list filters', () => {
  it('Name is a contains filter, ignoring case', () => expect(filterReports(rows, { ...EMPTY_FILTERS, name: 'SITES' }).map((x) => x.id)).toEqual(['b']));
  it('Module, Mode, Scheduled, Distributed and Owner narrow the list together', () => {
    expect(filterReports(rows, { ...EMPTY_FILTERS, module: 'DataExchange' }).map((x) => x.id)).toEqual(['a', 'c']);
    expect(filterReports(rows, { ...EMPTY_FILTERS, mode: 'SQL' }).map((x) => x.id)).toEqual(['c']);
    expect(filterReports(rows, { ...EMPTY_FILTERS, scheduled: 'Yes' }).map((x) => x.id)).toEqual(['a']);
    expect(filterReports(rows, { ...EMPTY_FILTERS, scheduled: 'No' }).map((x) => x.id)).toEqual(['b', 'c']);
    expect(filterReports(rows, { ...EMPTY_FILTERS, distributed: 'SFTP' }).map((x) => x.id)).toEqual(['c']);
    expect(filterReports(rows, { ...EMPTY_FILTERS, ownerUserId: 1, module: 'DataExchange', mode: 'Visual' }).map((x) => x.id)).toEqual(['a']);
  });
  it('empty filters keep everything', () => expect(filterReports(rows, EMPTY_FILTERS)).toHaveLength(3));
});

describe('sorting', () => {
  it('sorts by name ascending ignoring case (the default)', () => expect(sortReports(rows, { key: 'name', dir: 'asc' }).map((x) => x.id)).toEqual(['b', 'c', 'a']));
  it('keeps reports that never ran last, either way', () => {
    expect(sortReports(rows, { key: 'lastRun', dir: 'desc' }).map((x) => x.id)).toEqual(['c', 'a', 'b']);
    expect(sortReports(rows, { key: 'lastRun', dir: 'asc' }).map((x) => x.id)).toEqual(['a', 'c', 'b']);
  });
  it('clicking a header toggles direction, a new header starts ascending', () => {
    expect(nextSort({ key: 'name', dir: 'asc' }, 'name')).toEqual({ key: 'name', dir: 'desc' });
    expect(nextSort({ key: 'name', dir: 'desc' }, 'owner')).toEqual({ key: 'owner', dir: 'asc' });
  });
});

describe('formatting', () => {
  it('shows stored UTC timestamps in the district time zone', () => {
    expect(formatDateTime('2026-12-09T13:50:00Z', 'America/Chicago')).toBe('Dec 9, 2026, 7:50 AM');
    expect(formatDateTime('2026-12-09T13:50:00Z', 'America/New_York')).toBe('Dec 9, 2026, 8:50 AM');
    expect(formatDateTime(null, 'America/Chicago')).toBe('');
  });
  it('summarizes a schedule', () => {
    expect(scheduleSummary(r({ scheduled: true, schedule: { kind: 'Recurring', days: ['Mon'], time_local: '06:00:00', start_date: null, end_date: null } }))).toBe('Recurring on Mon at 6:00 AM');
    expect(scheduleSummary(r({ scheduled: true, schedule: { kind: 'Recurring', days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], time_local: '19:30', start_date: null, end_date: null } }))).toBe('Recurring on weekdays at 7:30 PM');
    expect(scheduleSummary(r({}))).toBeNull();
  });
});

describe('Export the list', () => {
  it('writes the grid columns as text', async () => {
    const { listExportTable } = await import('./listModel');
    const r = { name: 'Weekly, runs', module: 'DataExchange', mode: 'Visual', scheduled: true, distributedMethods: ['Email'], ownerName: 'Morgan Calloway', lastRun: null } as never;
    const t = listExportTable([r], 'reports', 'America/Chicago');
    expect(t.columns.map((c) => c.name)).toEqual(['Name', 'Module', 'Mode', 'Scheduled', 'Distributed', 'Owner', 'Last run']);
    expect(t.text[0].slice(0, 6)).toEqual(['Weekly, runs', 'Data Exchange', 'Visual', 'Yes', 'Yes', 'Morgan Calloway']);
  });
});
