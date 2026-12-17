import { pdf } from '@react-pdf/renderer';
import { saveAs } from 'file-saver';
import React from 'react';
import type { IPDFKpiData } from '../contracts/ExportContracts';
import { KpiPDFDocument, registerPdfFonts } from '../renderers/KpiPDFDocument';

export const PDFExportStrategy = {
  async execute(data: IPDFKpiData): Promise<void> {
    // Rebuild the font subset for this export — @react-pdf otherwise reuses the one it
    // cached on the first render, and a later PDF needing new glyphs loses characters.
    registerPdfFonts();

    // pdf() expects ReactElement<DocumentProps> — cast through unknown since our
    // component wraps <Document> internally and is compatible at runtime.
    const doc = React.createElement(KpiPDFDocument, { data }) as unknown as React.ReactElement;
    const blob = await pdf(doc).toBlob();
    const kpiPart  = data.kpiName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    const datePart = data.dateRange.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '');
    saveAs(blob, `${kpiPart}_${datePart}.pdf`);
  },
};
