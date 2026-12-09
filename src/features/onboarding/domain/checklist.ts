// Checklist roll-up and per-answer helpers. Review is per question, so the checklist as a whole has no status
// of its own: it is derived from its answers here. Pure functions; no React.
import { QUESTION_BY_ID } from './questions';
import { districtQuestions, isAnswered, isRequired } from './questionEngine';
import type { ChecklistItem, ChecklistStatus, ItemStatus, OnboardingRecord } from './types';

/** Statuses in which an answer can still be changed by the district or by Customer Support. */
export const EDITABLE_STATUSES: ItemStatus[] = ['Not Answered', 'Draft', 'Returned for Correction'];

export const isItemEditable = (item: ChecklistItem): boolean => EDITABLE_STATUSES.includes(item.status);

/** The answers that count: visible, district-facing questions that are required or have been answered. */
export function relevantItems(r: OnboardingRecord): ChecklistItem[] {
  const answers = r.checklist.answers;
  const ids = new Set(
    districtQuestions(r.checklist.items, answers, QUESTION_BY_ID)
      .filter((q) => isRequired(q) || isAnswered(q, answers[q.id]))
      .map((q) => q.id),
  );
  return r.checklist.items.filter((i) => ids.has(i.questionId));
}

export interface ChecklistCounts {
  total: number;
  notAnswered: number;
  draft: number;
  pending: number;
  returned: number;
  approved: number;
  /** Everything that has an answer (draft, submitted, returned or approved). */
  answered: number;
  /** Questions with an open help request (waiting on Customer Support, not on the district). */
  help: number;
  /** Missing, draft or returned answers the district can act on now: those with an open help request wait on us. */
  waitingOnCustomer: number;
}

export function checklistCounts(r: OnboardingRecord): ChecklistCounts {
  const items = relevantItems(r);
  const n = (s: ItemStatus) => items.filter((i) => i.status === s).length;
  const c = {
    total: items.length,
    notAnswered: n('Not Answered'),
    draft: n('Draft'),
    pending: n('Pending Review'),
    returned: n('Returned for Correction'),
    approved: n('Approved'),
    answered: 0,
    help: items.filter((i) => i.help?.open).length,
    waitingOnCustomer: items.filter((i) => EDITABLE_STATUSES.includes(i.status) && !i.help?.open).length,
  };
  c.answered = c.total - c.notAnswered;
  return c;
}

/**
 * The checklist as a whole: Completed when every answer is approved, Not Started when nothing has been answered,
 * otherwise In Progress. Which answers wait for review, or were returned, is per answer (see checklistCounts).
 */
export function checklistStatus(r: OnboardingRecord): ChecklistStatus {
  const c = checklistCounts(r);
  if (c.total === 0) return 'Not Started';
  if (c.approved === c.total) return 'Completed';
  return c.answered > 0 ? 'In Progress' : 'Not Started';
}

/**
 * True while any answer is still missing, in draft, or returned. The customer due date counts only while this is
 * true: once every answer has been submitted, any delay is on the review side. Answers with an open help request
 * do not count: the district is waiting on us (SME review, 2026-12-09); the 14-day idle rule still catches stalls.
 */
export function awaitingAnswers(r: OnboardingRecord): boolean {
  const c = checklistCounts(r);
  return c.total > 0 && c.waitingOnCustomer > 0;
}
