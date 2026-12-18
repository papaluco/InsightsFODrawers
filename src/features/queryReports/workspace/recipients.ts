// Recipients of a delivery (Distribute drawer, Email Now) and the per-recipient PII check (brief: "Each recipient's PII access
// is checked at send time"; decision 61). Pure TypeScript.
//
// PII rule for a recipient WITHOUT PII access (the rule for who has it is `PiiAccess`, below):
//   * a Visual report has its PII columns skipped (the file goes out without them), when the rest of the report doesn't depend
//     on PII (no PII in a filter, summary or sort);
//   * otherwise the send to that recipient is blocked ("PII required"); an SQL report is always blocked, because the
//     columns can't be separated from the SQL safely.
// Either way the outcome is written to the run log. External email addresses and FTP destinations are not people with a
// role, so they count as recipients without PII access.

import { removeField } from './model';
import type { VisualDefinition } from '../engine/visual';

export interface DirectoryUser {
  userId: number;
  name: string;
  active: boolean;
  roleIds: number[];
}
export interface DirectoryRole {
  roleId: number;
  name: string;
}
export interface Directory {
  users: DirectoryUser[];
  roles: DirectoryRole[];
}

export interface RecipientSpec {
  userIds: number[];
  roleIds: number[];
  externalEmails: string[];
}

export interface Recipient {
  key: string;
  kind: 'user' | 'external' | 'ftp';
  userId?: number;
  name: string;
  email: string | null;
  /** May this recipient see PII? (the PII viewer role, checked at send time) */
  pii: boolean;
  active: boolean;
}

/**
 * Who may see PII (Prompt 3 step 0, PO answer: the prototype bar's PII viewer toggle is the PII rule). The prototype has no
 * per-person role check, so the rule is: the person using the prototype has what the toggle says; the other demo personas
 * keep their persona's default (District IT and the CyberSoft support roles yes, View-only, Editor and the PM no); every
 * other user, external address and FTP destination has none. Production replaces this with the real PII viewer role check.
 */
export type PiiAccess = (userId: number) => boolean;

/** A fictional address for a fake user (example.org only). */
export function userEmail(name: string): string {
  return `${name.toLowerCase().replace(/[^a-z\s]/g, '').trim().replace(/\s+/g, '.')}@example.org`;
}

/** "a@x.org, b@y.org" → valid and invalid parts. */
export function parseEmails(text: string): { valid: string[]; invalid: string[] } {
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const part of text.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(part)) {
      if (!valid.some((v) => v.toLowerCase() === part.toLowerCase())) valid.push(part);
    } else invalid.push(part);
  }
  return { valid, invalid };
}

/** Users picked by name plus everyone holding the picked roles, then external addresses. Each person once. */
export function expandRecipients(spec: RecipientSpec | null | undefined, dir: Directory, hasPii: PiiAccess = () => false): Recipient[] {
  if (!spec) return [];
  const byId = new Map(dir.users.map((u) => [u.userId, u]));
  const ids = new Set(spec.userIds);
  for (const u of dir.users) if (u.roleIds.some((r) => spec.roleIds.includes(r))) ids.add(u.userId);
  const out: Recipient[] = [];
  for (const id of ids) {
    const u = byId.get(id);
    if (!u) continue;
    out.push({ key: `u${u.userId}`, kind: 'user', userId: u.userId, name: u.name, email: userEmail(u.name), pii: hasPii(u.userId), active: u.active });
  }
  for (const e of spec.externalEmails) out.push({ key: `e:${e.toLowerCase()}`, kind: 'external', name: e, email: e, pii: false, active: true });
  return out;
}

export type PiiDecision =
  | { kind: 'full' }
  | { kind: 'strip'; columns: string[] }
  | { kind: 'block'; reason: string };

/**
 * What a recipient gets. `piiColumns` are the output columns traced to PII; `plainCompiles` says the report compiles for a
 * non-PII viewer as it is; `strippedCompiles` says it compiles for one once the PII columns are removed (Visual only).
 */
export function decidePii(o: { recipientPii: boolean; piiColumns: string[]; plainCompiles: boolean; strippedCompiles: boolean }): PiiDecision {
  if (o.recipientPii) return { kind: 'full' };
  if (o.piiColumns.length === 0 && o.plainCompiles) return { kind: 'full' };
  if (o.piiColumns.length > 0 && o.strippedCompiles) return { kind: 'strip', columns: o.piiColumns };
  return { kind: 'block', reason: 'The report needs PII access to run, and this recipient does not have it.' };
}

/** The Visual definition without the fields whose output labels are PII (labels come from compileVisual's fieldLabels). */
export function stripPiiFields(def: VisualDefinition, fieldLabels: Record<string, string>, piiLabels: ReadonlySet<string>): VisualDefinition {
  let out = def;
  for (const [id, label] of Object.entries(fieldLabels)) if (piiLabels.has(label)) out = removeField(out, id);
  return out;
}
