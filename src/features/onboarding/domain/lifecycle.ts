// Lifecycle and workflow rules. Pure functions: (record, input, ctx) -> new record + audit events, or an error.
// Source: NXT-78506 (Add), NXT-78510 (Edit), NXT-78512 (Cancel), NXT-78521..78523 (Checklist),
// NXT-78528 (Manual/Completion), NXT-78530..78532 (Data Exchange), NXT-78534 (Complete/Close), spec.md §4.
// Permission checks are in access.ts and are done by the caller; these functions guard state only.

import { buildDxRequirements, dxCompletionBlockers, dxCounts, dxPhase, effectiveVerifyStatus, verifyBlocker } from './dataExchange';
import { awaitingAnswers, checklistCounts, checklistStatus, isItemEditable, relevantItems } from './checklist';
import { buildPlan, mergePlan, runOps } from './fulfillment';
import { newId } from './ids';
import {
  indexById,
  isAnswered,
  isRequired,
  isValidIsoDate,
  isVisible,
  syncChecklist,
  validateAnswer,
  validateForSubmit,
  type SubmissionResult,
} from './questionEngine';
import { QUESTION_BY_ID } from './questions';
import type {
  Answers,
  AuditEvent,
  AuditScope,
  ChecklistStatus,
  ConfigurationPhase,
  District,
  DxPhase,
  Implementer,
  ModuleId,
  OnboardingRecord,
  QuestionDef,
} from './types';

export interface Ctx {
  actor: string;
  /** ISO timestamp. Injected for testability. */
  now: string;
}

export type Outcome =
  | { ok: true; record: OnboardingRecord; events: AuditEvent[]; /** Answers that were skipped because they were missing or invalid. */ validation?: SubmissionResult }
  | { ok: false; error: string; validation?: SubmissionResult };

const fail = (error: string, validation?: SubmissionResult): Outcome => ({ ok: false, error, validation });

export function audit(
  recordId: string | null,
  scope: AuditScope,
  action: string,
  summary: string,
  ctx: Ctx,
  before?: unknown,
  after?: unknown,
): AuditEvent {
  return { id: newId('evt'), recordId, scope, action, actor: ctx.actor, at: ctx.now, summary, before, after };
}

const done = (record: OnboardingRecord, events: AuditEvent[], ctx: Ctx, activity = true): Outcome => ({
  ok: true,
  record: { ...record, updatedAt: ctx.now, updatedBy: ctx.actor, lastActivityAt: activity ? ctx.now : record.lastActivityAt },
  events,
});

const isOpen = (r: OnboardingRecord) => r.status === 'Draft' || r.status === 'Active';

/**
 * One onboarding per district (SME review, 2026-12-09; replaces "one open record per district", NXT-78506 §2).
 * A district can be onboarded only when:
 *  - it is not a demo district,
 *  - its own "Implementation complete" flag is No (implemented districts are excluded even if they never had a record), and
 *  - it has no onboarding record, or only Cancelled ones. A Completed or Closed onboarding keeps the district out.
 * Returns why the district is unavailable, or null when it can be onboarded.
 */
export function districtUnavailableReason(district: District, records: OnboardingRecord[]): string | null {
  if (district.isDemoDistrict) return `${district.name} is a demo district.`;
  if (district.implementationComplete) return `${district.name} is already marked Implementation complete.`;
  const existing = records.find((r) => r.districtId === district.id && r.status !== 'Cancelled');
  return existing ? `${district.name} already has an onboarding (${existing.status}).` : null;
}

/**
 * The catalog districts with Implementation complete flags that onboarding has set since (simulated district writes).
 * PRODUCTION NOTE: not needed there; the district record is read fresh.
 */
export function withImplementationFlags(districts: District[], markedComplete: Record<string, string>): District[] {
  return districts.map((d) => (markedComplete[d.id] && !d.implementationComplete ? { ...d, implementationComplete: true } : d));
}

/** The districts Add New offers: only those that can be onboarded. Hidden, not disabled, because the list is long. */
export function availableDistricts(districts: District[], records: OnboardingRecord[]): District[] {
  return districts.filter((d) => districtUnavailableReason(d, records) === null);
}

export type LicenseWarning = { kind: 'unavailable' } | { kind: 'missing'; moduleId: ModuleId };

/** Non-blocking license warnings (NXT-78506 §5). Never removes modules and never blocks saving. */
export function licenseWarnings(district: District | undefined, modules: ModuleId[]): LicenseWarning[] {
  if (!district) return [];
  if (!district.licenseInfoAvailable) return [{ kind: 'unavailable' }];
  return modules.filter((m) => !district.licensedModules.includes(m)).map((moduleId) => ({ kind: 'missing' as const, moduleId }));
}

