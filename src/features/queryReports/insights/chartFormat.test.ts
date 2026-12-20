import { describe, expect, it } from 'vitest';
import { newWidget, type ColumnInfo } from '../engine/widget';
import { seriesColor, suggestTitle, xLabel, SERIES_COLORS } from './chartFormat';

const columns: ColumnInfo[] = [{ name: 'Run started', type: 'timestamp without time zone' }, { name: 'Status', type: 'text' }];

describe('chart labels', () => {
  it('shows dates by bucket: day, week, month and school year', () => {
    expect(xLabel('2026-12-09', 'day', true)).toBe('12/09/2026');
    expect(xLabel('2026-12-07T00:00:00', 'week', true)).toBe('12/07/2026');
    expect(xLabel('2026-12-01', 'month', true)).toBe('12/2026');
    expect(xLabel(2026, 'schoolYear', true)).toBe('SY 2026–27');
  });
  it('leaves text as it is and names a blank one', () => {
    expect(xLabel('Success', undefined, false)).toBe('Success');
    expect(xLabel(null, undefined, false)).toBe('(blank)');
  });
  it('colors cycle through the palette', () => {
    expect(seriesColor(0)).toBe(SERIES_COLORS[0]);
    expect(seriesColor(SERIES_COLORS.length)).toBe(SERIES_COLORS[0]);
  });
  it('suggests a title from the mapping', () => {
    const byDay = newWidget('line', { x: { field: 'Run started', bucket: 'day' }, y: { aggregate: 'COUNT', label: 'Runs' } });
    expect(suggestTitle(byDay, columns)).toBe('Runs per day');
    const byStatus = newWidget('bar', { x: { field: 'Status' }, y: { aggregate: 'COUNT', label: 'Runs' } });
    expect(suggestTitle(byStatus, columns)).toBe('Runs by Status');
    expect(suggestTitle(newWidget('card', { y: { aggregate: 'COUNT', label: 'Errors' } }), columns)).toBe('Errors');
  });
});

import { AA_GRAPHIC, AA_TEXT, contrastRatio } from './contrast';
describe('chart colours meet WCAG AA (Prompt 4 item 27)', () => {
  it('series colours are at least 3:1 against white', () => {
    for (const c of SERIES_COLORS) expect(contrastRatio(c, '#FFFFFF'), c).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });
  it('chart text colours are at least 4.5:1 against white', () => {
    for (const c of ['#334155', '#475569', '#0F172A', '#64748B']) expect(contrastRatio(c, '#FFFFFF'), c).toBeGreaterThanOrEqual(AA_TEXT);
  });
});
