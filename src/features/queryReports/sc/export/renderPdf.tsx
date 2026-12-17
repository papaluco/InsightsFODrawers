// Makes the PDF file's bytes from the Print layout (loaded only when a PDF is made: @react-pdf/renderer is large).

import { pdf } from '@react-pdf/renderer';
import type { PdfChrome } from '../../engine/pdfTemplate';
import type { PrintLayout } from '../../engine/printLayout';
import { ReportDocument } from './ReportPdf';

export async function renderReportPdf(layout: PrintLayout, chrome: PdfChrome, truncatedNote?: string | null): Promise<Uint8Array> {
  const blob = await pdf(<ReportDocument layout={layout} chrome={chrome} truncatedNote={truncatedNote} />).toBlob();
  return new Uint8Array(await blob.arrayBuffer());
}
