// Saved Query Reports and templates: the browser's door to qr_app (plan 2.3; PO decision for 2a: saved objects are read and
// written through database functions, no schema exposure). The ONLY other Supabase caller besides queryReportsService.ts.
//
// Every call carries the viewer context { persona, userId, regionId, at }; the database functions enforce the permission
// model against it. The prototype has no real authentication (feature-notes), so this is the same trust level as the
// browser-side checks. Production derives the context from the signed-in user.

import { supabase } from '../../../lib/supabase';
import { currentUser, type Viewer } from '../access/access';
import { demoNow } from '../engine/demoClock';
import type { ParameterDef } from '../engine/parameters';
import type { VisualDefinition } from '../engine/visual';
import type { ReportView } from '../workspace/views';

export type ReportMode = 'Visual' | 'SQL';
export type ReportModule = 'System' | 'DataExchange';
export type ScopeLevel = 'Mine' | 'District' | 'Global' | 'Template';
export type HealthStatus = 'Healthy' | 'Needs attention' | 'Broken';

export interface SavedReport {
  id: string;
  version: number;
  name: string;
  description: string | null;
  product: string;
  scopeLevel: ScopeLevel;
  regionIds: number[];
  ownerUserId: number;
  ownerName: string | null;
  module: ReportModule;
  database: string;
  mode: ReportMode;
  visual: VisualDefinition | null;
  sqlText: string | null;
  parameters: ParameterDef[];
  views: ReportView[];
  defaultViewId: string;
  templateOrigin: { templateId: string; version: number } | null;
  dependencies: { tables: string[]; columns: string[] };
  health: { status: HealthStatus; issues: string[]; checkedOn?: string; /** Uses PII columns: a tag, not a problem. */ pii?: boolean };
  createdBy: number;
  createdByName: string | null;
  createdOn: string;
  updatedBy: number | null;
  updatedByName: string | null;
  updatedOn: string | null;
  isFavorite: boolean;
  lastRun: string | null;
  scheduled: boolean;
  schedule: { kind: string; days: string[]; time_local: string; start_date: string | null; end_date: string | null } | null;
  distributedMethods: Array<'Email' | 'Inbox' | 'FTP' | 'SFTP'>;
  /** The server's answer, for tests. The UI decides with access/access.ts. */
  canEdit: boolean;
  canDelete: boolean;
  templateStatus: 'Draft' | 'Published' | null;
  templateVersion: number | null;
  copies: number | null;
}

/** What the workspace sends to save (camelCase, matching the database function). */
export interface SaveReportInput {
  id?: string | null;
  expectedVersion?: number;
  name: string;
  description?: string | null;
  ownerUserId?: number;
  module: ReportModule;
  mode: ReportMode;
  visual?: VisualDefinition | null;
  sqlText?: string | null;
  parameters?: ParameterDef[];
  dependencies?: { tables: string[]; columns: string[] };
  templateOrigin?: { templateId: string; version: number } | null;
  /** Global users: the districts the report belongs to. Empty with allDistricts = every district. */
  regionIds?: number[];
  allDistricts?: boolean;
  scopeLevel?: 'Template';
}

export interface DistrictUser {
  userId: number;
  name: string;
  active: boolean;
}

export type ReportsErrorKind = 'forbidden' | 'notFound' | 'conflict' | 'invalid' | 'other';

export class ReportsError extends Error {
  constructor(message: string, readonly kind: ReportsErrorKind) {
    super(message);
  }
}

const KINDS: Record<string, ReportsErrorKind> = { QR403: 'forbidden', QR404: 'notFound', QR409: 'conflict', QR422: 'invalid' };

export function viewerCtx(viewer: Viewer): { persona: string; userId: number; regionId: number; at: string } {
  return { persona: viewer.persona.id, userId: currentUser(viewer).userId, regionId: viewer.regionId, at: demoNow().toISOString() };
}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    throw new ReportsError(
      error.code === '57014' ? 'The database took too long to answer. Try again.' : error.message,
      KINDS[error.code ?? ''] ?? 'other',
    );
  }
  return data as T;
}

