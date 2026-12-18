// Export files (brief: Export menu "Excel, CSV, delimited (current rows)"; Distribute "Format"; Download full data).
// Pure TypeScript: turns a result into delimited text or a real .xlsx (a minimal OOXML package in an uncompressed zip, so no
// package is needed; plan 9.1 #10 says an Excel writer package is proposed to the PO first, so this avoids adding one).
// PDF files are drawn by sc/export/ReportPdf.tsx from the Print layout.

import { cellKind, formatCell, type CellKind } from '../workspace/format';
import type { ColumnFormat } from './visual';

export type ExportFormat = 'CSV' | 'TAB-DELIMITED' | 'PIPED-DELIMITED' | 'EXCEL' | 'PDF';

/** One set of format labels, everywhere a format is named (Prompt 3b item 14). The ids are what is stored. */
export const FORMAT_LABEL: Record<ExportFormat, string> = {
  EXCEL: 'Excel (.xlsx)',
  CSV: 'CSV',
  'TAB-DELIMITED': 'Tab-delimited',
  'PIPED-DELIMITED': 'Pipe-delimited',
  PDF: 'PDF',
};

/** The Distribute and Email Now format lists, in the order of the export menu. */
export const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string }> = (['EXCEL', 'CSV', 'TAB-DELIMITED', 'PIPED-DELIMITED', 'PDF'] as const).map((id) => ({ id, label: FORMAT_LABEL[id] }));

export const FORMAT_INFO: Record<ExportFormat, { ext: string; mime: string; label: string }> = {
  CSV: { ext: 'csv', mime: 'text/csv;charset=utf-8', label: FORMAT_LABEL.CSV },
  'TAB-DELIMITED': { ext: 'tsv', mime: 'text/tab-separated-values;charset=utf-8', label: FORMAT_LABEL['TAB-DELIMITED'] },
  'PIPED-DELIMITED': { ext: 'txt', mime: 'text/plain;charset=utf-8', label: FORMAT_LABEL['PIPED-DELIMITED'] },
  EXCEL: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', label: FORMAT_LABEL.EXCEL },
  PDF: { ext: 'pdf', mime: 'application/pdf', label: FORMAT_LABEL.PDF },
};

/** The PDF lays out every row; past this it stops and says so (CSV and Excel carry everything). */
export const PDF_ROW_CAP = 2000;

export interface ExportColumn {
  name: string;
  kind: CellKind;
  /** Output column traced to PII (engine outputs[].pii). */
  pii: boolean;
}

export interface ExportTable {
  columns: ExportColumn[];
  /** Values as the database returned them. */
  raw: unknown[][];
  /** The same cells as the user sees them (display formats, the district's time zone). */
  text: string[][];
}

export interface ResultLike {
  columns: Array<{ name: string; type: string }>;
  rows: Array<Record<string, unknown>>;
}

/** Result → export table. `formats` is output label → format (column settings); `piiColumns` are output labels. */
export function buildExportTable(result: ResultLike, formats: Record<string, ColumnFormat | undefined>, timeZone: string, piiColumns: ReadonlySet<string> = new Set()): ExportTable {
  const columns = result.columns.map((c) => ({ name: c.name, kind: cellKind(c.type), pii: piiColumns.has(c.name) }));
  return {
    columns,
    raw: result.rows.map((r) => columns.map((c) => r[c.name] ?? null)),
    text: result.rows.map((r) => columns.map((c) => formatCell(r[c.name], c.kind, formats[c.name], timeZone))),
  };
}

/** A table without some columns (PII skipped for a recipient who can't see it). */
export function dropColumns(t: ExportTable, names: ReadonlySet<string>): ExportTable {
  const keep = t.columns.map((c, i) => (names.has(c.name) ? -1 : i)).filter((i) => i >= 0);
  return { columns: keep.map((i) => t.columns[i]), raw: t.raw.map((r) => keep.map((i) => r[i])), text: t.text.map((r) => keep.map((i) => r[i])) };
}

// --- Delimited ------------------------------------------------------------------------------------
const DELIMITER: Partial<Record<ExportFormat, string>> = { CSV: ',', 'TAB-DELIMITED': '\t', 'PIPED-DELIMITED': '|' };

