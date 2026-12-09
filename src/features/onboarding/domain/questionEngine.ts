// Metadata-driven question rules (NXT-78498 §3-4, NXT-78521). Pure functions; no React.
// One engine renders and validates every module; nothing here is question-specific except data in the JSON.

import type {
  Answers,
  AnswerValue,
  ChargeLimitAnswer,
  ChecklistItem,
  GracePeriodAnswer,
  ModuleId,
  QuestionDef,
  SiteGroup,
} from './types';

// ---- Value helpers -------------------------------------------------------------------------------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function parseEmails(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter(Boolean);
}

/** "Answered" distinguishes false, 0 and Unlimited from blank (UI-07: never collapse them). */
export function isAnswered(def: QuestionDef, value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return false;
  switch (def.input) {
    case 'yesNo':
      return typeof value === 'boolean';
    case 'number':
    case 'percentage':
      return typeof value === 'number' && Number.isFinite(value);
    case 'unlimitedOrNumber': {
      const v = value as ChargeLimitAnswer;
      return v.kind === 'unlimited' || (v.kind === 'amount' && typeof v.amount === 'number' && Number.isFinite(v.amount));
    }
    case 'gracePeriod': {
      const v = value as GracePeriodAnswer;
      return typeof v.academicYearStart === 'number' && !!v.endDate;
    }
    case 'siteGroups':
    case 'siteGroupsParent':
      return Array.isArray(value) && value.length > 0;
    case 'multiSelect':
      return Array.isArray(value) && value.length > 0;
    case 'manualTask':
      return true;
    default:
      return typeof value === 'string' && value.trim() !== '';
  }
}

/** Required unless the question is internal-only or the free-text "assisted" one (prototype convention; JSON leaves `required` null). */
export function isRequired(def: QuestionDef): boolean {
  return !def.internalOnly && def.input !== 'assistedText';
}

/** Returns an error message, or null when the (answered) value is valid. */
export function validateAnswer(def: QuestionDef, value: AnswerValue): string | null {
  switch (def.input) {
    case 'date':
      return isValidIsoDate(value) ? null : 'Enter a valid date.';
    case 'gracePeriod': {
      const v = value as GracePeriodAnswer;
      if (!isValidIsoDate(v.endDate)) return 'Enter a valid grace period end date.';
      if (v.endDate < `${v.academicYearStart}-07-01`) return 'The end date cannot be before the start of the academic year.';
      return null;
    }
    case 'percentage':
      return typeof value === 'number' && value >= 0 && value <= 100 ? null : 'Enter a percentage from 0 to 100.';
    case 'number':
      return typeof value === 'number' && value >= 0 ? null : 'Enter a number of 0 or more.';
    case 'unlimitedOrNumber': {
      const v = value as ChargeLimitAnswer;
      if (v.kind === 'unlimited') return null;
      return typeof v.amount === 'number' && v.amount >= 0 ? null : 'Choose Unlimited or enter an amount of 0 or more.';
    }
    case 'emails': {
      const list = parseEmails(String(value));
      if (list.length === 0) return 'Enter at least one email address.';
      const bad = list.find((e) => !EMAIL.test(e));
      return bad ? `"${bad}" is not a valid email address.` : null;
    }
    case 'select':
      return def.options.some((o) => o.value === value) ? null : 'Choose one of the options.';
    case 'multiSelect':
      return Array.isArray(value) && (value as string[]).every((v) => def.options.some((o) => o.value === v))
        ? null
        : 'Choose from the listed options.';
    case 'siteGroups':
    case 'siteGroupsParent': {
      const groups = value as SiteGroup[];
      for (const g of groups) {
        if (new Set(g.sites).size !== g.sites.length) return 'A site appears twice in the same group.';
        if (g.sites.length < 2) return 'Each group needs at least two sites.';
        if (def.input === 'siteGroupsParent' && (!g.parentSite || !g.sites.includes(g.parentSite))) {
          return 'Choose a parent site from the sites in each group.';
        }
      }
      return null;
    }
    default:
      return null;
  }
}

// ---- Conditions ---------------------------------------------------------------------------------
/**
 * showWhen with parent chaining: a question whose parent is hidden is hidden too.
 * Hidden answers are retained elsewhere but never counted (UI-07 Conditional behavior).
 */
export function isVisible(def: QuestionDef, answers: Answers, byId: Record<string, QuestionDef>): boolean {
  const w = def.showWhen;
  if (!w) return true;
  const parent = byId[w.questionId];
  if (parent && !isVisible(parent, answers, byId)) return false;
  const a = answers[w.questionId];
  if (a === undefined || a === null) return false;
  if (w.operator === 'contains') return Array.isArray(a) && (a as unknown[]).includes(w.value as never);
  return a === w.value;
}

// ---- Checklist views -----------------------------------------------------------------------------
export function indexById(defs: QuestionDef[]): Record<string, QuestionDef> {
  return Object.fromEntries(defs.map((d) => [d.id, d]));
}

/** Active (non-retired) checklist questions in JSON order. */
export function activeQuestions(items: ChecklistItem[], byId: Record<string, QuestionDef>): QuestionDef[] {
  return items
    .filter((i) => !i.retired && byId[i.questionId])
    .sort((a, b) => a.order - b.order)
    .map((i) => byId[i.questionId]);
}

/** Active and currently visible given the answers. */
export function visibleQuestions(
  items: ChecklistItem[],
  answers: Answers,
  byId: Record<string, QuestionDef>,
): QuestionDef[] {
  return activeQuestions(items, byId).filter((q) => isVisible(q, answers, byId));
}