// ---- Create / Edit / Cancel ---------------------------------------------------------------------------
export interface CreateInput {
  district: District;
  implementer: Implementer;
  moduleIds: ModuleId[];
  dueDate: string;
}

export function createRecord(input: CreateInput, existing: OnboardingRecord[], defs: QuestionDef[], ctx: Ctx): Outcome {
  if (!input.district) return fail('Select a district.');
  if (!input.implementer) return fail('Select a Lead Implementer.');
  if (input.moduleIds.length === 0) return fail('Select at least one module.');
  if (!isValidIsoDate(input.dueDate)) return fail('Enter a customer due date.');
  // Safety net: the Add form only offers available districts, but two people could pick the same one at once.
  const unavailable = districtUnavailableReason(input.district, existing);
  if (unavailable) return fail(unavailable);
  const sync = syncChecklist([], input.moduleIds, defs);
  const id = newId('onb');
  const record: OnboardingRecord = {
    id,
    districtId: input.district.id,
    districtName: input.district.name,
    leadImplementerId: input.implementer.id,
    leadImplementerName: input.implementer.name,
    moduleIds: input.moduleIds,
    status: 'Draft',
    dueDate: input.dueDate,
    createdAt: ctx.now,
    createdBy: ctx.actor,
    updatedAt: ctx.now,
    updatedBy: ctx.actor,
    lastActivityAt: ctx.now,
    activatedAt: null,
    completedAt: null,
    completedBy: null,
    closedAt: null,
    closedBy: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelReason: null,
    checklist: {
      items: sync.items,
      answers: {},
      lastSavedAt: null,
      lastSavedBy: null,
      submittedAt: null,
      approvedAt: null,
      needsReReview: false,
    },
    fulfillment: { ops: [], manualTasks: [], planGeneratedAt: null, completedAt: null, completedBy: null },
    dataExchange: { items: buildDxRequirements(input.moduleIds), completedAt: null, completedBy: null },
  };
  return {
    ok: true,
    record,
    events: [
      audit(id, 'Configuration', 'Created', `Onboarding created for ${record.districtName} (Draft). ${sync.items.length} checklist questions generated for ${input.moduleIds.length} module(s). Due ${input.dueDate}.`, ctx, undefined, {
        district: record.districtName,
        leadImplementer: record.leadImplementerName,
        modules: input.moduleIds,
        dueDate: input.dueDate,
        status: 'Draft',
      }),
      audit(id, 'Checklist', 'Notification (mock)', `Email to ${record.districtName} contacts: your onboarding checklist is ready. Due ${input.dueDate}. (Mock: nothing was sent.)`, ctx),
    ],
  };
}

export interface EditInput {
  implementer?: Implementer;
  moduleIds?: ModuleId[];
  dueDate?: string;
}

export function editRecord(r: OnboardingRecord, input: EditInput, defs: QuestionDef[], ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`${r.status} records cannot be edited.`);
  const events: AuditEvent[] = [];
  let next: OnboardingRecord = { ...r };

  if (input.implementer && input.implementer.id !== r.leadImplementerId) {
    events.push(audit(r.id, 'Configuration', 'Lead Implementer changed', `${r.leadImplementerName} -> ${input.implementer.name}`, ctx, r.leadImplementerName, input.implementer.name));
    next = { ...next, leadImplementerId: input.implementer.id, leadImplementerName: input.implementer.name };
  }
  if (input.dueDate && input.dueDate !== r.dueDate) {
    if (!isValidIsoDate(input.dueDate)) return fail('Enter a valid due date.');
    events.push(audit(r.id, 'Configuration', 'Due date changed', `${r.dueDate} -> ${input.dueDate}`, ctx, r.dueDate, input.dueDate));
    next = { ...next, dueDate: input.dueDate };
  }
  if (input.moduleIds) {
    if (input.moduleIds.length === 0) return fail('Select at least one module.');
    const changed = input.moduleIds.slice().sort().join() !== r.moduleIds.slice().sort().join();
    if (changed) {
      const sync = syncChecklist(r.checklist.items, input.moduleIds, defs);
      events.push(
        audit(r.id, 'Configuration', 'Modules changed', `Modules: ${r.moduleIds.join(', ')} -> ${input.moduleIds.join(', ')}.`, ctx, r.moduleIds, input.moduleIds),
        audit(
          r.id,
          'Checklist',
          'Checklist synchronized',
          `${sync.added.length} question(s) added, ${sync.retired.length} retired, ${sync.restored.length} restored. Existing answers kept.`,
          ctx,
          undefined,
          { added: sync.added, retired: sync.retired, restored: sync.restored },
        ),
      );
      const existingNames = new Set(r.dataExchange.items.map((i) => i.name));
      const newDx = buildDxRequirements(input.moduleIds)
        .filter((i) => !existingNames.has(i.name))
        .map((i, n) => ({ ...i, id: `dx-${r.dataExchange.items.length + n + 1}` }));
      const anyApproved = r.checklist.items.some((i) => i.status === 'Approved');
      const needsReReview = anyApproved ? true : r.checklist.needsReReview;
      if (anyApproved) {
        events.push(audit(r.id, 'Checklist', 'Flagged for re-review', 'Modules changed after some answers were approved. Approved answers were not changed and no settings were reapplied.', ctx));
      }
      next = {
        ...next,
        moduleIds: input.moduleIds,
        checklist: { ...next.checklist, items: sync.items, needsReReview },
        dataExchange: { ...next.dataExchange, items: [...next.dataExchange.items, ...newDx] },
      };
    }
  }
  if (events.length === 0) return fail('No changes to save.');
  return done(next, events, ctx);
}

