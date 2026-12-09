// SIMULATED roles and permissions. There is no real authentication in this prototype.
//
// PRODUCTION NOTE: every rule below is a security rule from the Jira stories (the "Security" section of
// each story, plus BRD §2). When this is ported, replace `Persona` with the real signed-in user and keep
// these call sites: the UI asks `canX(persona, record)`; the APIs must enforce the same rules server-side.
//
// Roles: customer_support and technical_support are internal; technical_support can do everything
// customer_support can (product owner decision). Implementation and Data Exchange staff are simply
// customer_support. District roles are trimmed to their own district.

import { checklistCounts } from './checklist';
import type { OnboardingRecord } from './types';

export type Role =
  | 'customer_support'
  | 'technical_support'
  | 'district_director'
  | 'district_admin'
  | 'district_user';

/** The single Onboarding Resource Catalog resource (NXT-78504 §6). */
export type Permission = 'View' | 'Add' | 'Edit' | 'Delete';

export interface Persona {
  id: string;
  label: string;
  userName: string;
  role: Role;
  /** District users only see their own district. */
  districtId: string | null;
  permissions: Permission[];
}

export interface Check {
  allowed: boolean;
  /** Shown as a tooltip when the action is disabled. */
  reason?: string;
}

const ok: Check = { allowed: true };
const no = (reason: string): Check => ({ allowed: false, reason });

export const DEMO_DISTRICT_ID = 'dist-001';

export const PERSONAS: Persona[] = [
  { id: 'cs', label: 'Customer Support', userName: 'Jordan Rivera', role: 'customer_support', districtId: null, permissions: ['View', 'Add', 'Edit', 'Delete'] },
  { id: 'ts', label: 'Tech Support', userName: 'Sam Okafor', role: 'technical_support', districtId: null, permissions: ['View', 'Add', 'Edit', 'Delete'] },
  { id: 'cs-view', label: 'Customer Support (view only)', userName: 'Priya Nair', role: 'customer_support', districtId: null, permissions: ['View'] },
  { id: 'director', label: 'District Director (Lakeside ISD)', userName: 'Dana Whitfield', role: 'district_director', districtId: DEMO_DISTRICT_ID, permissions: ['View', 'Edit'] },
  { id: 'admin', label: 'SchoolCafé Administrator (Lakeside ISD)', userName: 'Marcus Lee', role: 'district_admin', districtId: DEMO_DISTRICT_ID, permissions: ['View', 'Edit'] },
  { id: 'district-view', label: 'District user, view only (Lakeside ISD)', userName: 'Alex Moreno', role: 'district_user', districtId: DEMO_DISTRICT_ID, permissions: ['View'] },
];

export const DEFAULT_PERSONA_ID = 'cs';

export function getPersona(id: string): Persona {
  return PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
}

export function isInternal(p: Persona): boolean {
  return p.role === 'customer_support' || p.role === 'technical_support';
}

const has = (p: Persona, perm: Permission) => p.permissions.includes(perm);

/** Record still accepts workflow changes (Closed, Cancelled and Completed do not). */
export function isWorkflowOpen(r: OnboardingRecord): boolean {
  return r.status === 'Draft' || r.status === 'Active';
}

function needInternal(p: Persona, perm: Permission, what: string): Check {
  if (!isInternal(p)) return no(`${what} is limited to Customer Support.`);
  if (!has(p, perm)) return no(`Requires Onboarding ${perm} permission.`);
  return ok;
}

// ---- Internal screens (NXT-78504 §6, NXT-78506 §9, NXT-78510 §8, NXT-78512 §7) -----------------
export const canViewList = (p: Persona): Check => needInternal(p, 'View', 'The Onboarding list');
export const canAddNew = (p: Persona): Check => needInternal(p, 'Add', 'Add New');
export const canViewAudit = (p: Persona): Check => needInternal(p, 'View', 'Audit History');
export const canViewReports = (p: Persona): Check => needInternal(p, 'View', 'Reports');
export const canManageQuestionSettings = (p: Persona): Check => needInternal(p, 'Edit', 'Question Settings');

