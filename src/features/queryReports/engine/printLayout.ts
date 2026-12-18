// Print layout (brief screen 3, Print tab; decision 65): rows grouped under headings, subtotals per group, a page break per
// group, portrait or landscape. It is what the PDF prints. Pure TypeScript.

import { formatCell } from '../workspace/format';
import type { ExportTable } from './files';
import type { ColumnFormat } from './visual';

export interface PrintOptions {
  /** Output column name to group by, or null for a flat list. */
  groupBy: string | null;
  /** A subtotal row per group (and a total row) for numeric columns. */
  subtotals: boolean;
  /** Start each group on a new page. */
  pageBreak: boolean;
  orientation: 'portrait' | 'landscape';
}

export const DEFAULT_PRINT: PrintOptions = { groupBy: null, subtotals: false, pageBreak: false, orientation: 'portrait' };

export interface PrintGroup {
  /** The group's value ("" when the report isn't grouped). */
  label: string;
  rows: string[][];
  /** Subtotal cells, aligned with `columns` (null = nothing to total). */
  subtotal: Array<string | null> | null;
}

export interface PrintLayout {
  /** Columns that print (the group-by column becomes the heading). */
  columns: Array<{ name: string; numeric: boolean }>;
  groupColumn: string | null;
  groups: PrintGroup[];
  total: Array<string | null> | null;
  rowCount: number;
  orientation: PrintOptions['orientation'];
  pageBreak: boolean;
}

/** Choices for "Group by": any column that isn't numeric (grouping by a measure makes one heading per row). */
export const groupableColumns = (t: ExportTable): string[] => t.columns.filter((c) => c.kind !== 'number').map((c) => c.name);

export function buildPrintLayout(t: ExportTable, opts: PrintOptions, formats: Record<string, ColumnFormat | undefined>, timeZone: string): PrintLayout {
  const groupIdx = opts.groupBy ? t.columns.findIndex((c) => c.name === opts.groupBy) : -1;
  const shown = t.columns.map((_, i) => i).filter((i) => i !== groupIdx);
  const columns = shown.map((i) => ({ name: t.columns[i].name, numeric: t.columns[i].kind === 'number' }));

  const totalsFor = (rowIdx: number[]): Array<string | null> =>
    shown.map((i) => {
      const c = t.columns[i];
      if (c.kind !== 'number') return null;
      let sum = 0;
      let any = false;
      for (const r of rowIdx) {
        const v = t.raw[r][i];
        if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) {
          sum += Number(v);
          any = true;
        }
      }
      return any ? formatCell(sum, 'number', formats[c.name], timeZone) : null;
    });

  const order: string[] = [];
  const byKey = new Map<string, number[]>();
  t.text.forEach((row, r) => {
    const key = groupIdx >= 0 ? row[groupIdx] || '(blank)' : '';
    if (!byKey.has(key)) {
      byKey.set(key, []);
      order.push(key);
    }
    byKey.get(key)!.push(r);
  });
  if (groupIdx >= 0) order.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));

  const groups: PrintGroup[] = order.map((key) => {
    const idx = byKey.get(key)!;
    return { label: key, rows: idx.map((r) => shown.map((i) => t.text[r][i])), subtotal: opts.subtotals && groupIdx >= 0 ? totalsFor(idx) : null };
  });
  const everyRow = t.text.map((_, r) => r);
  return {
    columns,
    groupColumn: groupIdx >= 0 ? t.columns[groupIdx].name : null,
    groups,
    total: opts.subtotals ? totalsFor(everyRow) : null,
    rowCount: t.text.length,
    orientation: opts.orientation,
    pageBreak: opts.pageBreak && groupIdx >= 0,
  };
}

/**
 * Column widths as fractions of the table (sum 1), shared by the PDF and the print preview so a date that fits on one line in the file
 * fits in the preview too (Prompt 3b item 22). A column is as wide as its longest text (header or one of the first rows), within limits,
 * so dates and numbers never wrap while long text takes the rest.
 */
export function columnWidths(layout: Pick<PrintLayout, 'columns' | 'groups' | 'total'>): number[] {
  const MIN = 6;
  const MAX = 34;
  const weights = layout.columns.map((c) => Math.min(MAX, Math.max(MIN, Math.ceil(c.name.length * 1.1) + 1)));
  let seen = 0;
  for (const g of layout.groups) {
    for (const r of g.rows) {
      if (seen++ >= 200) break;
      r.forEach((v, i) => { weights[i] = Math.min(MAX, Math.max(weights[i], Math.ceil((v ?? '').length * 1.1) + 2)); });
    }
  }
  layout.total?.forEach((v, i) => { weights[i] = Math.min(MAX, Math.max(weights[i], Math.ceil((v ?? '').length * 1.1) + 2)); });
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  return weights.map((w) => w / sum);
}

/**
 * Prompt 3b item 16: the PDF never hyphenates. A word that is wider than its column (an email, a code, an ID) is cut into lines
 * with a line break and no added character, preferably after "@", ".", "-", "_" or "/". `maxChars` is how many characters fit
 * in the column. Spaces still wrap normally.
 */
export function breakLongWords(text: string, maxChars: number): string {
  const limit = Math.max(4, Math.floor(maxChars));
  return text.split(' ').map((word) => {
    if (word.length <= limit) return word;
    const lines: string[] = [];
    let rest = word;
    while (rest.length > limit) {
      const head = rest.slice(0, limit);
      const at = Math.max(head.lastIndexOf('@'), head.lastIndexOf('.'), head.lastIndexOf('-'), head.lastIndexOf('_'), head.lastIndexOf('/'));
      const cut = at >= Math.floor(limit / 2) ? at + 1 : limit;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    lines.push(rest);
    return lines.join('\n');
  }).join(' ');
}

/** Characters that fit in each column of the PDF table: column width in points over a cautious character width (0.55 em). */
export function columnCharLimits(widths: number[], pageWidthPt: number, fontSizePt: number, cellPaddingPt: number): number[] {
  return widths.map((w) => Math.max(4, Math.floor((w * pageWidthPt - cellPaddingPt * 2) / (fontSizePt * 0.55))));
}