export function cancelRecord(r: OnboardingRecord, reason: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`${r.status} records cannot be cancelled.`);
  if (!reason.trim()) return fail('Enter a cancellation reason.');
  const next: OnboardingRecord = { ...r, status: 'Cancelled', cancelledAt: ctx.now, cancelledBy: ctx.actor, cancelReason: reason.trim() };
  return done(next, [audit(r.id, 'Configuration', 'Cancelled', `Status ${r.status} -> Cancelled. Reason: ${reason.trim()}`, ctx, r.status, 'Cancelled')], ctx);
}

// ---- Checklist workflow: review is per question -------------------------------------------------------
// Each answer has its own status: Not Answered -> Draft -> Pending Review -> Approved (or Returned for Correction).
// The district, or Customer Support on its behalf (often on a phone call), answers and submits; a reviewer approves or
// returns each answer. Approving an answer locks it and queues its settings; nothing is applied until Apply.

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Records the milestone times the first time each is reached. */
function withMilestones(r: OnboardingRecord, ctx: Ctx): OnboardingRecord {
  const c = checklistCounts(r);
  let { submittedAt, approvedAt } = r.checklist;
  if (!submittedAt && c.total > 0 && c.notAnswered + c.draft + c.returned === 0) submittedAt = ctx.now;
  if (!approvedAt && c.total > 0 && c.approved === c.total) approvedAt = ctx.now;
  if (submittedAt === r.checklist.submittedAt && approvedAt === r.checklist.approvedAt) return r;
  return { ...r, checklist: { ...r.checklist, submittedAt, approvedAt } };
}

/** Saves working answers. Locked answers (submitted or approved) cannot change. */
function applyAnswers(r: OnboardingRecord, answers: Answers, byId: Record<string, QuestionDef>, ctx: Ctx): OnboardingRecord {
  const merged: Answers = { ...answers };
  for (const i of r.checklist.items) {
    if (isItemEditable(i)) continue;
    if (i.questionId in r.checklist.answers) merged[i.questionId] = r.checklist.answers[i.questionId];
    else delete merged[i.questionId];
  }
  const items = r.checklist.items.map((i) => {
    const def = byId[i.questionId];
    if (i.retired || !def || !isItemEditable(i) || i.status === 'Returned for Correction') return i;
    return { ...i, status: isAnswered(def, merged[i.questionId]) ? ('Draft' as const) : ('Not Answered' as const) };
  });
  return { ...r, checklist: { ...r.checklist, items, answers: merged, lastSavedAt: ctx.now, lastSavedBy: ctx.actor } };
}

/** Draft -> Active on the first save or submission (spec). */
function activate(r: OnboardingRecord, ctx: Ctx, events: AuditEvent[], why: string): OnboardingRecord {
  if (r.status !== 'Draft') return r;
  events.push(audit(r.id, 'Configuration', 'Status changed', `Status Draft -> Active (${why}).`, ctx, 'Draft', 'Active'));
  return { ...r, status: 'Active', activatedAt: ctx.now };
}

const ids = (list: string[]) => (list.length <= 6 ? list.join(', ') : `${list.slice(0, 6).join(', ')} and ${list.length - 6} more`);

export function saveChecklist(r: OnboardingRecord, answers: Answers, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  if (!relevantItems(r).some(isItemEditable)) return fail('The checklist is locked: every answer is submitted or approved.');
  const events: AuditEvent[] = [audit(r.id, 'Checklist', 'Progress saved', 'Checklist answers saved.', ctx)];
  const saved = activate(applyAnswers(r, answers, QUESTION_BY_ID, ctx), ctx, events, 'first save');
  return done(saved, events, ctx);
}

export interface SubmitOptions {
  /** Customer Support shortcut for answers it entered itself: submit and approve in one step. */
  approve?: boolean;
  sites?: string[];
}

