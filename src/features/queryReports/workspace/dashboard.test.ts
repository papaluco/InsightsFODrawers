import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW } from '../engine/demoClock';
import type { ParameterDef } from '../engine/parameters';
import { addWidget, cellCount, filterLine, nudgeCell, defaultFilterValues, moveCell, normalize, removeCell, resizeCell, scopeForWidget, setCellTitle, type DashboardFilter, type DashboardLayout } from './dashboard';

const cal = (regionId: number) => ({ regionId, timeZone: 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] });
const dateParam = (smart: string): ParameterDef => ({ name: 'DateRange', label: 'Run dates', type: 'dateRange', required: true, default: { smart }, semantic: 'Date', dependsOn: [] });
const filters: DashboardFilter[] = [
  { name: 'DateRange', label: 'Dates', type: 'dateRange', semantic: 'Date', default: { smart: 'Last30Days' }, appliesTo: ['w1'] },
  { name: 'District', label: 'Districts', type: 'multiSelect', semantic: 'District', default: 'all', appliesTo: 'all' },
];

describe('dashboard filters flow into widgets by meaning', () => {
  const base = { filters, allRegionIds: [101, 102, 103], calendarFor: cal, now: QR_DEMO_NOW };
  it('starts from the filters\' defaults', () => {
    expect(defaultFilterValues(filters)).toEqual({ dateSmart: 'Last30Days', districts: 'all' });
  });
  it('fills a date parameter and the districts in a widget the filters apply to', () => {
    const s = scopeForWidget({ ...base, values: { dateSmart: 'Last7Days', districts: [102] }, widgetId: 'w1', report: { parameters: [dateParam('ThisWeek')], regionIds: [] } });
    expect(s.regionIds).toEqual([102]);
    expect(s.appliedFilters).toEqual(['Districts', 'Dates']);
    expect(s.parameters.DateRange).toMatchObject({ start: expect.any(String), end: expect.any(String) });
    const own = scopeForWidget({ ...base, values: { dateSmart: 'Last30Days', districts: 'all' }, widgetId: 'w1', report: { parameters: [dateParam('ThisWeek')], regionIds: [] } });
    expect((s.parameters.DateRange as { start: string }).start).not.toBe((own.parameters.DateRange as { start: string }).start);
  });
  it('leaves a widget the date filter does not name on its own default (the errors card is always this week)', () => {
    const card = scopeForWidget({ ...base, values: { dateSmart: 'Last30Days', districts: 'all' }, widgetId: 'w_errors', report: { parameters: [dateParam('ThisWeek')], regionIds: [] } });
    const week = scopeForWidget({ ...base, values: { dateSmart: 'ThisWeek', districts: 'all' }, widgetId: 'w1', report: { parameters: [dateParam('ThisWeek')], regionIds: [] } });
    expect(card.parameters.DateRange).toEqual(week.parameters.DateRange);
    expect(card.appliedFilters).toEqual(['Districts']);
    expect(card.notApplied).toEqual(['Dates']);
  });
  it('ignores the date filter when the report has no date parameter', () => {
    const s = scopeForWidget({ ...base, values: { dateSmart: 'Last7Days', districts: 'all' }, widgetId: 'w1', report: { parameters: [], regionIds: [] } });
    expect(s.appliedFilters).toEqual(['Districts']);
    expect(s.notApplied).toEqual(['Dates']);
    expect(s.regionIds).toEqual([101, 102, 103]);
  });
});

const L = (...rows: Array<Array<[string, number]>>): DashboardLayout => ({ columns: 12, rows: rows.map((r) => ({ cells: r.map(([widgetId, span]) => ({ widgetId, span })) })) });

describe('dashboard layout (D3, D4)', () => {
  it('adds a widget as a new row, or next to the last widget', () => {
    expect(addWidget(L([['a', 12]]), 'b', 'newRow').rows).toHaveLength(2);
    expect(addWidget(L([['a', 8]]), 'b', 'nextToLast').rows[0].cells.map((c) => c.span)).toEqual([8, 4]);
    expect(addWidget(L([['a', 12]]), 'b', 'nextToLast').rows[0].cells.map((c) => c.span)).toEqual([6, 6]);
  });
  it('moves a widget into another row (sharing the width), or into a new row, and drops an emptied row', () => {
    const moved = moveCell(L([['a', 6], ['b', 6]], [['c', 12]]), { row: 1, cell: 0 }, { kind: 'cell', row: 0, index: 1 });
    expect(moved.rows).toHaveLength(1);
    expect(moved.rows[0].cells.map((c) => c.widgetId)).toEqual(['a', 'c', 'b']);
    expect(moved.rows[0].cells.map((c) => c.span).reduce((x, y) => x + y)).toBe(12);
    const apart = moveCell(L([['a', 6], ['b', 6]]), { row: 0, cell: 1 }, { kind: 'newRow', row: 1 });
    expect(apart.rows.map((r) => r.cells.map((c) => c.widgetId))).toEqual([['a'], ['b']]);
    expect(apart.rows[1].cells[0].span).toBe(12);
  });
  it('resizes within 12 columns and never below the minimum', () => {
    const wider = resizeCell(L([['a', 6], ['b', 6]]), { row: 0, cell: 0 }, 8);
    expect(wider.rows[0].cells.map((c) => c.span)).toEqual([8, 4]);
    expect(resizeCell(L([['a', 6], ['b', 6]]), { row: 0, cell: 0 }, 1).rows[0].cells[0].span).toBe(2);
    expect(resizeCell(L([['a', 6], ['b', 6]]), { row: 0, cell: 0 }, 12).rows[0].cells.map((c) => c.span).reduce((x, y) => x + y)).toBeLessThanOrEqual(12);
  });
  it('removes a widget and sets its title', () => {
    expect(cellCount(removeCell(L([['a', 6], ['b', 6]]), { row: 0, cell: 0 }))).toBe(1);
    expect(setCellTitle(L([['a', 12]]), { row: 0, cell: 0 }, '  Runs  ').rows[0].cells[0].title).toBe('Runs');
    expect(setCellTitle(L([['a', 12]]), { row: 0, cell: 0 }, ' ').rows[0].cells[0].title).toBeUndefined();
  });
  it('re-spreads a row that holds more than 12 columns', () => {
    expect(normalize(L([['a', 8], ['b', 8]])).rows[0].cells.map((c) => c.span)).toEqual([6, 6]);
  });
});

describe('the filter line (Prompt 6 item 52)', () => {
  it('says how many widgets each filter applies to, in one wording', () => {
    expect(filterLine(filters, 4)).toBe('Dates apply to 1 of 4 widgets. Districts apply to 4 of 4 widgets.');
  });
});

describe('moving a widget with the keyboard (Prompt 6, accessibility)', () => {
  it('swaps within a row and crosses into the next or previous row at the ends', () => {
    const l = L([['a', 6], ['b', 6]], [['c', 12]]);
    expect(nudgeCell(l, { row: 0, cell: 0 }, 1).rows[0].cells.map((c) => c.widgetId)).toEqual(['b', 'a']);
    expect(nudgeCell(l, { row: 0, cell: 1 }, 1).rows[1].cells.map((c) => c.widgetId)).toEqual(['b', 'c']);
    expect(nudgeCell(l, { row: 1, cell: 0 }, -1).rows[0].cells.map((c) => c.widgetId)).toEqual(['a', 'b', 'c']);
    expect(nudgeCell(l, { row: 0, cell: 0 }, -1)).toBe(l);
  });
});
