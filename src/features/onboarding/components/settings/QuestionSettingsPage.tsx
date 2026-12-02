// Question Settings (UI-06). NEW requirement, not in Jira (product owner: intentional; Jira will be regenerated).
// Lets Customer Support edit two texts per question: customer-facing help and internal instructions.
// Saved by stable question ID as a shared override, never as a district answer. Never changes ids, wording,
// options, mapping, conditions or fulfillment mode, and never changes answers or triggers configuration.
// Layout: question list on the left (full height, page scroll), a pinned editor on the right.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronDown, Eye, History, Search } from 'lucide-react';
import { canManageQuestionSettings, canViewList, isInternal } from '../../domain/access';
import { conditionText, destinationText, inputKindLabel } from '../../domain/labels';
import { QUESTION_DEFS } from '../../domain/questions';
import { onboardingPath } from '../../routes';
import { useOnboardingStore, usePersona, useQuestionDefs } from '../../services/onboardingStore';
import { AuditHistoryDrawer } from '../audit/AuditHistoryDrawer';
import { ConfirmDialog, IconButton, ModePill, Notice, Pill } from '../ui/primitives';
import { btnPrimary, btnSecondary, filterLabelCls, inputCls } from '../ui/styles';
import { useOnboardingToast } from '../ui/toastContext';

/** Card with a collapsible header (chevron), used for both editor sections. */
function CollapseCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-gray-50">
        <span className="flex items-baseline gap-2">
          <span className="text-sm font-semibold text-slate-700">{title}</span>
          {note && <span className="text-xs font-medium text-gray-400">{note}</span>}
        </span>
        <ChevronDown className={`h-5 w-5 text-gray-500 transition-transform ${open ? '' : '-rotate-90'}`} />
      </button>
      {open && <div className="border-t border-gray-100 px-5 py-4">{children}</div>}
    </section>
  );
}

/** A read-only fact shown as plain text (a small label and a sentence), so it does not look like a form field. */
function Fact({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <dt className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">{label}</dt>
      <dd className="mt-1 text-sm leading-relaxed text-slate-800">{children}</dd>
    </div>
  );
}