/** Syncs the plan (settings and manual tasks) to what is approved right now. */
function syncFulfillment(r: OnboardingRecord, defs: QuestionDef[], sites: string[], now: string): OnboardingRecord {
  const byId = indexById(defs);
  const approved = r.checklist.items.filter((i) => !i.retired && i.status === 'Approved');
  const approvedAnswers: Answers = {};
  for (const i of approved) if (i.approvedValue !== null) approvedAnswers[i.questionId] = i.approvedValue;
  // Internal-only manual tasks (e.g. ADA setup) have no answer to approve; they apply once their parent answer is approved.
  const internalOnly = r.checklist.items.filter((i) => !i.retired && byId[i.questionId]?.internalOnly);
  const visibleIds = [...approved, ...internalOnly]
    .map((i) => i.questionId)
    .filter((id) => byId[id] && isVisible(byId[id], approvedAnswers, byId));
  const plan = buildPlan(approvedAnswers, visibleIds, byId, sites, now);
  const merged = mergePlan(r.fulfillment, plan, byId);
  return {
    ...r,
    fulfillment: {
      ...r.fulfillment,
      ops: merged.ops,
      manualTasks: merged.manualTasks,
      planGeneratedAt: r.fulfillment.planGeneratedAt ?? (merged.ops.length + merged.manualTasks.length > 0 ? now : null),
    },
  };
}

function approveCore(r: OnboardingRecord, wanted: string[], defs: QuestionDef[], sites: string[], ctx: Ctx): { record: OnboardingRecord; events: AuditEvent[] } | null {
  const pending = r.checklist.items.filter((i) => !i.retired && i.status === 'Pending Review' && wanted.includes(i.questionId)).map((i) => i.questionId);
  if (pending.length === 0) return null;
  const wasComplete = checklistStatus(r) === 'Completed';
  const items = r.checklist.items.map((i) =>
    pending.includes(i.questionId)
      ? { ...i, status: 'Approved' as const, approvedAt: ctx.now, approvedBy: ctx.actor, approvedValue: clone(r.checklist.answers[i.questionId] ?? null) }
      : i,
  );
  let next: OnboardingRecord = { ...r, checklist: { ...r.checklist, items } };
  const beforeWork = r.fulfillment.ops.length + r.fulfillment.manualTasks.length;
  next = syncFulfillment(next, defs, sites, ctx.now);
  const queued = next.fulfillment.ops.length + next.fulfillment.manualTasks.length - beforeWork;
  next = withMilestones(next, ctx);
  const events: AuditEvent[] = [
    audit(
      r.id,
      'Checklist',
      'Approved',
      `${pending.length} answer(s) approved: ${ids(pending)}. Locked. ${queued} setting(s) or manual task(s) queued; nothing is applied until Apply is clicked.`,
      ctx,
      'Pending Review',
      'Approved',
    ),
  ];
  if (!wasComplete && checklistStatus(next) === 'Completed') {
    events.push(audit(r.id, 'Checklist', 'Notification (mock)', `Email to ${r.districtName} contacts: every checklist answer is approved. (Mock: nothing was sent.)`, ctx));
  }
  return { record: next, events };
}

/**
 * Submits the given answers for review (saving the working answers first). Answers that are missing or invalid are
 * reported in `validation` and skipped; the rest are submitted. With `approve`, Customer Support's own entries go
 * straight to Approved.
 */
