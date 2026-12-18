// The PDF: the Print layout with the district's header and footer template (brief: Export menu "PDF (Print layout with the
// district's header and footer)"; decision 67). Drawn with @react-pdf/renderer, which the app already uses.
//
// The header and footer repeat on every page. The footer carries the run date and time, the automatic "Contains student PII"
// notice when the export has PII, and "Page X of Y".

import { Document, Font, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { Style } from '@react-pdf/types';
import type { PdfChrome, PdfLine } from '../../engine/pdfTemplate';
import { breakLongWords, columnCharLimits, columnWidths, type PrintLayout } from '../../engine/printLayout';

// Prompt 3b item 16: never hyphenate. Emails, codes and IDs wrap where the column ends, with no character added.
Font.registerHyphenationCallback((word) => [word]);

const C = { ink: '#111827', muted: '#4B5563', line: '#D1D5DB', head: '#F3F4F6', purple: '#665AD8' };
const s = StyleSheet.create({
  page: { paddingTop: 96, paddingBottom: 64, paddingHorizontal: 32, fontSize: 8.5, fontFamily: 'Helvetica', color: C.ink },
  header: { position: 'absolute', top: 28, left: 32, right: 32, borderBottomWidth: 1, borderBottomColor: C.line, paddingBottom: 6 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold' },
  subtitle: { fontSize: 11, color: C.muted, marginTop: 1 },
  line: { fontSize: 8.5, color: C.muted, marginTop: 2 },
  footer: { position: 'absolute', bottom: 24, left: 32, right: 32, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 5, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: C.muted },
  group: { marginBottom: 12 },
  groupHead: { fontFamily: 'Helvetica-Bold', fontSize: 10.5, marginTop: 4, marginBottom: 4, color: C.purple },
  tr: { flexDirection: 'row', borderBottomWidth: 0.5, borderBottomColor: '#E5E7EB' },
  th: { flexDirection: 'row', backgroundColor: C.head, borderBottomWidth: 1, borderBottomColor: C.line, fontFamily: 'Helvetica-Bold' },
  td: { paddingVertical: 3, paddingHorizontal: 4 },
  sub: { flexDirection: 'row', backgroundColor: '#F9FAFB', fontFamily: 'Helvetica-Bold', borderBottomWidth: 0.5, borderBottomColor: C.line },
  note: { marginTop: 8, fontSize: 8.5, color: C.muted },
});

const Chrome = ({ lines, fixedStyle }: { lines: PdfLine[]; fixedStyle: Style }) => (
  <View fixed style={fixedStyle}>
    {lines.map((l, i) => (
      <Text key={i} style={l.role === 'title' ? s.title : l.role === 'subtitle' ? s.subtitle : s.line}>{l.text}</Text>
    ))}
  </View>
);

function Row({ cells, columns, widths, limits, style }: { cells: Array<string | null>; columns: PrintLayout['columns']; widths: number[]; limits: number[]; style?: Style }) {
  return (
    <View style={style ?? s.tr} wrap={false}>
      {columns.map((c, i) => (
        <Text key={i} style={[s.td, { width: `${widths[i] * 100}%`, textAlign: c.numeric ? 'right' : 'left' }]}>{breakLongWords(cells[i] ?? '', limits[i])}</Text>
      ))}
    </View>
  );
}

/** A totals row, with its label in the first column when that column has nothing to total. */
const labelled = (cells: Array<string | null>, label: string): Array<string | null> => cells.map((v, i) => (i === 0 && v === null ? label : v));

export function ReportDocument({ layout, chrome, truncatedNote }: { layout: PrintLayout; chrome: PdfChrome; truncatedNote?: string | null }) {
  const pageLine = chrome.footer.find((l) => l.text.includes('{{Page}}'))?.text ?? 'Page {{Page}} of {{PageCount}}';
  const widths = columnWidths(layout);
  const contentWidth = (layout.orientation === 'landscape' ? 792 : 612) - 64;
  const limits = columnCharLimits(widths, contentWidth, 8.5, 4);
  const footerLines = chrome.footer.filter((l) => !l.text.includes('{{Page}}'));
  const head = (
    <View style={s.th} wrap={false} fixed>
      {layout.columns.map((c, i) => (
        <Text key={i} style={[s.td, { width: `${widths[i] * 100}%`, textAlign: c.numeric ? 'right' : 'left' }]}>{breakLongWords(c.name, limits[i])}</Text>
      ))}
    </View>
  );
  return (
    <Document title={chrome.header.find((l) => l.role === 'title')?.text} creator="Query Reports">
      <Page size="LETTER" orientation={layout.orientation} style={s.page}>
        <Chrome lines={chrome.header} fixedStyle={s.header} />
        {head}
        {layout.groups.map((g, gi) => (
          <View key={gi} style={s.group} break={layout.pageBreak && gi > 0}>
            {layout.groupColumn && <Text style={s.groupHead}>{layout.groupColumn}: {g.label}</Text>}
            {g.rows.map((r, ri) => <Row key={ri} cells={r} columns={layout.columns} widths={widths} limits={limits} />)}
            {g.subtotal && <Row cells={labelled(g.subtotal, 'Subtotal')} columns={layout.columns} widths={widths} limits={limits} style={s.sub} />}
          </View>
        ))}
        {layout.total && <Row cells={labelled(layout.total, 'Total')} columns={layout.columns} widths={widths} limits={limits} style={s.sub} />}
        {layout.rowCount === 0 && <Text style={s.note}>No rows.</Text>}
        {truncatedNote && <Text style={s.note}>{truncatedNote}</Text>}
        <View fixed style={s.footer}>
          <View>{footerLines.map((l, i) => <Text key={i}>{l.text}</Text>)}</View>
          <Text render={({ pageNumber, totalPages }) => pageLine.replace('{{Page}}', String(pageNumber)).replace('{{PageCount}}', String(totalPages))} />
        </View>
      </Page>
    </Document>
  );
}
