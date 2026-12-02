// Contact the customer (UI only in the prototype; real sending is built in production).
// Drafts a short message from what is still outstanding so the implementer does not start from a blank box.
import { checklistCounts } from './checklist';
import type { OnboardingRecord } from './types';

export type ContactChannel = 'Email' | 'Phone';

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function contactSubject(r: OnboardingRecord): string {
  return `${r.districtName}: your SchoolCafé onboarding checklist`;
}

/** A starting point for the email, or for the notes of a call, based on the answers still outstanding. */
export function contactDraft(r: OnboardingRecord, channel: ContactChannel): string {
  const c = checklistCounts(r);
  const waiting = c.notAnswered + c.draft + c.returned;
  const outstanding = `${waiting} ${plural(waiting, 'answer', 'answers')}`;
  const returned = c.returned > 0 ? `, including ${c.returned} we sent back for a quick correction` : '';
  if (channel === 'Phone') {
    return `Called ${r.districtName}. Outstanding: ${outstanding}${returned}. Customer due date ${r.dueDate}.\n\nNotes: `;
  }
  return [
    `Hello ${r.districtName} team,`,
    '',
    `Your SchoolCafé onboarding checklist still has ${outstanding} to complete${returned}. Please finish by ${r.dueDate}.`,
    '',
    'If it is easier, reply with a good time to call and we can fill it in together.',
    '',
    'Thank you,',
    r.leadImplementerName,
  ].join('\n');
}