export function canEditRecord(p: Persona, r: OnboardingRecord): Check {
  const base = needInternal(p, 'Edit', 'Edit');
  if (!base.allowed) return base;
  return r.status === 'Draft' || r.status === 'Active' ? ok : no(`${r.status} records cannot be edited.`);
}

export function canCancelRecord(p: Persona, r: OnboardingRecord): Check {
  const base = needInternal(p, 'Delete', 'Cancel');
  if (!base.allowed) return base;
  return r.status === 'Draft' || r.status === 'Active' ? ok : no(`${r.status} records cannot be cancelled.`);
}

// ---- Checklist (NXT-78521..78523) -------------------------------------------------------------
function isOwnDistrict(p: Persona, r: OnboardingRecord): boolean {
  return p.districtId !== null && p.districtId === r.districtId;
}

/** District users see only their own district's checklist (NXT-78521 Security). */
export function canViewChecklist(p: Persona, r: OnboardingRecord): Check {
  if (isInternal(p)) return has(p, 'View') ? ok : no('Requires Onboarding View permission.');
  if (!isOwnDistrict(p, r)) return no('You can only see your own district.');
  return has(p, 'View') ? ok : no('Requires Onboarding View permission.');
}

/**
 * Who can answer: the district (its own checklist) and Customer Support, who often enters answers for the district
 * during a phone call. Whether a particular answer is still editable depends on that answer's own status
 * (submitted and approved answers are locked); see isItemEditable in checklist.ts.
 */
export function canEditChecklistAnswers(p: Persona, r: OnboardingRecord): Check {
  if (!isInternal(p) && !isOwnDistrict(p, r)) return no('You can only see your own district.');
  if (!has(p, 'Edit')) return no('View-only users cannot change responses.');
  if (!isWorkflowOpen(r)) return no(`The onboarding record is ${r.status}.`);
  return ok;
}

function internalEditOnOpenRecord(p: Persona, r: OnboardingRecord, what: string): Check {
  const base = needInternal(p, 'Edit', what);
  if (!base.allowed) return base;
  return isWorkflowOpen(r) ? ok : no(`The onboarding record is ${r.status}.`);
}

/** Review is per answer: whether an answer can be approved or returned depends on its own status (Pending Review). */
export function canReturnOrApprove(p: Persona, r: OnboardingRecord): Check {
  return internalEditOnOpenRecord(p, r, 'Review actions');
}

/** Asking for help: whoever can answer the checklist (the district, or Customer Support on its behalf). */
export const canRequestHelp = (p: Persona, r: OnboardingRecord): Check => canEditChecklistAnswers(p, r);
/** Resolving a help request: Customer Support with Edit, on an open record. */
export function canResolveHelp(p: Persona, r: OnboardingRecord): Check {
  return internalEditOnOpenRecord(p, r, 'Resolving help requests');
}

// ---- Fulfillment (NXT-78524..78528) -------------------------------------------------------------
export function canApplyConfiguration(p: Persona, r: OnboardingRecord): Check {
  const base = internalEditOnOpenRecord(p, r, 'Apply Configuration');
  if (!base.allowed) return base;
  return checklistCounts(r).approved > 0 ? ok : no('Approve at least one answer first.');
}
export const canMarkManualComplete = canApplyConfiguration;
export const canCompleteConfiguration = canApplyConfiguration;

// ---- Data Exchange (NXT-78530..78532) -----------------------------------------------------------
export const canViewDataExchange = (p: Persona): Check => needInternal(p, 'View', 'Data Exchange onboarding');
export function canEditDataExchange(p: Persona, r: OnboardingRecord): Check {
  return internalEditOnOpenRecord(p, r, 'Data Exchange actions');
}

// ---- Overall (NXT-78534) -----------------------------------------------------------------------
export function canCompleteOnboarding(p: Persona, r: OnboardingRecord): Check {
  return internalEditOnOpenRecord(p, r, 'Complete');
}
export function canCloseOnboarding(p: Persona, r: OnboardingRecord): Check {
  const base = needInternal(p, 'Edit', 'Close');
  if (!base.allowed) return base;
  return r.status === 'Completed' ? ok : no('Only Completed records can be closed.');
}
