import { describe, expect, it } from 'vitest';
import { DEFAULT_PRINT } from '../engine/printLayout';
import { newWidget } from '../engine/widget';
import {
  addWidgetView, ensureViews, printSettings, removeView, renameView, replaceWidgetView, uniqueViewName, visibleViews, withPrintSettings, type ReportView,
} from './views';

const bar = newWidget('bar', { x: { field: 'Status' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs by status');
const pivot = newWidget('pivot', { pivot: { rows: ['Vendor'], columns: 'Status', values: { aggregate: 'COUNT', label: 'Runs' }, totals: true } });

describe('saved views (decision 65)', () => {
  it('every report has a Table view, first', () => {
    expect(ensureViews(undefined).map((v) => v.type)).toEqual(['table']);
    expect(ensureViews([{ id: 'v2', type: 'print', name: 'Print' }]).map((v) => v.type)).toEqual(['table', 'print']);
  });

  it('the Print view follows the Print tab settings, and appears once they differ from the defaults', () => {
    const views = ensureViews([]);
    expect(withPrintSettings(views, DEFAULT_PRINT)).toBe(views);
    const grouped = withPrintSettings(views, { ...DEFAULT_PRINT, groupBy: 'Import', subtotals: true });
    expect(grouped.map((v) => v.type)).toEqual(['table', 'print']);
    expect(printSettings(grouped)).toMatchObject({ groupBy: 'Import', subtotals: true, orientation: 'portrait' });
    // back to the defaults keeps the (now default) Print view rather than losing it
    expect(printSettings(withPrintSettings(grouped, DEFAULT_PRINT))).toEqual(DEFAULT_PRINT);
  });

  it('adds, renames, replaces and removes chart and pivot views; the Table view stays', () => {
    let views = ensureViews([]);
    const a = addWidgetView(views, 'Runs by status', bar);
    views = a.views;
    expect(a.view).toMatchObject({ type: 'widget', name: 'Runs by status' });
    const b = addWidgetView(views, 'Runs by status', pivot);
    expect(b.view.name).toBe('Runs by status (2)');
    views = renameView(b.views, b.view.id, 'Vendor by status');
    expect(views.find((v) => v.id === b.view.id)?.name).toBe('Vendor by status');
    const changed = { ...bar, top: 5 };
    expect(replaceWidgetView(views, a.view.id, changed).find((v) => v.id === a.view.id)?.widget?.top).toBe(5);
    expect(removeView(views, a.view.id).some((v) => v.id === a.view.id)).toBe(false);
    expect(removeView(views, 'v1').some((v) => v.type === 'table')).toBe(true);
    expect(renameView(views, 'v1', 'x').find((v) => v.type === 'table')?.name).toBe('Table');
  });

  it('SchoolCafé shows only Table and Print, whatever the switches say', () => {
    const views: ReportView[] = [...ensureViews([]), { id: 'v_print', type: 'print', name: 'Print' }, addWidgetView([], 'Chart', bar).view, addWidgetView([], 'Pivot', pivot).view];
    expect(visibleViews(views, { product: 'schoolcafe', chartView: true, pivotView: true }).map((v) => v.name)).toEqual(['Table', 'Print']);
  });

  it('Insights shows each widget view only while its switch is on, and nothing is deleted', () => {
    const chart = addWidgetView([], 'Chart', bar).view;
    const piv = addWidgetView([], 'Pivot', pivot).view;
    const views = [...ensureViews([]), chart, piv];
    const names = (chartView: boolean, pivotView: boolean) => visibleViews(views, { product: 'insights', chartView, pivotView }).map((v) => v.name);
    expect(names(true, true)).toEqual(['Table', 'Chart', 'Pivot']);
    expect(names(false, true)).toEqual(['Table', 'Pivot']);
    expect(names(true, false)).toEqual(['Table', 'Chart']);
    expect(names(false, false)).toEqual(['Table']);
    expect(views).toHaveLength(3); // switching off only hides
  });

  it('names stay unique', () => {
    expect(uniqueViewName([{ id: 'a', type: 'table', name: 'Table' }], 'table')).toBe('table (2)');
    expect(uniqueViewName([], '  ')).toBe('View');
  });
});

import { describeViews } from './views';
describe('describeViews (Prompt 4 item 28)', () => {
  const views = [{ id: 'v1', type: 'table', name: 'Table' }, { id: 'v2', type: 'print', name: 'Print' }, { id: 'v3', type: 'widget', name: 'Runs per day', widget: { type: 'bar' } }] as unknown as ReportView[];
  it('lists name and type, and leaves out charts and pivots in SchoolCafe', () => {
    expect(describeViews(views, true).map((v) => `${v.name}: ${v.kind}`)).toEqual(['Table: Table', 'Print: Print', 'Runs per day: Bar chart']);
    expect(describeViews(views, false).map((v) => v.name)).toEqual(['Table', 'Print']);
  });
});
