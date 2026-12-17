// One icon in a drawer section header with Copy data, Copy image and Download (Insights convention; reuses
// CopyMenu like TrendExportControls). PROTOTYPE: nothing is exported; each action shows a success toast.
import React from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { CopyMenu } from '../../../../components/Common/prototype/CopyMenu';
import { useToast } from '../../../../components/Common/toastContext';

/** Same look as the ExportMenu download items (CSVExpButton / PDFExpButton). */
const DownloadItem: React.FC<{ subtext: string; onSelect: () => void }> = ({ subtext, onSelect }) => (
  <button type="button" onClick={onSelect} className="group flex w-full items-center px-4 py-3 text-sm text-slate-700 transition-colors hover:bg-indigo-50">
    <span className="mr-3 flex-shrink-0">
      <FileSpreadsheet size={18} className="text-emerald-600 group-hover:text-emerald-700" />
    </span>
    <span className="flex min-w-0 flex-col text-left">
      <span className="whitespace-nowrap font-bold text-slate-700">Download CSV</span>
      <span className="text-[10px] text-slate-400">{subtext}</span>
    </span>
  </button>
);

export const GoalsExportMenu: React.FC<{ subject: string; withImage?: boolean }> = ({ subject, withImage = true }) => {
  const { showToast } = useToast();
  return (
    <CopyMenu
      title="Copy or download"
      closeOnEscape
      onCopyData={() => showToast(`${subject} data copied (prototype)`, 'success')}
      onCopyImage={withImage ? () => showToast(`${subject} image copied (prototype)`, 'success') : undefined}
    >
      <DownloadItem subtext={`${subject} as shown`} onSelect={() => showToast(`${subject} downloaded (prototype)`, 'success')} />
    </CopyMenu>
  );
};
