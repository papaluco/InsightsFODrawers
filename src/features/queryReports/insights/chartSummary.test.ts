import { describe, expect, it } from 'vitest';
import { newWidget } from '../engine/widget';
import { chartSummary, shortLabel, wholeNumbersOnly } from './chartSummary';

const widget = newWidget('bar', { x: { field: 'Vendor' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs by vendor');
const data = { points: [{ x: 'Northstar SIS', series: null, y: 240 }, { x: 'HR Ledger', series: null, y: 21 }, { x: 'PayLane', series: null, y: 30 }], series: [], xs: [], truncated: false, sql: '' };

describe('chart text alternative (Prompt 6)', () => {
  it('names the number of categories, the most and the least', () => {
    expect(chartSummary(widget, data, false)).toBe('Bar chart of Runs by Vendor: 3 categories; the most is Northstar SIS (240), the least is HR Ledger (21).');
    expect(chartSummary(widget, { ...data, points: [] }, false)).toMatch(/no rows/);
  });
  it('shortens long category labels but keeps short ones', () => {
    expect(shortLabel('Coinwell Payments International')).toBe('Coinwell Paymen…');
    expect(shortLabel('HR Ledger')).toBe('HR Ledger');
  });
  it('counts use whole-number ticks; a sum of decimals does not', () => {
    expect(wholeNumbersOnly(widget, [1.5])).toBe(true);
    const sum = newWidget('bar', { x: { field: 'Vendor' }, y: { field: 'Revenue', aggregate: 'SUM', label: 'Revenue' } }, '');
    expect(wholeNumbersOnly(sum, [1.5, 2])).toBe(false);
    expect(wholeNumbersOnly(sum, [1, 2])).toBe(true);
  });
});