export function submitItems(r: OnboardingRecord, wanted: string[], answers: Answers, defs: QuestionDef[], ctx: Ctx, opts: SubmitOptions = {}): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const byId = indexById(defs);
  const saved = applyAnswers(r, answers, byId, ctx);
  const errors: Record<string, string> = {};
  const ready: string[] = [];
  for (const id of wanted) {
    const item = saved.checklist.items.find((i) => i.questionId === id && !i.retired);
    const def = byId[id];
    if (!item || !def || def.internalOnly || !isItemEditable(item)) continue;
    if (!isVisible(def, saved.checklist.answers, byId)) continue;
    const value = saved.checklist.answers[id];
    if (!isAnswered(def, value)) {
      if (isRequired(def)) errors[id] = 'This question is required.';
      continue;
    }
    const problem = validateAnswer(def, value);
    if (problem) errors[id] = problem;
    else ready.push(id);
  }
  const keys = Object.keys(errors);
  const validation: SubmissionResult | undefined = keys.length ? { errors, firstInvalidId: keys[0] } : undefined;
  if (ready.length === 0) return fail(keys.length ? `${keys.length} question(s) need attention.` : 'There is nothing to submit.', validation);

  const resubmitted = ready.filter((id) => saved.checklist.items.find((i) => i.questionId === id)?.status === 'Returned for Correction');
  // Submitting an answer closes its open help request: the district has what it needed.
  const helpClosed = ready.filter((id) => saved.checklist.items.find((i) => i.questionId === id)?.help?.open);
  const items = saved.checklist.items.map((i) =>
    ready.includes(i.questionId)
      ? {
          ...i,
          status: 'Pending Review' as const,
          submittedAt: ctx.now,
          submittedBy: ctx.actor,
          help: i.help?.open ? { ...i.help, open: false, resolvedBy: ctx.actor, resolvedAt: ctx.now } : i.help,
        }
      : i,
  );
  const events: AuditEvent[] = [
    audit(
      r.id,
      'Checklist',
      resubmitted.length === ready.length ? 'Resubmitted' : 'Submitted',
      `${ready.length} answer(s) submitted for review: ${ids(ready)}.`,
      ctx,
      undefined,
      { questions: ready },
    ),
  ];
  if (helpClosed.length > 0) {
    events.push(audit(r.id, 'Checklist', 'Help request closed', `Answer submitted, so the help request was closed: ${ids(helpClosed)}.`, ctx));
  }
  let next = activate({ ...saved, checklist: { ...saved.checklist, items } }, ctx, events, 'first submission');
  next = withMilestones(next, ctx);
  if (opts.approve) {
    const core = approveCore(next, ready, defs, opts.sites ?? [], ctx);
    if (core) {
      next = core.record;
      events.push(...core.events);
    }
  }
  const out = done(next, events, ctx);
  return out.ok ? { ...out, validation } : out;
}

/** Returns the given answers (which must be in Pending Review) to the district for correction. */
export function returnItems(r: OnboardingRecord, wanted: string[], reason: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const pending = r.checklist.items.filter((i) => !i.retired && i.status === 'Pending Review' && wanted.includes(i.questionId)).map((i) => i.questionId);
  if (pending.length === 0) return fail('Only answers in Pending Review can be returned.');
  if (!reason.trim()) return fail('Enter a reason for the correction.');
  const items = r.checklist.items.map((i) =>
    pending.includes(i.questionId) ? { ...i, status: 'Returned for Correction' as const, returnReason: reason.trim(), returnedAt: ctx.now, returnedBy: ctx.actor } : i,
  );
  return done(
    { ...r, checklist: { ...r.checklist, items } },
    [
      audit(r.id, 'Checklist', 'Returned for correction', `${pending.length} answer(s) returned: ${ids(pending)}. Reason: ${reason.trim()}`, ctx, 'Pending Review', 'Returned for Correction'),
      audit(r.id, 'Checklist', 'Notification (mock)', `Email to ${r.districtName} contacts: ${pending.length} answer(s) were returned for correction. (Mock: nothing was sent.)`, ctx),
    ],
    ctx,
  );
}

// ---- Help requests (SME review, 2026-12-09) ---------------------------------------------------------
// The district (or Customer Support on its behalf) can ask for help with any question that is not yet approved:
// with a note, or as a flag to discuss on the next call. Emailing the Lead Implementer is optional (unchecked by
// default) because often the district only wants to discuss it on the next call.

export interface HelpInput {
  note?: string;
  emailLead: boolean;
}

export function requestHelp(r: OnboardingRecord, questionId: string, input: HelpInput, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const item = r.checklist.items.find((i) => i.questionId === questionId && !i.retired);
  if (!item) return fail('Question not found.');
  if (item.status === 'Approved') return fail('This answer is already approved.');
  const note = input.note?.trim() || null;
  const help = { open: true, note, requestedBy: ctx.actor, requestedAt: ctx.now, emailedLead: input.emailLead, reply: null, resolvedBy: null, resolvedAt: null };
  const items = r.checklist.items.map((i) => (i === item ? { ...i, help } : i));
  const events = [
    audit(r.id, 'Checklist', 'Help requested', `${questionId}: ${note ? `"${note}"` : 'flagged to discuss on the next call.'}`, ctx, undefined, { note, emailLead: input.emailLead }),
  ];
  if (input.emailLead) {
    events.push(audit(r.id, 'Checklist', 'Notification (mock)', `Email to ${r.leadImplementerName} (Lead Implementer): ${r.districtName} asked for help with ${questionId}${note ? `: "${note}"` : ''}. (Mock: nothing was sent.)`, ctx));
  }
  return done({ ...r, checklist: { ...r.checklist, items } }, events, ctx);
}