/** Questions a district answers: visible and not internal-only. Drives progress and validation. */
export function districtQuestions(
  items: ChecklistItem[],
  answers: Answers,
  byId: Record<string, QuestionDef>,
): QuestionDef[] {
  return visibleQuestions(items, answers, byId).filter((q) => !q.internalOnly);
}

export interface ModuleSection {
  moduleId: ModuleId;
  questions: QuestionDef[];
}

/** Groups by selected module; a question shared by several modules appears once, under the first selected module that includes it. */
export function groupByModule(questions: QuestionDef[], selectedModules: ModuleId[]): ModuleSection[] {
  const sections = selectedModules.map((moduleId) => ({ moduleId, questions: [] as QuestionDef[] }));
  for (const q of questions) {
    const target = sections.find((s) => q.modules.includes(s.moduleId));
    if (target) target.questions.push(q);
  }
  return sections.filter((s) => s.questions.length > 0);
}

export interface Progress {
  answered: number;
  total: number;
}
export function progress(items: ChecklistItem[], answers: Answers, byId: Record<string, QuestionDef>): Progress {
  const qs = districtQuestions(items, answers, byId).filter(isRequired);
  return { answered: qs.filter((q) => isAnswered(q, answers[q.id])).length, total: qs.length };
}

export interface SubmissionResult {
  errors: Record<string, string>;
  /** First invalid question in checklist order, for focus. */
  firstInvalidId: string | null;
}

/** Validates visible, district-facing questions only (NXT-78521 Save and Submit). */
export function validateForSubmit(
  items: ChecklistItem[],
  answers: Answers,
  byId: Record<string, QuestionDef>,
): SubmissionResult {
  const errors: Record<string, string> = {};
  let firstInvalidId: string | null = null;
  for (const q of districtQuestions(items, answers, byId)) {
    const value = answers[q.id];
    let error: string | null = null;
    if (!isAnswered(q, value)) {
      if (isRequired(q)) error = 'This question is required.';
    } else {
      error = validateAnswer(q, value);
    }
    if (error) {
      errors[q.id] = error;
      if (!firstInvalidId) firstInvalidId = q.id;
    }
  }
  return { errors, firstInvalidId };
}

/** A new checklist item with no answer yet. */
export function blankItem(questionId: string, order: number): ChecklistItem {
  return {
    questionId,
    order,
    retired: false,
    status: 'Not Answered',
    submittedAt: null,
    submittedBy: null,
    returnReason: null,
    returnedAt: null,
    returnedBy: null,
    approvedAt: null,
    approvedBy: null,
    approvedValue: null,
    help: null,
  };
}

// ---- Checklist generation / synchronization (NXT-78498 §6, NXT-78510 §4) ----------------------------
export interface SyncResult {
  items: ChecklistItem[];
  added: string[];
  retired: string[];
  restored: string[];
}

/**
 * Builds or syncs a checklist for the selected modules.
 *  - new questions are added (no duplicates when shared by modules)
 *  - questions no longer needed by any selected module are retired (answers kept)
 *  - retired questions needed again are restored with their answers
 *  - unchanged questions are untouched
 */
export function syncChecklist(
  existing: ChecklistItem[],
  selectedModules: ModuleId[],
  defs: QuestionDef[],
): SyncResult {
  const needed = new Set(defs.filter((d) => d.modules.some((m) => selectedModules.includes(m))).map((d) => d.id));
  const byQuestion = new Map(existing.map((i) => [i.questionId, i]));
  const added: string[] = [];
  const retired: string[] = [];
  const restored: string[] = [];

  const items: ChecklistItem[] = existing.map((i) => {
    if (needed.has(i.questionId) && i.retired) {
      restored.push(i.questionId);
      return { ...i, retired: false };
    }
    if (!needed.has(i.questionId) && !i.retired) {
      retired.push(i.questionId);
      return { ...i, retired: true };
    }
    return i;
  });

  for (const d of defs) {
    if (needed.has(d.id) && !byQuestion.has(d.id)) {
      items.push(blankItem(d.id, d.order));
      added.push(d.id);
    }
  }
  items.sort((a, b) => a.order - b.order);
  return { items, added, retired, restored };
}

/** Human-readable answer for review, details and fulfillment screens. */
export function formatAnswer(def: QuestionDef, value: AnswerValue | undefined): string {
  if (!isAnswered(def, value)) return 'Not answered';
  switch (def.input) {
    case 'yesNo':
      return value === true ? 'Yes' : 'No';
    case 'percentage':
      return `${value}%`;
    case 'unlimitedOrNumber': {
      const v = value as ChargeLimitAnswer;
      return v.kind === 'unlimited' ? 'Unlimited' : `$${(v.amount ?? 0).toFixed(2)}`;
    }
    case 'gracePeriod': {
      const v = value as GracePeriodAnswer;
      return `Ends ${v.endDate} (academic year ${v.academicYearStart} - ${v.academicYearStart + 1})`;
    }
    case 'multiSelect':
      return (value as string[]).join(', ');
    case 'siteGroups':
    case 'siteGroupsParent':
      return (value as SiteGroup[])
        .map((g, i) => `Group ${i + 1}: ${g.sites.join(', ')}${g.parentSite ? ` (parent: ${g.parentSite})` : ''}`)
        .join('; ');
    default:
      return String(value);
  }
}
