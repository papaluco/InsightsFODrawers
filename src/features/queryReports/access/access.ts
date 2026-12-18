// Every Query Reports permission rule in one place (feature-notes "Permission model"; PO answers 4, 5, 9, 12).
// The prototype has no real authentication: personas stand in for roles. Production wires these checks to its
// permission resources (Query Reports: View/Create/Edit/Delete; Templates; Data Dictionary).

import type { QueryContext } from '../engine/types';
import { BACKGROUND_REGION_IDS, DEMO_DISTRICTS, PERSONAS, findPersona, type AdminTab, type Persona, type PersonaId } from './personas';

export interface Viewer {
  persona: Persona;
  /** District personas: their district. CyberSoft personas: the district the prototype bar is showing. */
  regionId: number;
  piiViewer: boolean;
}

export function viewerFor(personaId: PersonaId, regionId: number, piiViewer: boolean): Viewer {
  return { persona: findPersona(personaId), regionId, piiViewer };
}

export const isCyberSoft = (v: Viewer) => v.persona.kind === 'cybersoft';

export function currentUser(v: Viewer): { userId: number; name: string } {
  const u = v.persona.users;
  if ('userId' in u) return u as { userId: number; name: string };
  return (u as Record<number, { userId: number; name: string }>)[v.regionId];
}

/** A saved report, as far as permissions need to know. */
export interface ReportRef {
  ownerUserId: number;
  regionIds: number[];
  scopeLevel: 'Mine' | 'District' | 'Global' | 'Template';
  mode: 'Visual' | 'SQL';
}

const inMyDistrict = (v: Viewer, r: ReportRef) => isCyberSoft(v) || r.regionIds.includes(v.regionId);

// --- Query Reports resource ------------------------------------------------------------------------
export const canViewReports = (v: Viewer) => v.persona.permissions.view;
/** + New, build and save new reports, Clone. */
export const canCreateReports = (v: Viewer) => v.persona.permissions.create;
/** SQL mode needs Edit (decision 48/49, PO answer 4). */
export const canUseSqlMode = (v: Viewer) => v.persona.permissions.edit;

/** Edit pencil: Edit changes anyone's report in the district; Create changes reports the user owns (Visual only). */
export function canEditReport(v: Viewer, r: ReportRef): boolean {
  if (r.scopeLevel === 'Template') return canManageTemplates(v);
  if (!inMyDistrict(v, r)) return false;
  if (v.persona.permissions.edit) return true;
  return v.persona.permissions.create && r.ownerUserId === currentUser(v).userId && r.mode === 'Visual';
}

/** Delete removes anyone's report in the district; Create deletes reports the user owns. */
export function canDeleteReport(v: Viewer, r: ReportRef): boolean {
  if (r.scopeLevel === 'Template') return canManageTemplates(v);
  if (!inMyDistrict(v, r)) return false;
  if (v.persona.permissions.delete) return true;
  return v.persona.permissions.create && r.ownerUserId === currentUser(v).userId;
}

/**
 * Distribute and Distribute Now (PO answer, Prompt 2b step 0): the Edit permission, or ownership of the report with Create.
 * A template is never distributed; clone it first.
 */
export function canDistributeReport(v: Viewer, r: ReportRef): boolean {
  if (r.scopeLevel === 'Template' || !inMyDistrict(v, r)) return false;
  return v.persona.permissions.edit || (v.persona.permissions.create && r.ownerUserId === currentUser(v).userId);
}

// --- Districts and data ---------------------------------------------------------------------------
/** District users are locked to their RegionId; Global users pick one, several or all (decision 33). */
export const canPickDistricts = (v: Viewer) => isCyberSoft(v);

export function allRegionIds(): number[] {
  return [...DEMO_DISTRICTS.map((d) => d.regionId), ...BACKGROUND_REGION_IDS];
}

/** The engine's view of the user (types.QueryContext). `chosen` is the Global user's district selection. */
export function queryContextFor(v: Viewer, now: Date, chosen?: number[]): QueryContext {
  const regionIds = isCyberSoft(v) ? (chosen && chosen.length ? chosen : [v.regionId]) : [v.regionId];
  return {
    audience: isCyberSoft(v) ? 'cybersoft' : 'district',
    piiViewer: v.piiViewer,
    regionIds,
    now,
  };
}

/**
 * PII access of any user id while the prototype is running (see workspace/recipients.ts): the viewer has what the PII viewer
 * toggle says; the other demo personas keep their default; everyone else has none.
 */
export function piiAccessFor(v: Viewer): (userId: number) => boolean {
  const me = currentUser(v).userId;
  const defaults = new Map<number, boolean>();
  for (const p of PERSONAS) {
    const ids = 'userId' in p.users ? [(p.users as { userId: number }).userId] : Object.values(p.users as Record<number, { userId: number }>).map((u) => u.userId);
    for (const id of ids) defaults.set(id, p.piiViewerDefault);
  }
  return (id) => (id === me ? v.piiViewer : defaults.get(id) ?? false);
}

// --- SC Admin and settings --------------------------------------------------------------------------
/** ⚙ and SC Admin: CyberSoft roles only (PO answer 5). */
export const canOpenScAdmin = (v: Viewer) => isCyberSoft(v) && v.persona.adminTabs.length > 0;
export const canOpenAdminTab = (v: Viewer, tab: AdminTab) => v.persona.adminTabs.includes(tab);
export const canManageTemplates = (v: Viewer) => v.persona.id === 'customer-support';

/** Data Dictionary: Platform team edits all modules, module PMs their own, Customer Support reads. */
export function canEditDictionary(v: Viewer, module: 'System' | 'DataExchange'): boolean {
  const a = v.persona.dictionaryAccess;
  return a === 'all' || a === module;
}

/** Settings → System Settings → Queriosity: CyberSoft roles (PO answer 9). */
export const canEditQueriositySettings = (v: Viewer) => isCyberSoft(v);

/** Settings → System Settings → Reports (PDF title and subtitle): district admins (PO answer 5; plan 9.2 default). */
export const canEditPdfTitle = (v: Viewer) => v.persona.districtAdmin;

/** Permission view of a saved report (shape from service/reportsService.ts) for canEditReport / canDeleteReport. */
export function reportRef(r: {
  ownerUserId: number;
  regionIds: number[];
  scopeLevel: ReportRef['scopeLevel'];
  mode: ReportRef['mode'];
}): ReportRef {
  return { ownerUserId: r.ownerUserId, regionIds: r.regionIds, scopeLevel: r.scopeLevel, mode: r.mode };
}

/** Actions menu on the list (screen 1): View sees Run, View Configuration, Recently Run Reports and Email Now (brief). */
export type ReportAction = 'run' | 'viewConfiguration' | 'viewHistory' | 'recentRuns' | 'emailNow' | 'distributeNow' | 'clone' | 'delete';

export function reportActions(v: Viewer, r: ReportRef, hasDistribution: boolean): ReportAction[] {
  const out: ReportAction[] = [];
  if (!canViewReports(v)) return out;
  out.push('run', 'viewConfiguration');
  // PO answer (Prompt 2b step 0): View History needs only the ability to view the report; Distribute Now needs Edit, or
  // ownership with Create.
  out.push('viewHistory', 'recentRuns', 'emailNow');
  if (hasDistribution && canDistributeReport(v, r)) out.push('distributeNow');
  if (canCreateReports(v)) out.push('clone');
  if (canDeleteReport(v, r)) out.push('delete');
  return out;
}