/** Customer Support closes a help request, optionally with a reply the district sees on the question. */
export function resolveHelp(r: OnboardingRecord, questionId: string, reply: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const item = r.checklist.items.find((i) => i.questionId === questionId && !i.retired);
  if (!item?.help?.open) return fail('There is no open help request on this question.');
  const text = reply.trim() || null;
  const items = r.checklist.items.map((i) => (i === item ? { ...i, help: { ...item.help!, open: false, reply: text, resolvedBy: ctx.actor, resolvedAt: ctx.now } } : i));
  const events = [audit(r.id, 'Checklist', 'Help resolved', `${questionId}: ${text ? `replied "${text}"` : 'resolved (discussed).'}`, ctx, item.help.note, text)];
  if (text) {
    events.push(audit(r.id, 'Checklist', 'Notification (mock)', `Email to ${r.districtName} contacts: SchoolCafé replied to your question on ${questionId}. (Mock: nothing was sent.)`, ctx));
  }
  return done({ ...r, checklist: { ...r.checklist, items } }, events, ctx);
}

/** Approves the given answers (which must be in Pending Review), locking them and queuing their settings. */
export function approveItems(r: OnboardingRecord, wanted: string[], defs: QuestionDef[], sites: string[], ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const core = approveCore(r, wanted, defs, sites, ctx);
  if (!core) return fail('Only answers in Pending Review can be approved.');
  return done(core.record, core.events, ctx);
}

const pendingIds = (r: OnboardingRecord) => r.checklist.items.filter((i) => !i.retired && i.status === 'Pending Review').map((i) => i.questionId);

/** Convenience: submit every answer at once, requiring all visible required questions to be valid. */
export function submitChecklist(r: OnboardingRecord, answers: Answers, defs: QuestionDef[], ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const byId = indexById(defs);
  const merged = applyAnswers(r, answers, byId, ctx);
  const editable = relevantItems(merged).filter(isItemEditable).map((i) => i.questionId);
  if (editable.length === 0) return fail('The checklist has already been submitted.');
  const validation = validateForSubmit(merged.checklist.items, merged.checklist.answers, byId);
  const n = Object.keys(validation.errors).length;
  if (n > 0) return fail(`${n} question(s) need attention.`, validation);
  return submitItems(r, editable, answers, defs, ctx);
}

/** Convenience: return every answer that is waiting for review. */
export function returnChecklist(r: OnboardingRecord, reason: string, ctx: Ctx): Outcome {
  return returnItems(r, pendingIds(r), reason, ctx);
}

/** Convenience: approve every answer that is waiting for review. */
export function approveChecklist(r: OnboardingRecord, defs: QuestionDef[], sites: string[], ctx: Ctx): Outcome {
  return approveItems(r, pendingIds(r), defs, sites, ctx);
}

// ---- Contact the customer (UI only; nothing is sent) --------------------------------------------------
export function contactCustomer(r: OnboardingRecord, channel: 'Email' | 'Phone', message: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  if (!message.trim()) return fail('Write a message or call notes first.');
  const what = channel === 'Email' ? 'Email' : 'Phone call';
  return done(
    r,
    [audit(r.id, 'Checklist', `${what} to customer (mock)`, `${what} to ${r.districtName} recorded. Nothing was sent: contacting customers is built in production.`, ctx, undefined, { channel, message: message.trim() })],
    ctx,
  );
}

// ---- Fulfillment --------------------------------------------------------------------------------------
/**
 * Applies pending settings (simulated). Optionally only the settings that belong to the given questions, so a reviewer
 * can approve an answer and apply just that one.
 */
export function applyConfiguration(r: OnboardingRecord, failIds: string[], ctx: Ctx, retryOnly = false, onlyQuestionIds?: string[]): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  if (r.fulfillment.completedAt) return fail('Configuration is already complete.');
  const statuses: Array<'Pending' | 'Failed'> = retryOnly ? ['Failed'] : ['Pending'];
  const run = runOps(r.fulfillment.ops, statuses, failIds, ctx.now, onlyQuestionIds ? (op) => op.questionIds.some((q) => onlyQuestionIds.includes(q)) : undefined);
  if (run.attempted.length === 0) return fail(retryOnly ? 'There are no failed operations to retry.' : 'There are no pending settings to apply. Approve an answer first.');
  const failed = run.ops.filter((o) => run.attempted.includes(o.id) && o.status === 'Failed');
  const next: OnboardingRecord = { ...r, fulfillment: { ...r.fulfillment, ops: run.ops } };
  return done(
    next,
    [
      audit(
        r.id,
        'Fulfillment',
        retryOnly ? 'Retry failed (simulated)' : 'Apply Configuration (simulated)',
        `${run.attempted.length} operation(s) attempted: ${run.attempted.length - failed.length} succeeded, ${failed.length} failed. ${retryOnly ? 'Successful operations were not re-applied.' : ''}`.trim(),
        ctx,
        undefined,
        { attempted: run.attempted, failed: failed.map((o) => ({ id: o.id, error: o.error })) },
      ),
    ],
    ctx,
  );
}

