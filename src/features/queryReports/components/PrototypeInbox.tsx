// The prototype's in-app inbox and the "Run due schedules now" button (plan 9.2: simulated delivery). Demo controls, not
// product UI: Inbox deliveries and full-download links land here, and the button stands in for the background job that runs
// schedules.

import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Download, Inbox, Loader2 } from 'lucide-react';
import { useToast } from '../../../components/Common/toastContext';
import { currentUser } from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { demoNow } from '../engine/demoClock';
import { formatDateTime } from '../sc/listModel';
import { ScDrawer } from '../sc/ui/ScDrawer';
import { deliveryDeps, notifyInboxChanged } from '../sc/export/deliveryDeps';
import { getRunFile, listDueSchedules, listInbox, listRecipients, markInboxRead, type InboxMessage } from '../service/distributionService';
import { getReport } from '../service/reportsService';
import { useViewer } from '../store/prototypeStore';
import { runDueSchedules } from '../workspace/dueSchedules';
import { runValidation } from '../workspace/validation';
import { listForValidation, saveHealth } from '../service/adminService';
import type { ValidationInput } from '../engine/health';
import { useNavigate } from 'react-router-dom';
import { QR_ROUTES } from '../routes';
import { downloadStored } from '../workspace/fileStore';
import { loadDictionaryOnce } from '../workspace/hooks';

const btn = 'flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold hover:bg-amber-100 disabled:opacity-50';

export function PrototypeInbox() {
  const viewer = useViewer();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<InboxMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<number | null>(null);
  const tz = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.timeZone ?? 'America/Chicago';
  const userId = currentUser(viewer).userId;

  const load = useCallback(() => {
    void listInbox(viewer).then(setMessages).catch(() => undefined);
  }, [viewer]);
  useEffect(() => {
    load();
    window.addEventListener('qr-inbox-changed', load);
    window.addEventListener('qr-demo-reset', load);
    return () => {
      window.removeEventListener('qr-inbox-changed', load);
      window.removeEventListener('qr-demo-reset', load);
    };
  }, [load]);

  const unread = messages.filter((m) => !m.read).length;

  const download = async (m: InboxMessage) => {
    const runId = Number(m.link?.replace('qr-run:', ''));
    if (!runId) return;
    setBusy(m.id);
    try {
      await downloadStored(await getRunFile(viewer, runId));
      await markInboxRead(viewer, m.id);
      load();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <button type="button" className={btn} onClick={() => { setOpen(true); load(); }} aria-label={`Inbox for ${currentUser(viewer).name}${unread ? `, ${unread} unread` : ''}`}>
        <Inbox size={14} aria-hidden /> Inbox
        {unread > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <ScDrawer title="Inbox" subtitle={`Messages for ${currentUser(viewer).name} (user ${userId}). Inbox deliveries and full downloads arrive here.`} onClose={() => setOpen(false)}>
          {messages.length === 0 ? (
            <p className="py-10 text-center text-gray-600">No messages.</p>
          ) : (
            <ul className="space-y-3">
              {messages.map((m) => (
                <li key={m.id} className={`rounded border p-4 ${m.read ? 'border-gray-200 bg-white' : 'border-primary/40 bg-primary/5'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-[14px] font-semibold text-gray-900">{!m.read && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}{m.subject}</p>
                    <time dateTime={m.createdOn} className="shrink-0 text-[12px] text-gray-600">{formatDateTime(m.createdOn, tz)}</time>
                  </div>
                  {m.body && <p className="mt-1 text-[13px] text-gray-700">{m.body}</p>}
                  {m.link?.startsWith('qr-report:') && (
                    <button type="button" onClick={() => { setOpen(false); void markInboxRead(viewer, m.id); navigate(QR_ROUTES.scQueryReport(m.link!.replace('qr-report:', ''))); }} className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline">
                      Open the report
                    </button>
                  )}
                  {m.link?.startsWith('qr-run:') && (
                    <button type="button" onClick={() => void download(m)} disabled={busy === m.id} className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline disabled:opacity-50">
                      <Download size={14} aria-hidden /> {busy === m.id ? 'Preparing…' : 'Download the file'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ScDrawer>
      )}
    </>
  );
}

/** Stands in for the background job (plan 9.2). */
export function RunDueSchedulesButton() {
  const viewer = useViewer();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const { dictionary, calendars } = await loadDictionaryOnce();
      // Nightly validation runs first (brief: Report health item 4). A report that no longer compiles skips its send and tells its owner.
      await runValidation({ list: () => listForValidation(viewer) as Promise<ValidationInput[]>, save: (r) => saveHealth(viewer, r) }, dictionary, calendars, demoNow()).catch(() => undefined);
      const result = await runDueSchedules(viewer, {
        list: () => listDueSchedules(viewer),
        getReport: (id) => getReport(viewer, id),
        directory: (regionId) => listRecipients(viewer, regionId),
        delivery: deliveryDeps(viewer),
        dict: dictionary,
        calendars,
        now: demoNow(),
      });
      notifyInboxChanged();
      window.dispatchEvent(new Event('qr-schedules-ran'));
      const sent = result.ran.filter((r) => r.outcome.ok).length;
      showToast(
        result.ran.length === 0
          ? 'Nothing is due right now.'
          : `Ran ${result.ran.length} due ${result.ran.length === 1 ? 'schedule' : 'schedules'}: ${sent} sent${result.ran.length - sent ? `, ${result.ran.length - sent} not sent (see Recently Run Reports)` : ''}.`,
        result.ran.length ? 'success' : 'info',
      );
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={btn} onClick={() => void run()} disabled={busy} title="The prototype has no background job. This runs every schedule that is due on the demo clock.">
      {busy ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <CalendarClock size={14} aria-hidden />} Run due schedules now
    </button>
  );
}
