// Onboarding Checklist. One page for everyone; what each person can do depends on their role and on each answer's own status.
//
// Review is per question (product owner decision): every answer is submitted, then approved or returned, on its own.
// The district answers, and so can Customer Support on the district's behalf (often during a phone call).
// A reviewer approves answers (one, several, or all that are waiting), which locks them and queues their settings;
// Apply then logs them to the system (simulated). The checklist as a whole is only Not Started / In Progress / Completed.
// Spec: NXT-78521 (questions and submission), NXT-78522 (review and return), NXT-78523 (approval).
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, History, ListChecks } from 'lucide-react';
import { canApplyConfiguration, canEditChecklistAnswers, canReturnOrApprove, canViewAudit, canViewChecklist, isInternal } from '../../domain/access';
import { checklistCounts, checklistStatus, isItemEditable } from '../../domain/checklist';
import { districtQuestions, groupByModule, indexById, isAnswered, visibleQuestions } from '../../domain/questionEngine';
import type { Answers, AnswerValue, ChecklistItem, ItemStatus, ModuleId, QuestionDef } from '../../domain/types';
import { onboardingPath } from '../../routes';
import { getDistrict, moduleName } from '../../services/catalog';
import { useOnboardingStore, usePersona, useQuestionDefs, useRecord } from '../../services/onboardingStore';
import { AuditHistoryDrawer } from '../audit/AuditHistoryDrawer';
import { ConfirmDialog, EmptyState, IconButton, Notice, SectionCard, StatusChip } from '../ui/primitives';
import { btnPrimary, btnSecondary, btnSm } from '../ui/styles';
import { useOnboardingToast } from '../ui/toastContext';
import { formatDate } from '../ui/format';
import { InternalInfo } from './InternalInfo';
import { QuestionField } from './QuestionField';

type Filter = 'all' | 'todo' | 'pending' | 'returned' | 'approved';
const FILTER_STATUSES: Record<Exclude<Filter, 'all'>, ItemStatus[]> = {
  todo: ['Not Answered', 'Draft'],
  pending: ['Pending Review'],
  returned: ['Returned for Correction'],
  approved: ['Approved'],
};