export function completeManualTask(r: OnboardingRecord, taskId: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const task = r.fulfillment.manualTasks.find((t) => t.id === taskId);
  if (!task) return fail('Task not found.');
  if (task.status === 'Completed') return fail('Task is already complete.');
  const tasks = r.fulfillment.manualTasks.map((t) => (t.id === taskId ? { ...t, status: 'Completed' as const, completedBy: ctx.actor, completedAt: ctx.now } : t));
  return done(
    { ...r, fulfillment: { ...r.fulfillment, manualTasks: tasks } },
    [audit(r.id, 'Fulfillment', 'Manual task completed', `${task.questionId}: ${task.title}`, ctx)],
    ctx,
  );
}

export type ConfigurationState = { phase: ConfigurationPhase; blockers: string[] };

export function configurationState(r: OnboardingRecord): ConfigurationState {
  if (r.fulfillment.completedAt) return { phase: 'Complete', blockers: [] };
  const blockers = [
    ...(checklistStatus(r) === 'Completed' ? [] : ['Not every checklist answer is approved yet.']),
    ...r.fulfillment.ops.filter((o) => o.status !== 'Completed').map((o) => `${o.system}: ${o.target}${o.siteName ? ` (${o.siteName})` : ''} is ${o.status}`),
    ...r.fulfillment.manualTasks.filter((t) => t.status !== 'Completed').map((t) => `Manual: ${t.title} is ${t.status}`),
  ];
  const started = r.fulfillment.ops.some((o) => o.attempts > 0) || r.fulfillment.manualTasks.some((t) => t.status === 'Completed');
  return { phase: started ? 'In Progress' : 'Not Started', blockers };
}

export function completeConfiguration(r: OnboardingRecord, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const state = configurationState(r);
  if (state.phase === 'Complete') return fail('Configuration is already complete.');
  if (state.blockers.length > 0) return fail(`${state.blockers.length} item(s) are not complete.`);
  return done(
    { ...r, fulfillment: { ...r.fulfillment, completedAt: ctx.now, completedBy: ctx.actor } },
    [audit(r.id, 'Fulfillment', 'Configuration completed', 'All automated and manual configuration is complete. This is not overall onboarding completion.', ctx)],
    ctx,
  );
}

// ---- Data Exchange (mock) -----------------------------------------------------------------------------
function updateDx(r: OnboardingRecord, itemId: string, patch: (i: OnboardingRecord['dataExchange']['items'][number]) => OnboardingRecord['dataExchange']['items'][number]) {
  return { ...r, dataExchange: { ...r.dataExchange, items: r.dataExchange.items.map((i) => (i.id === itemId ? patch(i) : i)) } };
}

/** Simulates saving a valid configuration in the existing Data Exchange screen. Bumps the revision if already verified. */
export function saveDxConfig(r: OnboardingRecord, itemId: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const item = r.dataExchange.items.find((i) => i.id === itemId);
  if (!item) return fail('Requirement not found.');
  const next = updateDx(r, itemId, (i) => ({ ...i, configStatus: 'Configured', configRevision: i.configStatus === 'Configured' ? i.configRevision + 1 : i.configRevision, lastActivityAt: ctx.now }));
  return done(next, [audit(r.id, 'Data Exchange', 'Configuration saved', `${item.name}: configuration saved (Configured).`, ctx)], ctx);
}

export function recordDxRun(r: OnboardingRecord, itemId: string, outcome: 'Success' | 'Failed', ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const item = r.dataExchange.items.find((i) => i.id === itemId);
  if (!item) return fail('Requirement not found.');
  const run = {
    at: ctx.now,
    outcome,
    runId: `RUN-${(item.runs.length + 1).toString().padStart(4, '0')}`,
    details: outcome === 'Success' ? 'Import completed. All rows processed. (Simulated.)' : 'Import failed: 14 rows rejected, see Activity Monitor. (Simulated.)',
  };
  const next = updateDx(r, itemId, (i) => ({ ...i, runs: [...i.runs, run], lastActivityAt: ctx.now }));
  return done(next, [audit(r.id, 'Data Exchange', 'Import run (simulated)', `${item.name}: ${run.runId} ${outcome}.`, ctx)], ctx);
}

export function verifyDxItem(r: OnboardingRecord, itemId: string, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  const item = r.dataExchange.items.find((i) => i.id === itemId);
  if (!item) return fail('Requirement not found.');
  const blocker = verifyBlocker(item);
  if (blocker) return fail(blocker);
  const run = item.runs[item.runs.length - 1];
  const next = updateDx(r, itemId, (i) => ({ ...i, verifyStatus: 'Verified', verifiedRevision: i.configRevision, verifiedBy: ctx.actor, verifiedAt: ctx.now, lastActivityAt: ctx.now }));
  return done(next, [audit(r.id, 'Data Exchange', 'Verified', `${item.name}: verified using ${run.runId} (${run.outcome}).`, ctx)], ctx);
}

