// Email the customer. Same layout as the "Send Message" modal on the Reports page (To / Sub / message / Send Message,
// then a "queued" confirmation). UI only: sending is built in production, so Send records the email in the audit
// history and nothing is delivered.
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { contactDraft, contactSubject } from '../../domain/contact';
import type { OnboardingRecord } from '../../domain/types';
import { useOnboardingStore } from '../../services/onboardingStore';
import { useOnboardingToast } from '../ui/toastContext';

export function ContactCustomerDialog({ record, onClose }: { record: OnboardingRecord; onClose: () => void }) {
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const recipient = `${record.districtName} onboarding contact`;
  const [to, setTo] = useState<string[]>([recipient]);
  const [subject, setSubject] = useState(contactSubject(record));
  const [body, setBody] = useState(contactDraft(record, 'Email'));
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = () => {
    const r = store.contactCustomer(record.id, 'Email', `To: ${to.join(', ')}\nSubject: ${subject}\n\n${body}`);
    if (!r.ok) return setError(r.error);
    setError(null);
    setQueued(true);
    showToast(`Email to ${record.districtName} recorded in the audit history. Nothing was sent: sending is built in production.`, 'info');
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/20 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Send message">
      <div className="flex w-[650px] max-w-full flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 bg-slate-50 px-4 py-2 text-slate-700">
          <span className="text-sm font-medium">Send Message</span>
          <button type="button" aria-label="Close" onClick={onClose} className="text-gray-400 transition-colors hover:text-red-500"><X size={18} /></button>
        </div>

        <div className="flex items-center border-b border-gray-100 px-6 py-3">
          <span className="w-10 text-sm text-gray-400">To:</span>
          <div className="flex min-h-[32px] flex-1 flex-wrap items-center gap-1.5">
            {to.map((t) => (
              <span key={t} className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-700">
                {t}
                {!queued && <button type="button" aria-label={`Remove ${t}`} className="hover:text-red-500" onClick={() => setTo((l) => l.filter((x) => x !== t))}><X size={12} /></button>}
              </span>
            ))}
            {to.length === 0 && <span className="text-sm text-gray-300">No recipients</span>}
          </div>
        </div>

        <div className="flex items-center border-b border-gray-100 px-6 py-3">
          <label htmlFor="contact-subject" className="w-10 text-sm text-gray-400">Sub:</label>
          <input id="contact-subject" value={subject} disabled={queued} onChange={(e) => setSubject(e.target.value)} className="flex-1 text-sm font-medium text-slate-700 outline-none disabled:bg-transparent" />
        </div>

        <textarea aria-label="Message" rows={11} value={body} disabled={queued} onChange={(e) => setBody(e.target.value)} className={`w-full resize-none px-8 py-5 text-sm text-slate-700 outline-none ${queued ? 'opacity-60' : ''}`} />

        {error && <p className="px-6 pb-2 text-sm text-red-600" role="alert">{error}</p>}
        <div className="border-t border-gray-100 px-6 py-5">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={send}
              disabled={to.length === 0 || queued}
              className={`rounded px-10 py-2 text-[11px] font-bold uppercase tracking-widest transition-all ${queued ? 'cursor-default bg-emerald-500 text-white' : to.length > 0 ? 'bg-primary text-white shadow-lg hover:bg-primary/90 active:scale-95' : 'cursor-not-allowed bg-gray-100 text-gray-400'}`}
            >
              {queued ? 'Queued' : 'Send Message'}
            </button>
            {queued ? (
              <div className="flex flex-1 items-center justify-between rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-2">
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-emerald-500 p-1"><Check size={12} className="text-white" /></span>
                  <p className="text-[11px] font-bold leading-tight text-emerald-800">Recorded in the audit history. Nothing was sent: sending is built in production.</p>
                </div>
                <button type="button" aria-label="Close" onClick={onClose} className="text-emerald-400 hover:text-emerald-600"><X size={16} /></button>
              </div>
            ) : (
              <p className="flex-1 text-right text-[11px] text-gray-400">Prototype: sending is built in production.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
