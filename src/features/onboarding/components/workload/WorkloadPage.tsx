// Workload: "what do I have to do". Pick an implementer and see, district by district, what is waiting for their
// review, what is waiting on the customer (to contact), what settings need applying or fixing, and which imports
// are still open. Every count links to the screen where the work happens.
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ClipboardCheck, Clock, Mail, PhoneCall, Settings2, Database } from 'lucide-react';
import { ContactCustomerDialog } from './ContactCustomerDialog';
import type { OnboardingRecord } from '../../domain/types';
import { canViewList } from '../../domain/access';
import { workloadFor, type WorkRow } from '../../domain/workload';
import { onboardingPath } from '../../routes';
import { getImplementers } from '../../services/catalog';
import { useOnboardingStore, usePersona } from '../../services/onboardingStore';
import { EmptyState, Notice, Pill, SectionCard } from '../ui/primitives';
import { filterFieldCls, filterLabelCls } from '../ui/styles';
import { formatDate } from '../ui/format';

type Focus = 'all' | 'review' | 'help' | 'customer' | 'fix';

function Stat({ icon, label, value, tone, hint }: { icon: ReactNode; label: string; value: number; tone: string; hint: string }) {
  return (
    <div title={hint} className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${tone}`}>{icon}</div>
      <div>
        <p className="text-sm font-medium text-gray-500">{label}</p>
        <p className="text-xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}

/** A count that links to where the work happens; a dash when there is nothing to do. */
function Count({ n, to, tone = 'text-gray-900' }: { n: number; to: string; tone?: string }) {
  if (n === 0) return <span className="text-gray-300">—</span>;
  return <Link to={to} className={`font-semibold hover:underline ${tone}`}>{n}</Link>;
}

export function WorkloadPage() {
  const navigate = useNavigate();
  const persona = usePersona();
  const records = useOnboardingStore((s) => s.records);
  const implementers = getImplementers();
  const own = implementers.find((i) => i.name === persona.userName);
  const [implementerId, setImplementerId] = useState(own?.id ?? implementers[0].id);
  const [focus, setFocus] = useState<Focus>('all');
  const [contacting, setContacting] = useState<OnboardingRecord | null>(null);

  const now = `${new Date().toISOString().slice(0, 16)}:00.000Z`;
  const work = useMemo(() => workloadFor(records, implementerId, now), [records, implementerId, now]);
  const allowed = canViewList(persona);
  if (!allowed.allowed) return <Notice tone="red">{allowed.reason}</Notice>;

  const t = work.totals;
  const rows = work.rows.filter((w: WorkRow) =>
    focus === 'all' ? true
    : focus === 'review' ? w.toReview > 0
    : focus === 'help' ? w.helpRequested > 0
    : focus === 'customer' ? w.waitingOnCustomer > 0
    : w.failedSettings > 0 || w.failedImports > 0 || w.toApply > 0 || w.manualTasks > 0,
  );
  const chips: Array<{ id: Focus; label: string; n: number }> = [
    { id: 'all', label: 'All districts', n: work.rows.length },
    { id: 'review', label: 'Waiting for my review', n: work.rows.filter((w) => w.toReview > 0).length },
    // Help requests (Ask for Help, NXT-79989) have their own pill and column (product owner, 2026-12-09).
    { id: 'help', label: 'Help requested', n: work.rows.filter((w) => w.helpRequested > 0).length },
    { id: 'customer', label: 'Waiting on the customer', n: work.rows.filter((w) => w.waitingOnCustomer > 0).length },
    { id: 'fix', label: 'Settings and imports', n: work.rows.filter((w) => w.failedSettings > 0 || w.failedImports > 0 || w.toApply > 0 || w.manualTasks > 0).length },
  ];

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => navigate(onboardingPath.home())} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} /> Back</button>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Workload</h1>
          <p className="mt-1 text-sm text-gray-500">What is waiting on an implementer: reviews, customers to contact, settings and imports.</p>
        </div>
        <div className="w-64">
          <label htmlFor="wl-impl" className={filterLabelCls}>Implementer</label>
          <select id="wl-impl" className={`${filterFieldCls} bg-white cursor-pointer`} value={implementerId} onChange={(e) => setImplementerId(e.target.value)}>
            {implementers.map((i) => <option key={i.id} value={i.id}>{i.name}{i.id === own?.id ? ' (you)' : ''}</option>)}
          </select>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat icon={<ClipboardCheck size={20} />} label="To review" value={t.toReview} tone="bg-amber-50 text-amber-600" hint="Answers waiting for you to approve or return" />
        <Stat icon={<PhoneCall size={20} />} label="Waiting on customer" value={t.waitingOnCustomer} tone="bg-indigo-50 text-indigo-600" hint="Answers still missing, in draft, or returned (questions with help requested wait on you instead)" />
        <Stat icon={<Settings2 size={20} />} label="Settings to apply" value={t.toApply} tone="bg-blue-50 text-blue-600" hint="Approved answers whose settings are not applied yet" />
        <Stat icon={<AlertTriangle size={20} />} label="Failed settings" value={t.failedSettings} tone="bg-red-50 text-red-600" hint="Settings that failed and need a retry" />
        <Stat icon={<Database size={20} />} label="Imports open" value={t.importsOpen} tone="bg-emerald-50 text-emerald-600" hint="Required imports not yet verified" />
        <Stat icon={<Clock size={20} />} label="Overdue" value={t.overdue} tone="bg-orange-50 text-orange-600" hint="Districts past their customer due date" />
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Focus">
        {chips.map((c) => (
          <button key={c.id} type="button" aria-pressed={focus === c.id} onClick={() => setFocus(c.id)} className={`rounded-full border px-3 py-1 text-sm font-medium ${focus === c.id ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}>
            {c.label} <span className={`ml-1 text-xs ${focus === c.id ? 'text-white/80' : 'text-gray-400'}`}>{c.n}</span>
          </button>
        ))}
      </div>

      <SectionCard>
        {rows.length === 0 ? (
          <EmptyState title={work.rows.length === 0 ? 'No open implementations for this implementer' : 'Nothing in this view'} hint={work.rows.length === 0 ? 'Choose another implementer.' : 'Try another focus above.'} />
        ) : (
          <div className="-m-5 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-gray-200 bg-white text-[11px] font-bold uppercase tracking-wider text-gray-400">
                <tr>{['District', 'To review', 'Help', 'Waiting on customer', 'Settings to apply', 'Failed', 'Manual tasks', 'Imports open', 'Due', 'Idle', ''].map((h) => <th key={h} className={`whitespace-nowrap py-3 ${h === 'Help' ? 'w-px px-2' : 'px-4'}`} title={h === 'Help' ? 'Questions the district asked for help with' : undefined}>{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {rows.map((w) => {
                  const id = w.record.id;
                  return (
                    <tr key={id} className="whitespace-nowrap transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3 text-sm font-semibold text-slate-700">
                        {w.record.districtName}
                        {w.attention.length > 0 && <span title={w.attention.join('\n')} className="ml-2 inline-flex align-middle"><Pill tone="amber">Needs attention</Pill></span>}
                      </td>
                      <td className="px-4 py-3 text-sm"><Count n={w.toReview} to={onboardingPath.checklist(id)} tone="text-amber-700" /></td>
                      <td className="w-px px-2 py-3 text-sm"><Count n={w.helpRequested} to={onboardingPath.checklist(id)} tone="text-violet-700" /></td>
                      <td className="px-4 py-3 text-sm">
                        <Count n={w.waitingOnCustomer} to={onboardingPath.checklist(id)} />
                        {w.returned > 0 && <span className="ml-2 text-xs text-red-700">{w.returned} returned</span>}
                      </td>
                      <td className="px-4 py-3 text-sm"><Count n={w.toApply} to={onboardingPath.fulfillment(id)} /></td>
                      <td className="px-4 py-3 text-sm"><Count n={w.failedSettings + w.failedImports} to={w.failedSettings > 0 ? onboardingPath.fulfillment(id) : onboardingPath.dataExchange(id)} tone="text-red-700" /></td>
                      <td className="px-4 py-3 text-sm"><Count n={w.manualTasks} to={onboardingPath.fulfillment(id)} /></td>
                      <td className="px-4 py-3 text-sm"><Count n={w.importsOpen} to={onboardingPath.dataExchange(id)} /></td>
                      <td className={`px-4 py-3 text-sm ${w.overdue ? 'font-semibold text-red-700' : 'text-gray-600'}`}>{formatDate(w.record.dueDate)}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{w.idleDays}d</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" disabled={w.waitingOnCustomer === 0} title={w.waitingOnCustomer === 0 ? 'Nothing is waiting on the customer.' : 'Email the customer'} onClick={() => setContacting(w.record)} className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2.5 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40">
                          <Mail size={13} /> Email
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
      {contacting && <ContactCustomerDialog record={contacting} onClose={() => setContacting(null)} />}
    </div>
  );
}
