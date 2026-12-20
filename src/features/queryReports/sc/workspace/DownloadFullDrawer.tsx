// Screen 12: Download full data drawer. "This is a large download. We'll prepare it and notify you when it's ready." A format
// choice, then Confirm. The export is queued and runs in the background with no row limit (decision 77); the user gets a toast
// with a link, an inbox message, and the run appears in Recently Run Reports.

import { useState } from 'react';
import { Info } from 'lucide-react';
import { EXPORT_FORMATS, PDF_ROW_CAP, type ExportFormat } from '../../engine/files';
import { ScDrawer } from '../ui/ScDrawer';
import { ScSelect } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

interface Props {
  reportName: string;
  rowLimit: number;
  /** The last run was cut off at the row limit. */
  wasCutOff: boolean;
  /** Starts the download; the drawer stays (with Confirm off) until the request is made, so it can't be sent twice. */
  onConfirm: (format: ExportFormat) => Promise<void>;
  onClose: () => void;
}

export function DownloadFullDrawer({ reportName, rowLimit, wasCutOff, onConfirm, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>('CSV');
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onConfirm(format);
    } finally {
      setBusy(false);
    }
  };
  return (
    <ScDrawer
      title="Download full data"
      subtitle={reportName}
      onClose={onClose}
      locked={busy}
      footer={
        <>
          <ScButton variant="text" onClick={onClose} disabled={busy}>Cancel</ScButton>
          <ScButton onClick={() => void confirm()} disabled={busy}>{busy ? 'Starting…' : 'Confirm'}</ScButton>
        </>
      }
    >
      <div className="space-y-7">
        <p className="flex gap-3 rounded border border-primary/30 bg-primary/5 p-4 text-[15px] text-gray-900">
          <Info size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden />
          <span>This is a large download. We'll prepare it and notify you when it's ready.</span>
        </p>
        <ScSelect label="Format" required value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} hint={format === 'PDF' ? `A PDF stops at ${PDF_ROW_CAP.toLocaleString()} rows. Choose CSV or Excel to get every row.` : undefined}>
          {EXPORT_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
        </ScSelect>
        <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-gray-700">
          <li>The {rowLimit.toLocaleString()}-row limit applies to the screen only. This download has every row{wasCutOff ? ', not just the ones shown' : ''}.</li>
          <li>It uses the parameters currently set on the report.</li>
          <li>When it's ready you get a message here and in your inbox, with a link to the file. The run is listed in Recently Run Reports.</li>
          <li>If the data includes student PII, you get it only with the PII viewer role, and the download is logged.</li>
        </ul>
      </div>
    </ScDrawer>
  );
}