export function QuestionSettingsPage() {
  const navigate = useNavigate();
  const persona = usePersona();
  const defs = useQuestionDefs();
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const [search, setSearch] = useState('');
  const [section, setSection] = useState('All');
  const [selectedId, setSelectedId] = useState<string>(QUESTION_DEFS[0].id);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [showAudit, setShowAudit] = useState(false);

  const selected = defs.find((d) => d.id === selectedId) ?? defs[0];
  const [help, setHelp] = useState(selected.customerHelp);
  const [internal, setInternal] = useState(selected.internalInstructions);
  useEffect(() => {
    setHelp(selected.customerHelp);
    setInternal(selected.internalInstructions);
  }, [selected.id, selected.customerHelp, selected.internalInstructions]);

  const dirty = help !== selected.customerHelp || internal !== selected.internalInstructions;
  const sections = useMemo(() => {
    const names = Array.from(new Set(defs.map((d) => d.section)));
    return [{ name: 'All', count: defs.length }, ...names.map((name) => ({ name, count: defs.filter((d) => d.section === name).length }))];
  }, [defs]);
  const list = defs.filter((d) => (section === 'All' || d.section === section) && (!search || `${d.id} ${d.text}`.toLowerCase().includes(search.toLowerCase())));

  const view = canViewList(persona);
  if (!isInternal(persona) || !view.allowed) return <Notice tone="red">Question Settings is limited to Customer Support.</Notice>;
  const edit = canManageQuestionSettings(persona);
  const meaningful = internal.trim().length > 0 || selected.input === 'manualTask' || selected.mode === 'informational' || selected.mode === 'control';

  const choose = (id: string) => (dirty && id !== selectedId ? setPendingId(id) : setSelectedId(id));
  const save = () => {
    const r = store.saveHelpOverride(selected.id, { customerHelp: help, internalInstructions: internal });
    showToast(r.ok ? 'Question text saved. Answers and mappings were not changed.' : r.error, r.ok ? 'success' : 'error');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => (dirty ? setPendingId('__back__') : navigate(onboardingPath.home()))} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800"><ArrowLeft size={14} /> Back</button>
        <IconButton label="Audit History" icon={<History size={20} />} onClick={() => setShowAudit(true)} />
      </div>
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Question Settings</h1>
        <p className="mt-1 text-sm text-gray-500">Edit the help text districts see and the internal instructions Customer Support sees. Question wording, options, mapping and conditions are read-only.</p>
      </header>
      {!edit.allowed && <Notice tone="blue">{edit.reason} You can browse, but not edit.</Notice>}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="space-y-3">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-2.5 text-gray-400" />
            <input aria-label="Search questions" placeholder="Search questions" className={`${inputCls} pl-9`} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div>
            <p className={filterLabelCls.replace('mb-2', 'mb-1.5')}>Section</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Section">
              {sections.map((s) => (
                <button
                  key={s.name}
                  type="button"
                  aria-pressed={section === s.name}
                  onClick={() => setSection(s.name)}
                  className={`rounded-full border px-3 py-1 text-sm font-medium ${section === s.name ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}
                >
                  {s.name} <span className={`ml-1 text-xs ${section === s.name ? 'text-white/80' : 'text-gray-400'}`}>{s.count}</span>
                </button>
              ))}
            </div>
          </div>
          <ul className="overflow-hidden rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
            {list.map((d) => (
              <li key={d.id}>
                <button onClick={() => choose(d.id)} aria-current={d.id === selectedId} className={`w-full border-l-4 px-4 py-3 text-left ${d.id === selectedId ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-gray-50'}`}>
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900">{d.id}</span>
                    <ModePill mode={d.mode} />
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">{d.text}</span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-gray-400">No questions match.</li>}
          </ul>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto lg:pr-1">
          <CollapseCard title={`${selected.id} · ${selected.section}`} note="(Read-only)">
            <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Fact label="Question" wide>{selected.text}</Fact>
              <Fact label="Answer type">{inputKindLabel(selected.input)}</Fact>
              <Fact label="Shown">{conditionText(selected.showWhen)}</Fact>
              <Fact label="Handled as"><ModePill mode={selected.mode} /></Fact>
              <Fact label="Goes to">{destinationText(selected)}</Fact>
            </dl>
          </CollapseCard>

          <CollapseCard title="Editable text">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="qs-help" className="text-sm font-semibold text-gray-700">Customer-facing help (optional)</label>
              <Pill tone="green">Districts see this</Pill>
            </div>
            <textarea id="qs-help" rows={3} disabled={!edit.allowed} className={`${inputCls} mt-1 font-normal`} value={help} onChange={(e) => setHelp(e.target.value)} />

            <div className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50/60 px-4 py-3" aria-label="Preview of what the district sees">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.15em] text-indigo-500">
                <Eye size={13} aria-hidden /> Preview · how it appears in the district checklist
              </p>
              <p className="mt-2 text-sm font-semibold text-gray-900">{selected.text}</p>
              {help.trim() ? <p className="mt-0.5 text-xs text-gray-600">{help}</p> : <p className="mt-0.5 text-xs italic text-gray-400">No help text. The district sees only the question.</p>}
            </div>

            <div className="mt-6 border-t border-gray-100 pt-5">
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="qs-internal" className="text-sm font-semibold text-gray-700">Internal configuration instructions</label>
                <Pill tone="amber">Customer Support only</Pill>
              </div>
              <textarea id="qs-internal" rows={4} disabled={!edit.allowed} className={`${inputCls} mt-1 font-normal`} value={internal} onChange={(e) => setInternal(e.target.value)} />
            </div>
            {!meaningful && <p className="mt-2 text-xs text-amber-700">Internal instructions should stay meaningful for every definition.</p>}
            <p className="mt-2 text-xs text-gray-500">Text is shown as plain text, never as markup. Updated help appears on editable checklists; approved checklists keep the text they were approved with.</p>
            <div className="mt-4 flex gap-2">
              <button className={btnPrimary} disabled={!edit.allowed || !dirty} onClick={save}>Save</button>
              <button className={btnSecondary} disabled={!dirty} onClick={() => { setHelp(selected.customerHelp); setInternal(selected.internalInstructions); }}>Cancel</button>
            </div>
          </CollapseCard>
        </div>
      </div>

      {pendingId && (
        <ConfirmDialog title="Discard unsaved changes?" confirmLabel="Discard" cancelLabel="Keep editing" destructive onConfirm={() => { const go = pendingId; setPendingId(null); if (go === '__back__') navigate(onboardingPath.home()); else setSelectedId(go); }} onClose={() => setPendingId(null)}>
          <p>You have unsaved text edits for {selected.id}.</p>
        </ConfirmDialog>
      )}
      {showAudit && <AuditHistoryDrawer recordId={null} entityName="Question text changes" scopes={['Question Settings']} onClose={() => setShowAudit(false)} />}
    </div>
  );
}