export const listReports = (viewer: Viewer) => call<SavedReport[]>('qr_list_reports', { p_ctx: viewerCtx(viewer) });
export const listTemplates = (viewer: Viewer) => call<SavedReport[]>('qr_list_templates', { p_ctx: viewerCtx(viewer) });
export const getReport = (viewer: Viewer, id: string) => call<SavedReport>('qr_get_report', { p_ctx: viewerCtx(viewer), p_id: id });
export const saveReport = (viewer: Viewer, report: SaveReportInput) => call<SavedReport>('qr_save_report', { p_ctx: viewerCtx(viewer), p_report: report });
export const cloneReport = (viewer: Viewer, id: string) => call<SavedReport>('qr_clone_report', { p_ctx: viewerCtx(viewer), p_id: id });
export const deleteReport = (viewer: Viewer, id: string) => call<{ id: string; deleted: boolean }>('qr_delete_report', { p_ctx: viewerCtx(viewer), p_id: id });
export const toggleFavorite = (viewer: Viewer, id: string) => call<boolean>('qr_toggle_favorite', { p_ctx: viewerCtx(viewer), p_id: id });
export const setTemplateStatus = (viewer: Viewer, id: string, status: 'Draft' | 'Published') =>
  call<SavedReport>('qr_set_template_status', { p_ctx: viewerCtx(viewer), p_id: id, p_status: status });
/** Users of a district (the viewer's by default; Global users can ask for the district they are working in). */
export const listDistrictUsers = (viewer: Viewer, regionId?: number) =>
  call<DistrictUser[]>('qr_list_district_users', { p_ctx: { ...viewerCtx(viewer), ...(regionId ? { regionId } : {}) } });

export interface RunLogInput {
  reportId?: string | null;
  regionIds: number[];
  trigger: 'Manual' | 'Preview' | 'Scheduled' | 'Distribute Now' | 'Email Now' | 'Full download';
  status: 'Success' | 'Failed' | 'Cancelled' | 'Blocked';
  durationMs?: number;
  rowCount?: number | null;
  truncated?: boolean;
  sqlDisplay?: string | null;
  sqlExecuted?: string | null;
  error?: string | null;
  containsPii?: boolean;
}

/** Brief, Query safety layer 5 "Log the run": runs and blocked attempts (previews are not logged). */
export const logRun = (viewer: Viewer, run: RunLogInput) => call<number>('qr_log_run', { p_ctx: viewerCtx(viewer), p_run: run });

// --- Saved views (Prompt 3) -------------------------------------------------------------------------
/** Replaces the report's views (Table, Print, chart and pivot widgets). Needs the right to edit the report; returns the report. */
export const saveViews = (viewer: Viewer, id: string, views: ReportView[], defaultViewId: string) =>
  call<SavedReport>('qr_save_views', { p_ctx: viewerCtx(viewer), p_id: id, p_views: views, p_default: defaultViewId });

export interface ZipLocation {
  zip: string;
  city: string;
  state: string;
  lat: number;
  lon: number;
}

/** Map widget: coordinates for ZIP codes (the seeded ZIPs; a prototype stand-in, plan 9.2). */
export const getZipLocations = (zips: string[]) => call<ZipLocation[]>('qr_get_zip_locations', { p_zips: zips });

export interface RecentRun {
  id: number;
  reportId: string;
  name: string;
  module: ReportModule;
  status: 'Success' | 'Failed' | 'Cancelled' | 'Blocked';
  startedOn: string;
  trigger: string;
  runBy: string;
  rowCount: number | null;
  fileName: string | null;
}

/** Recent runs across the reports the viewer can see (Reports Directory). */
export const listRecentRuns = (viewer: Viewer) => call<RecentRun[]>('qr_list_recent_runs', { p_ctx: viewerCtx(viewer) });

/** Settings → System Settings → Queriosity: CyberSoft roles only (the database checks). */
export const saveQueriositySetting = (viewer: Viewer, regionId: number, key: 'show_queriosity' | 'chart_view' | 'pivot_view', value: boolean) =>
  call<{ region_id: number; show_queriosity: boolean; chart_view: boolean; pivot_view: boolean }>('qr_save_queriosity_setting', {
    p_ctx: viewerCtx(viewer), p_region: regionId, p_key: key, p_value: value,
  });
