import { describe, expect, it } from 'vitest';
import { buildExportTable, crc32, dropColumns, exportFileName, toDelimited, toXlsx, zip, type ExportTable } from './files';

const result = {
  columns: [
    { name: 'Site', type: 'text' },
    { name: 'Meals', type: 'integer' },
    { name: 'Started', type: 'timestamp without time zone' },
    { name: 'Email', type: 'text' },
  ],
  rows: [
    { Site: 'Oak, Elementary', Meals: 1200, Started: '2026-12-09T14:15:00', Email: 'a@example.org' },
    { Site: 'He said "hi"', Meals: 3, Started: null, Email: null },
  ],
};
const table: ExportTable = buildExportTable(result, { Meals: { kind: 'number', decimals: 0 } }, 'America/Chicago', new Set(['Email']));

describe('export table', () => {
  it('uses display formats and the district time zone for text, and flags PII columns', () => {
    expect(table.text[0]).toEqual(['Oak, Elementary', '1,200', 'Dec 9, 2026, 8:15 AM', 'a@example.org']);
    expect(table.raw[0][1]).toBe(1200);
    expect(table.columns.map((c) => c.pii)).toEqual([false, false, false, true]);
  });
  it('drops columns by name', () => {
    const t = dropColumns(table, new Set(['Email']));
    expect(t.columns.map((c) => c.name)).toEqual(['Site', 'Meals', 'Started']);
    expect(t.text[1]).toEqual(['He said "hi"', '3', '']);
  });
});

describe('delimited files', () => {
  it('quotes fields that hold the delimiter, a quote or a new line; headers optional', () => {
    const csv = toDelimited(table, 'CSV', true);
    expect(csv.startsWith('\uFEFFSite,Meals,Started,Email\r\n')).toBe(true);
    expect(csv).toContain('"Oak, Elementary","1,200"');
    expect(csv).toContain('"He said ""hi"""');
    expect(toDelimited(table, 'CSV', false).split('\r\n')[0]).toContain('Oak');
  });
  it('tab and pipe use their own delimiter, so commas stay plain', () => {
    expect(toDelimited(table, 'PIPED-DELIMITED', true).split('\r\n')[0]).toBe('Site|Meals|Started|Email');
    expect(toDelimited(table, 'TAB-DELIMITED', false).split('\r\n')[0]).toBe('Oak, Elementary\t1,200\tDec 9, 2026, 8:15 AM\ta@example.org');
  });
});

describe('Excel file', () => {
  it('is a real zip package with a worksheet, numbers as numbers', () => {
    const bytes = toXlsx(table, 'Weekly: runs?', true);
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('<c r="B2"><v>1200</v></c>');
    expect(text).toContain('Oak, Elementary');
    expect(text).toContain('name="Weekly  runs"'); // characters Excel forbids in a sheet name are removed
    // end-of-central-directory record: 6 entries
    const view = new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 22, 22);
    expect(view.getUint32(0, true)).toBe(0x06054b50);
    expect(view.getUint16(10, true)).toBe(6);
  });
  it('zip stores each file with the right CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const z = zip([['a.txt', new TextEncoder().encode('hello')]]);
    expect(new DataView(z.buffer).getUint32(14, true)).toBe(crc32(new TextEncoder().encode('hello')));
  });
  it('escapes XML in cells', () => {
    const t = buildExportTable({ columns: [{ name: 'A & B', type: 'text' }], rows: [{ 'A & B': '<x>' }] }, {}, 'UTC');
    const text = new TextDecoder().decode(toXlsx(t, 'S', true));
    expect(text).toContain('A &amp; B');
    expect(text).toContain('&lt;x&gt;');
  });
});

describe('file names', () => {
  const now = new Date('2026-12-09T14:15:00Z');
  it('defaults to the report name and the date, with the format extension', () => {
    expect(exportFileName({ reportName: 'Failed imports: weekly', format: 'CSV', now })).toBe('Failed imports weekly 2026-12-09.csv');
    expect(exportFileName({ reportName: 'X', format: 'EXCEL', now })).toBe('X 2026-12-09.xlsx');
    expect(exportFileName({ reportName: 'X', format: 'PDF', now, suffix: ' (without PII)' })).toBe('X 2026-12-09 (without PII).pdf');
  });
  it('uses the custom file name from the Distribute drawer as it is', () => {
    expect(exportFileName({ reportName: 'X', customName: 'Nightly/imports', format: 'PIPED-DELIMITED', now })).toBe('Nightlyimports.txt');
  });
});
