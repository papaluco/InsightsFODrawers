// Plain-English labels for question definitions, so screens read like sentences, not system values.
import type { InputKind, QuestionDef, ShowWhen } from './types';

const INPUT_LABEL: Record<InputKind, string> = {
  date: 'A date',
  yesNo: 'Yes or No',
  gracePeriod: 'An academic year and an end date',
  select: 'Choose one option',
  multiSelect: 'Choose one or more options',
  emails: 'One or more email addresses',
  percentage: 'A percentage',
  number: 'A dollar amount',
  unlimitedOrNumber: 'Unlimited, or a dollar amount',
  siteGroups: 'Groups of sites',
  siteGroupsParent: 'Groups of sites, each with a parent site',
  manualTask: 'A manual task (no answer needed)',
  assistedText: 'Free text (optional)',
};

export const inputKindLabel = (kind: InputKind): string => INPUT_LABEL[kind];

const valueText = (v: ShowWhen['value']): string => (v === true ? 'Yes' : v === false ? 'No' : String(v));

/** "Always shown" or "Only when EL-06 is Yes". */
export function conditionText(w: ShowWhen | null): string {
  if (!w) return 'Always shown';
  const verb = w.operator === 'contains' ? 'includes' : 'is';
  return `Only when ${w.questionId} ${verb} ${valueText(w.value)}${w.proposed ? ' (proposed)' : ''}`;
}

/** Where the answer goes, in words. */
export function destinationText(def: Pick<QuestionDef, 'mode' | 'system' | 'target'>): string {
  if (def.mode === 'informational') return 'Nowhere. It is kept for information only.';
  if (def.mode === 'control') return 'Nowhere. It only decides which other questions are shown.';
  const where = [def.system, def.target].filter(Boolean).join(' · ');
  return where || 'Not specified';
}