function field(value: string, delimiter: string): string {
  return value.includes(delimiter) || /["\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export function toDelimited(t: ExportTable, format: ExportFormat, includeHeaders: boolean): string {
  const d = DELIMITER[format] ?? ',';
  const lines: string[] = [];
  if (includeHeaders) lines.push(t.columns.map((c) => field(c.name, d)).join(d));
  for (const row of t.text) lines.push(row.map((v) => field(v, d)).join(d));
  // A byte-order mark lets Excel read a CSV as UTF-8.
  return (format === 'CSV' ? '\uFEFF' : '') + lines.join('\r\n') + (lines.length ? '\r\n' : '');
}

// --- Excel (.xlsx) ----------------------------------------------------------------------------------
const xml = (s: string) =>
  // eslint-disable-next-line no-control-regex
  s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function colRef(i: number): string {
  let n = i + 1;
  let s = '';
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

const sheetName = (s: string) => s.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Report';

function sheetXml(t: ExportTable, includeHeaders: boolean): string {
  const rows: string[] = [];
  let r = 0;
  const cell = (c: number, row: number, v: string, style = 0) => `<c r="${colRef(c)}${row}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  if (includeHeaders) {
    r += 1;
    rows.push(`<row r="${r}">${t.columns.map((c, i) => cell(i, r, c.name, 1)).join('')}</row>`);
  }
  t.raw.forEach((raw, ri) => {
    r += 1;
    const cells = t.columns.map((c, i) => {
      const v = raw[i];
      if (v === null || v === undefined || v === '') return '';
      // Numbers stay numbers so Excel can sum them; everything else is the text the user sees.
      if (c.kind === 'number' && Number.isFinite(Number(v))) return `<c r="${colRef(i)}${r}"><v>${Number(v)}</v></c>`;
      return cell(i, r, t.text[ri][i]);
    });
    rows.push(`<row r="${r}">${cells.join('')}</row>`);
  });
  const cols = t.columns.map((c, i) => {
    const longest = Math.max(c.name.length, ...t.text.slice(0, 200).map((row) => row[i].length));
    return `<col min="${i + 1}" max="${i + 1}" width="${Math.min(60, Math.max(10, longest + 2))}" customWidth="1"/>`;
  });
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<sheetViews><sheetView workbookViewId="0">${includeHeaders ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews>` +
    `<cols>${cols.join('')}</cols><sheetData>${rows.join('')}</sheetData></worksheet>`
  );
}

const STYLES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
  '</styleSheet>';

export function toXlsx(t: ExportTable, name: string, includeHeaders: boolean): Uint8Array {
  const enc = new TextEncoder();
  return zip([
    ['[Content_Types].xml', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>')],
    ['_rels/.rels', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')],
    ['xl/workbook.xml', enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(sheetName(name))}" sheetId="1" r:id="rId1"/></sheets></workbook>`)],
    ['xl/_rels/workbook.xml.rels', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')],
    ['xl/styles.xml', enc.encode(STYLES)],
    ['xl/worksheets/sheet1.xml', enc.encode(sheetXml(t, includeHeaders))],
  ]);
}

// --- Zip (stored, no compression) ---------------------------------------------------------------------
let crcTable: Uint32Array | null = null;
export function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function zip(files: Array<[string, Uint8Array]>): Uint8Array {
  const enc = new TextEncoder();
  const DOS_TIME = 0;
  const DOS_DATE = ((2026 - 1980) << 9) | (12 << 5) | 9; // the demo day; the zip needs some date
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, data] of files) {
    const nameBytes = enc.encode(name);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, DOS_TIME, true);
    local.setUint16(12, DOS_DATE, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, data);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, DOS_TIME, true);
    c.setUint16(14, DOS_DATE, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true);
    c.setUint32(24, data.length, true);
    c.setUint16(28, nameBytes.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

// --- File names -----------------------------------------------------------------------------------------
/** "Weekly import runs 2026-12-09.csv", or the custom file name from the Distribute drawer. */
export function exportFileName(o: { reportName: string; customName?: string | null; format: ExportFormat; now: Date; suffix?: string }): string {
  // eslint-disable-next-line no-control-regex
  const clean = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const base = clean(o.customName ?? '') || `${clean(o.reportName) || 'Query Report'} ${o.now.toISOString().slice(0, 10)}`;
  return `${base}${o.suffix ?? ''}.${FORMAT_INFO[o.format].ext}`;
}
