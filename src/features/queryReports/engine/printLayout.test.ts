import { describe, expect, it } from 'vitest';
import { buildExportTable } from './files';
import { buildPrintLayout, DEFAULT_PRINT, groupableColumns } from './printLayout';

const table = buildExportTable(
  {
    columns: [{ name: 'Site type', type: 'text' }, { name: 'Site', type: 'text' }, { name: 'Meals', type: 'integer' }, { name: 'Revenue', type: 'numeric' }],
    rows: [
      { 'Site type': 'Middle', Site: 'Pine MS', Meals: 100, Revenue: 250.5 },
      { 'Site type': 'Elementary', Site: 'Oak ES', Meals: 200, Revenue: 400 },
      { 'Site type': 'Elementary', Site: 'Elm ES', Meals: 50, Revenue: 99.5 },
      { 'Site type': null, Site: 'Annex', Meals: null, Revenue: null },
    ],
  },
  { Revenue: { kind: 'currency', decimals: 2 } },
  'UTC',
);

describe('Print layout (brief screen 3)', () => {
  it('lists only text columns for Group by', () => {
    expect(groupableColumns(table)).toEqual(['Site type', 'Site']);
  });
  it('without grouping it is one flat list', () => {
    const l = buildPrintLayout(table, DEFAULT_PRINT, {}, 'UTC');
    expect(l.groups).toHaveLength(1);
    expect(l.groupColumn).toBeNull();
    expect(l.total).toBeNull();
    expect(l.columns).toHaveLength(4);
  });
  it('groups rows under headings, sorted, with the group column removed from the rows', () => {
    const l = buildPrintLayout(table, { ...DEFAULT_PRINT, groupBy: 'Site type' }, {}, 'UTC');
    expect(l.groups.map((g) => g.label)).toEqual(['(blank)', 'Elementary', 'Middle']);
    expect(l.columns.map((c) => c.name)).toEqual(['Site', 'Meals', 'Revenue']);
    expect(l.groups[1].rows).toEqual([['Oak ES', '200', '$400.00'], ['Elm ES', '50', '$99.50']]);
  });
  it('subtotals each group and totals the report, using the column formats', () => {
    const l = buildPrintLayout(table, { ...DEFAULT_PRINT, groupBy: 'Site type', subtotals: true }, { Revenue: { kind: 'currency', decimals: 2 } }, 'UTC');
    expect(l.groups[1].subtotal).toEqual([null, '250', '$499.50']);
    expect(l.total).toEqual([null, '350', '$750.00']);
    expect(l.groups[0].subtotal).toEqual([null, null, null]);
  });
  it('a page break per group only applies when grouped, and orientation is carried through', () => {
    expect(buildPrintLayout(table, { ...DEFAULT_PRINT, pageBreak: true }, {}, 'UTC').pageBreak).toBe(false);
    const l = buildPrintLayout(table, { ...DEFAULT_PRINT, groupBy: 'Site', pageBreak: true, orientation: 'landscape' }, {}, 'UTC');
    expect(l.pageBreak).toBe(true);
    expect(l.orientation).toBe('landscape');
  });
});

import { columnWidths } from './printLayout';
describe('column widths shared by the PDF and the preview (Prompt 3b item 22)', () => {
  it('give a date column room for its text and sum to 1', () => {
    const w = columnWidths({
      columns: [{ name: 'Run started', numeric: false }, { name: 'Notes', numeric: false }],
      groups: [{ label: '', rows: [['12/09/2026 8:15 AM', 'ok']], subtotal: null }], total: null,
    });
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(w[0]).toBeGreaterThan(w[1]);
  });
});

import { breakLongWords } from './printLayout';
describe('long words in the PDF (Prompt 3b item 16)', () => {
  it('are cut with a line break and no added character, preferably after punctuation', () => {
    const out = breakLongWords('harper.galloway.demo-district@example.org', 16);
    expect(out.replace(/\n/g, '')).toBe('harper.galloway.demo-district@example.org');
    expect(out.split('\n').every((l) => l.length <= 16)).toBe(true);
    expect(out).not.toContain('-\n-');
  });
  it('leaves words that fit and spaces alone', () => {
    expect(breakLongWords('12/09/2026 8:15 AM', 18)).toBe('12/09/2026 8:15 AM');
  });
});