export function ChecklistPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const persona = usePersona();
  const record = useRecord(id);
  const defs = useQuestionDefs();
  const store = useOnboardingStore();
  const { showToast } = useOnboardingToast();
  const byId = useMemo(() => indexById(defs), [defs]);

  const [answers, setAnswers] = useState<Answers>(record?.checklist.answers ?? {});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [active, setActive] = useState<ModuleId | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [returning, setReturning] = useState<string[] | null>(null);
  const [returnError, setReturnError] = useState<string | null>(null);
  const [showAudit, setShowAudit] = useState(false);

  // Re-sync local edits whenever the stored answers change (after save, submit or reset).
  useEffect(() => {
    if (record) setAnswers(record.checklist.answers);
  }, [record?.checklist.answers]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!record) {
    return (
      <div className="space-y-3">
        <Notice tone="red">That onboarding record was not found.</Notice>
        <Link to={onboardingPath.home()} className="text-sm font-semibold text-primary hover:underline">Back to Onboarding</Link>
      </div>
    );
  }
  const view = canViewChecklist(persona, record);
  if (!view.allowed) return <Notice tone="red">{view.reason ?? 'You do not have access to this checklist.'}</Notice>;

  const internal = isInternal(persona);
  const editCheck = canEditChecklistAnswers(persona, record);
  const reviewCheck = canReturnOrApprove(persona, record);
  const applyCheck = canApplyConfiguration(persona, record);
  const auditCheck = canViewAudit(persona);
  const cl = record.checklist;
  const counts = checklistCounts(record);
  const itemOf = (qid: string): ChecklistItem | undefined => cl.items.find((i) => i.questionId === qid && !i.retired);
  const sites = getDistrict(record.districtId)?.sites ?? [];

  const allQuestions = internal ? visibleQuestions(cl.items, answers, byId) : districtQuestions(cl.items, answers, byId);
  const matches = (q: QuestionDef) => {
    if (filter === 'all') return true;
    const item = itemOf(q.id);
    return !!item && !q.internalOnly && FILTER_STATUSES[filter].includes(item.status);
  };
  const sections = groupByModule(allQuestions, record.moduleIds);
  const current = sections.find((s) => s.moduleId === active) ?? sections[0];
  const filteredSections = filter === 'all' ? (current ? [{ ...current }] : []) : sections.map((s) => ({ ...s, questions: s.questions.filter(matches) })).filter((s) => s.questions.length > 0);

  const workFor = (qid: string) => ({
    ops: record.fulfillment.ops.filter((o) => o.questionIds.includes(qid)),
    tasks: record.fulfillment.manualTasks.filter((t) => t.questionId === qid),
  });
  const pendingToApply = (qid: string) => workFor(qid).ops.some((o) => o.status === 'Pending');

  const dirty = JSON.stringify(answers) !== JSON.stringify(cl.answers);
  const editableAnswered = allQuestions
    .filter((q) => !q.internalOnly && editCheck.allowed)
    .filter((q) => {
      const item = itemOf(q.id);
      return !!item && isItemEditable(item) && isAnswered(q, answers[q.id]);
    })
    .map((q) => q.id);

  const setAnswer = (qid: string, v: AnswerValue | undefined) => {
    setAnswers((a) => {
      const next = { ...a };
      if (v === undefined) delete next[qid];
      else next[qid] = v;
      return next;
    });
    if (errors[qid]) setErrors((e) => { const n = { ...e }; delete n[qid]; return n; });
  };

  const save = () => {
    const r = store.saveChecklist(record.id, answers);
    showToast(r.ok ? 'Progress saved. Answers stay as drafts until you submit them.' : r.error, r.ok ? 'success' : 'error');
  };

  const submit = (qids: string[], approve = false) => {
    const r = store.submitItems(record.id, qids, answers, { approve });
    setErrors(r.validation?.errors ?? {});
    if (!r.ok) return showToast(r.error, 'error');
    const skipped = Object.keys(r.validation?.errors ?? {}).length;
    showToast(
      `${approve ? 'Submitted and approved' : 'Submitted for review'}: ${qids.length - skipped} answer(s).${skipped ? ` ${skipped} need attention.` : ''}`,
      skipped ? 'info' : 'success',
    );
  };

  const approve = (qids: string[]) => {
    const r = store.approveItems(record.id, qids);
    showToast(r.ok ? `${qids.length} answer(s) approved. Their settings are queued; nothing is applied until you apply them.` : r.error, r.ok ? 'success' : 'error');
    if (r.ok) setSelected(new Set());
  };

  const apply = (qids: string[]) => {
    const r = store.applyConfiguration(record.id, false, qids);
    if (!r.ok) return showToast(r.error, 'error');
    const after = useOnboardingStore.getState().records.find((x) => x.id === record.id)!;
    const failed = after.fulfillment.ops.filter((o) => o.status === 'Failed' && o.questionIds.some((q) => qids.includes(q))).length;
    showToast(failed ? `Applied with ${failed} failure(s). Open Fulfillment to retry.` : 'Applied (simulated). No real system was changed.', failed ? 'error' : 'success');
    setSelected(new Set());
  };

  const confirmReturn = (reason: string) => {
    const r = store.returnItems(record.id, returning ?? [], reason);
    if (!r.ok) return setReturnError(r.error);
    showToast('Returned for correction. A mock email was logged to the audit history.', 'success');
    setReturning(null);
    setReturnError(null);
    setSelected(new Set());
  };

  const toggle = (qid: string) => setSelected((s) => { const n = new Set(s); if (n.has(qid)) n.delete(qid); else n.add(qid); return n; });
  const pendingIds = cl.items.filter((i) => !i.retired && i.status === 'Pending Review').map((i) => i.questionId);
  const selectedPending = [...selected].filter((q) => itemOf(q)?.status === 'Pending Review');
  const selectedApplicable = [...selected].filter((q) => pendingToApply(q));

  const chips: Array<{ id: Filter; label: string; n: number }> = [
    { id: 'all', label: 'All', n: counts.total },
    { id: 'todo', label: 'Not submitted', n: counts.notAnswered + counts.draft },
    { id: 'pending', label: 'Waiting for review', n: counts.pending },
    { id: 'returned', label: 'Returned', n: counts.returned },
    { id: 'approved', label: 'Approved', n: counts.approved },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(onboardingPath.home())} className="inline-flex items-center gap-1 text-sm font-semibold text-gray-500 hover:text-gray-800">
          <ArrowLeft size={14} /> Back
        </button>
        {internal && (
          <div className="flex items-center gap-1">
            {counts.approved > 0 && <IconButton label="Open Fulfillment" icon={<ListChecks size={20} />} onClick={() => navigate(onboardingPath.fulfillment(record.id))} />}
            <IconButton label="Audit History" icon={<History size={20} />} disabled={!auditCheck.allowed} disabledReason={auditCheck.reason} onClick={() => setShowAudit(true)} />
          </div>
        )}
      </div>

      <header className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Onboarding Checklist</h1>
            <p className="text-sm text-gray-600 mt-1">{record.districtName} · Lead Implementer {record.leadImplementerName}</p>
            <p className="text-xs text-gray-500 mt-1">Due {formatDate(record.dueDate)}{cl.lastSavedAt && ` · Last saved ${formatDate(cl.lastSavedAt)}`}</p>
          </div>
          <div className="min-w-[16rem] text-right">
            <StatusChip status={checklistStatus(record)} />
            <p className="mt-2 text-sm text-gray-700">{counts.approved} of {counts.total} answers approved</p>
            <div className="mt-1 h-2 w-full rounded-full bg-gray-100" role="progressbar" aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={counts.approved}>
              <div className="h-2 rounded-full bg-emerald-500" style={{ width: `${counts.total ? (counts.approved / counts.total) * 100 : 0}%` }} />
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {counts.answered} answered · {counts.pending} waiting for review · {counts.returned} returned
            </p>
          </div>
        </div>
      </header>

      {(record.status === 'Closed' || record.status === 'Cancelled' || record.status === 'Completed') && <Notice tone="blue">This onboarding record is {record.status}. The checklist is read-only history.</Notice>}
      {internal && cl.needsReReview && <Notice>Modules changed after some answers were approved. Approved answers were not changed and no settings were reapplied. Please re-review.</Notice>}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter answers">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={`rounded-full border px-3 py-1 text-sm font-medium ${filter === c.id ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'}`}
          >
            {c.label} <span className={`ml-1 text-xs ${filter === c.id ? 'text-white/80' : 'text-gray-400'}`}>{c.n}</span>
          </button>
        ))}
        {reviewCheck.allowed && internal && pendingIds.length > 0 && (
          <button type="button" className="ml-auto text-sm font-semibold text-primary hover:underline" onClick={() => setSelected(new Set(pendingIds))}>
            Select all waiting for review ({pendingIds.length})
          </button>
        )}
      </div>

      {selected.size > 0 && internal && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-2.5" role="toolbar" aria-label="Selected answers">
          <span className="text-sm font-semibold text-gray-800">{selected.size} selected</span>
          <button className={`${btnPrimary} ${btnSm}`} disabled={!reviewCheck.allowed || selectedPending.length === 0} title={reviewCheck.reason ?? (selectedPending.length === 0 ? 'None of the selected answers are waiting for review.' : undefined)} onClick={() => approve(selectedPending)}>
            Approve ({selectedPending.length})
          </button>
          <button className={`${btnSecondary} ${btnSm}`} disabled={!reviewCheck.allowed || selectedPending.length === 0} onClick={() => setReturning(selectedPending)}>Return ({selectedPending.length})</button>
          <button className={`${btnSecondary} ${btnSm}`} disabled={!applyCheck.allowed || selectedApplicable.length === 0} title={applyCheck.reason ?? (selectedApplicable.length === 0 ? 'None of the selected answers have settings waiting to be applied.' : undefined)} onClick={() => apply(selectedApplicable)}>
            Apply ({selectedApplicable.length})
          </button>
          <button className="ml-auto text-sm font-semibold text-gray-500 hover:text-gray-800" onClick={() => setSelected(new Set())}>Clear</button>
        </div>
      )}

      {sections.length === 0 ? (
        <SectionCard><EmptyState title="No checklist questions are available" hint="The checklist is generated from the modules chosen when the onboarding record is created." /></SectionCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-[14rem_1fr]">
          <nav aria-label="Modules" className="space-y-1">
            {sections.map((s) => {
              const rows = s.questions.filter((q) => !q.internalOnly);
              const approved = rows.filter((q) => itemOf(q.id)?.status === 'Approved').length;
              const isCurrent = filter === 'all' && current?.moduleId === s.moduleId;
              return (
                <button key={s.moduleId} onClick={() => { setFilter('all'); setActive(s.moduleId); }} aria-current={isCurrent} className={`w-full rounded-lg border px-3 py-2 text-left text-sm ${isCurrent ? 'border-primary bg-primary/5 font-semibold text-primary' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'}`}>
                  {moduleName(s.moduleId)}
                  <span className="block text-xs font-normal text-gray-500">{approved} of {rows.length} approved</span>
                </button>
              );
            })}
          </nav>
          <div className="space-y-4">
            {filteredSections.length === 0 && <SectionCard><EmptyState title="Nothing here" hint="No answers match this filter." /></SectionCard>}
            {filteredSections.map((s) => (
              <SectionCard key={s.moduleId} title={moduleName(s.moduleId)}>
                <div className="-my-4">
                  {s.questions.map((q) => {
                    const item = itemOf(q.id);
                    if (!item) return null;
                    const work = workFor(q.id);
                    const rowEditable = editCheck.allowed && isItemEditable(item) && !q.internalOnly;
                    const canSelect = internal && reviewCheck.allowed && (item.status === 'Pending Review' || pendingToApply(q.id));
                    return (
                      <div key={q.id} className="border-b border-gray-100 py-4 last:border-0">
                        <div className="flex gap-3">
                          <div className="w-5 shrink-0 pt-0.5">
                            {canSelect && <input type="checkbox" aria-label={`Select ${q.id}`} checked={selected.has(q.id)} onChange={() => toggle(q.id)} />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                {q.internalOnly ? (
                                  <div>
                                    <p className="text-sm font-semibold text-gray-900">{q.text}</p>
                                    <p className="text-xs italic text-gray-500">Internal manual task. Not a district question.</p>
                                  </div>
                                ) : (
                                  <QuestionField bare adornment={internal ? <InternalInfo def={q} /> : undefined} def={q} value={answers[q.id]} onChange={(v) => setAnswer(q.id, v)} disabled={!rowEditable} error={errors[q.id]} sites={sites} />
                                )}
                              </div>
                              {!q.internalOnly && <StatusChip status={displayStatus(item, work.ops, work.tasks)} />}
                            </div>

                            <RowMeta item={item} />

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {rowEditable && (
                                <>
                                  <button className={`${btnPrimary} ${btnSm}`} onClick={() => submit([q.id])}>{item.status === 'Returned for Correction' ? 'Resubmit' : 'Submit'}</button>
                                  {internal && reviewCheck.allowed && <button className={`${btnSecondary} ${btnSm}`} onClick={() => submit([q.id], true)}>Submit & approve</button>}
                                </>
                              )}
                              {item.status === 'Pending Review' && internal && (
                                <>
                                  <button className={`${btnPrimary} ${btnSm}`} disabled={!reviewCheck.allowed} title={reviewCheck.reason} onClick={() => approve([q.id])}>Approve</button>
                                  <button className={`${btnSecondary} ${btnSm}`} disabled={!reviewCheck.allowed} title={reviewCheck.reason} onClick={() => setReturning([q.id])}>Return</button>
                                </>
                              )}
                              {item.status === 'Pending Review' && !internal && <span className="text-xs text-gray-500">Waiting for review.</span>}
                              {item.status === 'Approved' && internal && pendingToApply(q.id) && (
                                <button className={`${btnSecondary} ${btnSm}`} disabled={!applyCheck.allowed} title={applyCheck.reason} onClick={() => apply([q.id])}>Apply</button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {/* Buttons sit at the end of the page content, not in a pinned footer. Primary action first. */}
      {editCheck.allowed && (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button className={btnPrimary} disabled={editableAnswered.length === 0} title={editableAnswered.length === 0 ? 'Answer at least one question first.' : undefined} onClick={() => submit(editableAnswered)}>
            Submit all answered ({editableAnswered.length})
          </button>
          <button className={btnSecondary} onClick={save}>Save progress</button>
          {dirty && <span className="text-xs font-semibold text-amber-700">Unsaved changes</span>}
        </div>
      )}

      {returning && (
        <ConfirmDialog title="Return for Correction" confirmLabel="Return for Correction" reasonLabel="What needs to be corrected?" reasonRequired error={returnError} onConfirm={confirmReturn} onClose={() => { setReturning(null); setReturnError(null); }}>
          <p>{returning.length === 1 ? 'This answer' : `These ${returning.length} answers`} will go back to the district to edit and resubmit. Nothing is lost, and the district sees your reason.</p>
        </ConfirmDialog>
      )}
      {showAudit && <AuditHistoryDrawer recordId={record.id} entityName={record.districtName} scopes={['Checklist', 'Configuration', 'Overall']} onClose={() => setShowAudit(false)} />}
    </div>
  );
}

/**
 * The status shown on the row. "Approved" is not the last step when the answer still has settings to apply, so an
 * approved answer shows where its settings are: Apply pending / Apply failed / Manual task pending / Applied.
 */
function displayStatus(item: ChecklistItem, ops: Array<{ status: string }>, tasks: Array<{ status: string }>): string {
  if (item.status !== 'Approved') return item.status;
  if (ops.some((o) => o.status === 'Failed')) return 'Apply failed';
  if (ops.some((o) => o.status === 'Pending')) return 'Approved: apply pending';
  if (tasks.some((t) => t.status !== 'Completed')) return 'Approved: manual task pending';
  if (ops.length + tasks.length > 0) return 'Applied';
  return 'Approved';
}

/** Who did what to this answer. */
function RowMeta({ item }: { item: ChecklistItem }) {
  const parts: string[] = [];
  if (item.status === 'Pending Review' && item.submittedAt) parts.push(`Submitted by ${item.submittedBy} on ${formatDate(item.submittedAt)}`);
  if (item.status === 'Approved' && item.approvedAt) parts.push(`Approved by ${item.approvedBy} on ${formatDate(item.approvedAt)}`);
  return (
    <div className="mt-1.5 space-y-1">
      {item.status === 'Returned for Correction' && item.returnReason && (
        <p className="text-xs font-semibold text-red-700">Returned by {item.returnedBy}: {item.returnReason}</p>
      )}
      {parts.length > 0 && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
          {parts.join(' · ')}
        </p>
      )}
    </div>
  );
}
