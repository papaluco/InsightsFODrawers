// The real side effects behind workspace/deliver.ts: the database, the PDF renderer and the file encoder.

import type { Viewer } from '../../access/access';
import { runQuery } from '../../service/queryReportsService';
import { getPdfSettings, recordDelivery } from '../../service/distributionService';
import type { DeliveryDeps } from '../../workspace/deliver';
import { encodeFile } from '../../workspace/fileStore';

export const deliveryDeps = (viewer: Viewer): DeliveryDeps => ({
  runQuery: (postgres, rowLimit) => runQuery(postgres, rowLimit),
  record: (rec) => recordDelivery(viewer, rec),
  // The PDF renderer is large; it loads only when a PDF is made.
  renderPdf: async (layout, chrome, note) => (await import('./renderPdf')).renderReportPdf(layout, chrome, note),
  pdfSettings: () => getPdfSettings(viewer),
  encode: encodeFile,
});

/** Tells the prototype bar's inbox to reload (a delivery may have written to it). */
export const notifyInboxChanged = () => window.dispatchEvent(new Event('qr-inbox-changed'));
