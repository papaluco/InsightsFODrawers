// "Chart as PDF": the chart's picture under the district's header and footer (the same template as the report PDF). Loaded only
// when a chart PDF is made (@react-pdf/renderer is large).

import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import type { PdfChrome } from '../../engine/pdfTemplate';

const s = StyleSheet.create({
  page: { paddingTop: 96, paddingBottom: 64, paddingHorizontal: 32, fontFamily: 'Helvetica', color: '#111827' },
  header: { position: 'absolute', top: 28, left: 32, right: 32, borderBottomWidth: 1, borderBottomColor: '#D1D5DB', paddingBottom: 6 },
  title: { fontSize: 16, fontFamily: 'Helvetica-Bold' },
  subtitle: { fontSize: 11, color: '#4B5563', marginTop: 1 },
  line: { fontSize: 8.5, color: '#4B5563', marginTop: 2 },
  footer: { position: 'absolute', bottom: 24, left: 32, right: 32, borderTopWidth: 1, borderTopColor: '#D1D5DB', paddingTop: 5, flexDirection: 'row', justifyContent: 'space-between', fontSize: 8, color: '#4B5563' },
  picture: { marginTop: 8, objectFit: 'contain' },
});

export async function renderChartPdf(picture: { dataUrl: string; width: number; height: number }, chrome: PdfChrome): Promise<Uint8Array> {
  const landscape = picture.width >= picture.height;
  const pageWidth = landscape ? 792 : 612;
  const maxW = pageWidth - 64;
  const w = Math.min(maxW, picture.width);
  const h = (w / picture.width) * picture.height;
  const pageLine = chrome.footer.find((l) => l.text.includes('{{Page}}'))?.text ?? 'Page {{Page}} of {{PageCount}}';
  const doc = (
    <Document title={chrome.header.find((l) => l.role === 'title')?.text} creator="Query Reports">
      <Page size="LETTER" orientation={landscape ? 'landscape' : 'portrait'} style={s.page}>
        <View fixed style={s.header}>
          {chrome.header.map((l, i) => <Text key={i} style={l.role === 'title' ? s.title : l.role === 'subtitle' ? s.subtitle : s.line}>{l.text}</Text>)}
        </View>
        <Image src={picture.dataUrl} style={{ ...s.picture, width: w, height: h }} />
        <View fixed style={s.footer}>
          <View>{chrome.footer.filter((l) => !l.text.includes('{{Page}}')).map((l, i) => <Text key={i}>{l.text}</Text>)}</View>
          <Text render={({ pageNumber, totalPages }) => pageLine.replace('{{Page}}', String(pageNumber)).replace('{{PageCount}}', String(totalPages))} />
        </View>
      </Page>
    </Document>
  );
  const blob = await pdf(doc).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}
