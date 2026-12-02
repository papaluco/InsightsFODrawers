// Builds QuestionDef[] from the source JSON (45 definitions) plus the prototype mapping decisions.
// NXT-78498 §2: stable Question ID, module grouping, input type, conditions, fulfillment mapping.

import questionsJson from '../data/questions.json';
import decisionsJson from '../data/mappingDecisions.json';
import type {
  Confidence,
  FulfillmentGroup,
  FulfillmentMode,
  InputKind,
  ModuleId,
  Option,
  QuestionDef,
  ShowWhen,
} from './types';

interface RawQuestion {
  id: string;
  section: string;
  question: string;
  inputType: string;
  options: Array<string | { label: string; value: string | boolean }> | null;
  showWhen: { questionId: string; operator: string; value: string | boolean | number; proposed?: boolean } | null;
  fulfillment: { configurationInstructions?: string } | null;
}

interface RawDecision {
  modules: ModuleId[];
  mode: FulfillmentMode;
  group: FulfillmentGroup | null;
  applyWhen?: 'yes';
  system: string;
  target: string;
  scope: 'district' | 'allSites' | 'siteGroups' | null;
  writeKey?: string;
  whatWeDid: string;
  confidence: Confidence;
}

/** Source inputType label → renderer kind. */
const INPUT_KIND: Record<string, InputKind> = {
  Date: 'date',
  'Yes/No': 'yesNo',
  'Date + academic year': 'gracePeriod',
  'Existing setting options': 'select',
  'Assisted/manual': 'assistedText',
  'Email(s)': 'emails',
  'Choice: Enrollment / Serving': 'select',
  'Choice: AF / ADA': 'select',
  Percentage: 'percentage',
  'Manual task': 'manualTask',
  'Repeatable site multi-select groups': 'siteGroups',
  'Repeatable groups + parent site': 'siteGroupsParent',
  'Multi-select (SBP, NSLP, CACFP examples)': 'multiSelect',
  'Choice: Under 60% / Over 60% / Max rate': 'select',
  Number: 'number',
  'Unlimited or number': 'unlimitedOrNumber',
};

function toOptions(raw: RawQuestion['options']): Option[] {
  if (!raw) return [];
  return raw.map((o) => (typeof o === 'string' ? { label: o, value: o } : { label: o.label, value: o.value }));
}

function toShowWhen(raw: RawQuestion['showWhen']): ShowWhen | null {
  if (!raw) return null;
  return {
    questionId: raw.questionId,
    operator: raw.operator === 'contains' ? 'contains' : 'equals',
    value: raw.value,
    proposed: raw.proposed,
  };
}

/**
 * The source JSON's instructions carry two kinds of leftover text from the first draft that no longer applies:
 * "Review: ..." notes (over-cautious flags the product owner asked to clear; confidence and "what the prototype
 * does" in mappingDecisions.json replace them) and the "flag for implementation review; do not perform a
 * production write" sentence on items that are now automated, manual or stubbed. Real instructions are kept.
 */
export function cleanInstructions(raw: string): string {
  return raw
    .replace(/\s*Review:[^.]*\.(?=\s|$)/g, '')
    .replace(/\s*Retain the answer and flag for implementation review; do not perform a production write\./g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function buildQuestionDefs(): QuestionDef[] {
  const raw = (questionsJson as unknown as { questions: RawQuestion[] }).questions;
  const decisions = (decisionsJson as unknown as { decisions: Record<string, RawDecision> }).decisions;

  return raw.map((q, index) => {
    const d = decisions[q.id];
    if (!d) throw new Error(`mappingDecisions.json has no entry for ${q.id}`);
    const input = INPUT_KIND[q.inputType];
    if (!input) throw new Error(`Unknown inputType "${q.inputType}" for ${q.id}`);
    return {
      id: q.id,
      section: q.section,
      text: q.question,
      input,
      options: toOptions(q.options),
      showWhen: toShowWhen(q.showWhen),
      modules: d.modules,
      mode: d.mode,
      applyWhen: d.applyWhen ?? null,
      group: d.group,
      system: d.system,
      target: d.target,
      scope: d.scope,
      writeKey: d.writeKey ?? null,
      internalInstructions: cleanInstructions(q.fulfillment?.configurationInstructions ?? ''),
      customerHelp: '',
      whatWeDid: d.whatWeDid,
      confidence: d.confidence,
      internalOnly: input === 'manualTask',
      order: index,
    };
  });
}

/** Module catalog is mock reference data; see services/catalog.ts. Definitions are static. */
export const QUESTION_DEFS: QuestionDef[] = buildQuestionDefs();

export const QUESTION_BY_ID: Record<string, QuestionDef> = Object.fromEntries(
  QUESTION_DEFS.map((q) => [q.id, q]),
);

export interface HelpOverride {
  customerHelp?: string;
  internalInstructions?: string;
}

/** Question Settings (UI-06): shared text overrides keyed by stable question ID. Never changes ids, wording, mapping. */
export function applyHelpOverrides(
  defs: QuestionDef[],
  overrides: Record<string, HelpOverride>,
): QuestionDef[] {
  return defs.map((q) => {
    const o = overrides[q.id];
    if (!o) return q;
    return {
      ...q,
      customerHelp: o.customerHelp ?? q.customerHelp,
      internalInstructions: o.internalInstructions ?? q.internalInstructions,
    };
  });
}
