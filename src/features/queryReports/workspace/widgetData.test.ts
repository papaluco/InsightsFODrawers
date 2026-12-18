import { describe, expect, it } from 'vitest';
import type { QueryRunResult } from '../service/queryReportsService';
import { assemblePivot, pivotCellKey, pivotRowKey, shapeGrouped, wideRows } from './widgetData';

const result = (cols: string[], rows: Array<Record<string, unknown>>, truncated = false): QueryRunResult => ({
  columns: cols.map((name) => ({ name, type: 'text' })), rows, rowCount: rows.length, truncated, rowLimit: 2000, durationMs: 1,
});

describe('shaping database results for charts', () => {
  it('turns grouped rows into points, series and a wide table for the chart library', () => {
    const d = shapeGrouped(result(['x', 'series', 'y'], [
      { x: '2026-12-07', series: 'Success', y: 10 }, { x: '2026-12-07', series: 'Error', y: 2 }, { x: '2026-12-08', series: 'Success', y: '7' },
    ]), 'SELECT');
    expect(d.series).toEqual(['Success', 'Error']);
    expect(d.xs).toEqual(['2026-12-07', '2026-12-08']);
    expect(wideRows(d)).toEqual([{ x: '2026-12-07', Success: 10, Error: 2 }, { x: '2026-12-08', Success: 7, Error: 0 }]);
  });
  it('without a series each x has one y', () => {
    const d = shapeGrouped(result(['x', 'y'], [{ x: 'A', y: 3 }, { x: null, y: 1 }]), 'SELECT');
    expect(wideRows(d)).toEqual([{ x: 'A', y: 3 }, { x: null, y: 1 }]);
  });
});

describe('assembling a pivot from SQL results (no arithmetic on the data)', () => {
  const def = { rows: ['Vendor'], columns: 'Status', values: { aggregate: 'COUNT' as const, label: 'Runs' }, totals: true };
  const p = assemblePivot(def, {
    cells: result(['r1', 'c', 'v'], [{ r1: 'Northstar', c: 'Error', v: 2 }, { r1: 'Northstar', c: 'Success', v: 20 }, { r1: 'Meridian', c: 'Success', v: 9 }, { r1: null, c: 'Success', v: 1 }]),
    rowTotals: result(['r1', 'v'], [{ r1: 'Northstar', v: 22 }, { r1: 'Meridian', v: 9 }, { r1: null, v: 1 }]),
    columnTotals: result(['c', 'v'], [{ c: 'Error', v: 2 }, { c: 'Success', v: 30 }]),
    grand: result(['v'], [{ v: 32 }]),
  });
  it('orders rows and columns, and fills cells', () => {
    expect(p.rowKeys).toEqual([['(blank)'], ['Meridian'], ['Northstar']]);
    expect(p.columnKeys).toEqual(['Error', 'Success']);
    expect(p.cells.get(pivotCellKey(['Northstar'], 'Error'))).toBe(2);
    expect(p.cells.get(pivotCellKey(['Meridian'], 'Error'))).toBeUndefined();
  });
  it('takes the totals the database computed', () => {
    expect(p.rowTotals?.get(pivotRowKey(['Northstar']))).toBe(22);
    expect(p.columnTotals?.get('Success')).toBe(30);
    expect(p.grand).toBe(32);
  });
  it('rows only (no column field) is one value per row', () => {
    const q = assemblePivot({ ...def, columns: null, totals: false }, { cells: result(['r1', 'v'], [{ r1: 'A', v: 4 }]) });
    expect(q.columnKeys).toEqual([]);
    expect(q.cells.get(pivotCellKey(['A'], null))).toBe(4);
    expect(q.grand).toBeNull();
  });
});
