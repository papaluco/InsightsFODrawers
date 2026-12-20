// Query Reports in the Reports Directory (brief: decision 94). The directory's own components keep working for every other source
// type; for a Query Report (badge QR) they hand the action to this file: Run Now opens the results drawer, View Configuration (no
// Sharing card), Recently Run Reports, View History, Email Now and Distribute Now open the same drawers as SchoolCafé, and Edit
// opens Queriosity. Which actions a person gets follows access/access.ts, exactly as in SchoolCafé.

import { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import type { UnifiedReport } from '../../../types/ReportTypes';
import { MoreVerticalIcon } from '../../../components/Common/Icons';
import { ToastProvider } from '../../../components/Common/prototype/Toast';
import { useToast } from '../../../components/Common/toastContext';
import { canEditReport, reportActions, reportRef, type ReportAction } from '../access/access';
import { QR_ROUTES } from '../routes';
import { ReportActionHost } from '../sc/workspace/ReportActionHost';
import { useQueriositySettings, useViewer } from '../store/prototypeStore';
import { useNavigate } from 'react-router-dom';
import { QrViewerDrawer } from './QrViewerDrawer';
import { savedQrReport, useQrActions, type QrAction } from './qrCache';

const LABEL: Partial<Record<ReportAction, string>> = {
  viewConfiguration: 'View Configuration', recentRuns: 'View Recent Reports', viewHistory: 'View History', emailNow: 'Email Now', distributeNow: 'Distribute Now',
};

/** The ⋮ menu of a QR row. */
export function QrMenu({ report }: { report: UnifiedReport }) {
  const viewer = useViewer();
  const switches = useQueriositySettings();
  const act = useQrActions();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const away = (e: MouseEvent) => { if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, []);
  const saved = savedQrReport(report.id);
  const actions = saved ? reportActions(viewer, reportRef(saved), saved.distributedMethods.length > 0).filter((a) => LABEL[a]) : [];
  const canEdit = !!saved && canEditReport(viewer, reportRef(saved)) && switches.show_queriosity;
  const items: Array<{ id: QrAction; label: string }> = [
    ...actions.map((a) => ({ id: a as QrAction, label: LABEL[a]! })),
    ...(canEdit ? [{ id: 'edit' as QrAction, label: 'Edit in Queriosity' }] : []),
  ];
  return (
    <div className="relative inline-block text-left" ref={wrap}>
      <button onClick={() => setOpen(!open)} aria-haspopup="true" aria-expanded={open} aria-label={`Actions for ${report.name}`} className="rounded-full p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500">
        <MoreVerticalIcon size={16} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 origin-top-right rounded-md bg-white py-1 shadow-lg ring-1 ring-black ring-opacity-5">
          {items.map((i) => (
            <button key={i.id} role="menuitem" onClick={() => { setOpen(false); act(report, i.id); }} className="flex w-full items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">{i.label}</button>
          ))}
          {items.length === 0 && <p className="px-4 py-2 text-sm text-gray-500">No actions available.</p>}
        </div>
      )}
    </div>
  );
}

/** The footer buttons of a starred QR card: Distribute and Email, like the other types' cards. */
export function QrCardActions({ report }: { report: UnifiedReport }) {
  const viewer = useViewer();
  const act = useQrActions();
  const saved = savedQrReport(report.id);
  const canDistribute = !!saved && reportActions(viewer, reportRef(saved), saved.distributedMethods.length > 0).includes('distributeNow');
  const cls = 'text-[10px] font-bold uppercase tracking-tight text-slate-600 hover:text-indigo-600 disabled:opacity-40';
  return (
    <>
      <div className="flex min-w-0 justify-center"><button type="button" className={cls} disabled={!canDistribute} title={canDistribute ? undefined : 'Not set up for distribution, or you may not distribute it'} onClick={() => act(report, 'distributeNow')}>Distribute</button></div>
      <div className="flex min-w-0 justify-end"><button type="button" className={cls} onClick={() => act(report, 'emailNow')}>Email</button></div>
    </>
  );
}

/** Mounts the drawer for the action the directory asked for. */
export function QrHost({ action, reportId, name, onClose, onChanged }: { action: QrAction; reportId: string; name: string; onClose: () => void; onChanged: () => void }) {
  return (
    <ToastProvider>
      <QrHostLayer action={action} reportId={reportId} name={name} onClose={onClose} onChanged={onChanged} />
    </ToastProvider>
  );
}

function QrHostLayer({ action, reportId, name, onClose, onChanged }: { action: QrAction; reportId: string; name: string; onClose: () => void; onChanged: () => void }) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const saved = savedQrReport(reportId) ?? null;
  const edit = (id: string) => navigate(QR_ROUTES.queriosityQuery(id));
  if (action === 'edit') { edit(reportId); return null; }
  if (action === 'run') return <QrViewerDrawer reportId={reportId} reportName={name} onClose={onClose} onEdit={edit} onToast={(m, t) => showToast(m, t ?? 'info')} />;
  return <ReportActionHost action={action} report={saved} onClose={onClose} onDone={onChanged} />;
}

/** "+ New Query Report" for the Reports Directory header: opens Queriosity (only where it is on for the district). */
export function NewQueryReportButton() {
  const switches = useQueriositySettings();
  const viewer = useViewer();
  const navigate = useNavigate();
  if (!switches.show_queriosity || !viewer.persona.permissions.create) return null;
  return (
    <button type="button" onClick={() => navigate(QR_ROUTES.queriosityNew)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
      <Pencil size={14} aria-hidden /> + New Query Report
    </button>
  );
}