export function completeDataExchange(r: OnboardingRecord, ctx: Ctx): Outcome {
  if (!isOpen(r)) return fail(`The onboarding record is ${r.status}.`);
  if (dxPhase(r) === 'Complete') return fail('Data Exchange is already complete.');
  const blockers = dxCompletionBlockers(r);
  if (blockers.length > 0) return fail(`${blockers.length} requirement(s) are not finished.`);
  return done(
    { ...r, dataExchange: { ...r.dataExchange, completedAt: ctx.now, completedBy: ctx.actor } },
    [audit(r.id, 'Data Exchange', 'Data Exchange completed', 'All required imports are configured and verified. This is not overall onboarding completion.', ctx)],
    ctx,
  );
}

// ---- Overall ------------------------------------------------------------------------------------------
export interface Phases {
  checklist: ChecklistStatus;
  configuration: ConfigurationPhase;
  dataExchange: DxPhase;
}

export function phases(r: OnboardingRecord): Phases {
  return { checklist: checklistStatus(r), configuration: configurationState(r).phase, dataExchange: dxPhase(r) };
}

/** Completion gate (NXT-78534): approved checklist, complete configuration, complete (or not applicable) Data Exchange. */
export function completionBlockers(r: OnboardingRecord): string[] {
  const p = phases(r);
  const out: string[] = [];
  if (p.checklist !== 'Completed') out.push(`Checklist is ${p.checklist}`);
  if (p.configuration !== 'Complete') out.push(`Configuration is ${p.configuration}`);
  if (p.dataExchange !== 'Complete' && p.dataExchange !== 'Not Applicable') out.push(`Data Exchange is ${p.dataExchange}`);
  return out;
}

export interface CompleteOptions {
  /**
   * The user's answer to "Also mark implementation complete for the district?" (product owner, 2026-12-09).
   * Never automatic: implementation can continue on other products after onboarding. The caller writes the flag
   * to the district record; this rule only audits it.
   */
  markImplementationComplete?: boolean;
}

export function completeOnboarding(r: OnboardingRecord, ctx: Ctx, opts: CompleteOptions = {}): Outcome {
  if (!isOpen(r)) return fail(`${r.status} records cannot be completed.`);
  const blockers = completionBlockers(r);
  if (blockers.length > 0) return fail(`Outstanding work: ${blockers.join('; ')}.`);
  const events = [audit(r.id, 'Overall', 'Completed', `Status ${r.status} -> Completed. This is not the district's go-live.`, ctx, r.status, 'Completed')];
  if (opts.markImplementationComplete) {
    events.push(audit(r.id, 'Overall', 'District marked Implementation complete', `${r.districtName}: Implementation complete set to Yes on the district record. (Simulated write.)`, ctx, 'No', 'Yes'));
  }
  return done({ ...r, status: 'Completed', completedAt: ctx.now, completedBy: ctx.actor }, events, ctx);
}

export function closeRecord(r: OnboardingRecord, ctx: Ctx): Outcome {
  if (r.status !== 'Completed') return fail('Only Completed records can be closed.');
  return done(
    { ...r, status: 'Closed', closedAt: ctx.now, closedBy: ctx.actor },
    [audit(r.id, 'Overall', 'Closed', 'Status Completed -> Closed. The record is now read-only history.', ctx, 'Completed', 'Closed')],
    ctx,
  );
}

// ---- Needs attention ----------------------------------------------------------------------------------
export const STALE_AFTER_DAYS = 14;

/** Why a record needs attention (spec §4). Empty means it does not. Closed, Cancelled and Completed never do. */
export function attentionReasons(r: OnboardingRecord, now: string): string[] {
  if (!isOpen(r)) return [];
  const out: string[] = [];
  const today = now.slice(0, 10);
  if (awaitingAnswers(r) && r.dueDate < today) out.push(`Customer due date passed (${r.dueDate})`);
  const failedOps = r.fulfillment.ops.filter((o) => o.status === 'Failed').length;
  if (failedOps > 0) out.push(`${failedOps} configuration operation(s) failed`);
  if (dxCounts(r).failed > 0) out.push('A Data Exchange import run failed');
  if (r.dataExchange.items.some((i) => i.verifyStatus === 'Verified' && effectiveVerifyStatus(i).status !== 'Verified')) out.push('A Data Exchange verification is out of date');
  if (r.checklist.needsReReview) out.push('Modules changed after approval; re-review the checklist');
  const idleDays = Math.floor((Date.parse(now) - Date.parse(r.lastActivityAt)) / 86_400_000);
  if (idleDays >= STALE_AFTER_DAYS) out.push(`No activity for ${idleDays} days`);
  return out;
}

