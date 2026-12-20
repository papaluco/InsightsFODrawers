// SC Admin (Prompt 4): Data Dictionary, report health, run log, templates, smart parameters and the PDF template. Part of the only code
// that talks to Supabase. Every function is checked in the database (qr_app.require_admin); the UI hides what a role can't use, but
// isn't the gate.

import { supabase } from '../../../lib/supabase';
import type { Viewer } from '../access/access';
import type { ImpactReport } from '../engine/impact';
import type { ValidationInput, HealthResult } from '../engine/health';
import { ReportsError, viewerCtx } from './reportsService';

const KINDS: Record<string, ReportsError['kind']> = { QR403: 'forbidden', QR404: 'notFound', QR409: 'conflict', QR422: 'invalid' };

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new ReportsError(error.code === '57014' ? 'The database took too long to answer. Try again.' : error.message, KINDS[error.code ?? ''] ?? 'other');
  return data as T;
}
const ctx = (v: Viewer) => ({ ...viewerCtx(v), piiViewer: v.piiViewer });

// --- Data Dictionary (A1-A3) ----------------------------------------------------------------------------
export interface ReviewItem {
  id: number;
  kind: 'New table' | 'New column' | 'Changed column' | 'Dropped column' | 'Dropped table';
  table: string;
  column: string | null;
  detail: string;
  foundOn: string;
  affected: ImpactReport[];
}
export interface DictionaryOverview {
  access: 'read' | 'all' | 'DataExchange' | 'none';
  lastScan: string | null;
  tables: Array<{ table: string; status: string; reviewedBy: string | null; reviewedOn: string | null }>;
  items: ReviewItem[];
}
export interface ImpactTarget { table: string; column: string | null }

export const getDictionaryOverview = (v: Viewer) => call<DictionaryOverview>('qr_admin_dictionary_overview', { p_ctx: ctx(v) });
export const getImpact = (v: Viewer, targets: ImpactTarget[]) => call<ImpactReport[]>('qr_admin_impact', { p_ctx: ctx(v), p_targets: targets });

export interface AuditChange { field: string; before?: unknown; after?: unknown; /** Only on the reserved "_notice" element: what the owners are told (friendly), and how bad it is. */ effect?: string }
export interface SaveRulesInput {
  table: string;
  tableChanges: Record<string, unknown>;
  columns: Array<{ column: string; changes: Record<string, unknown> }>;
  audit: AuditChange[];
}
export const saveRules = (v: Viewer, i: SaveRulesInput) =>
  call<{ affected: ImpactReport[] }>('qr_admin_save_rules', { p_ctx: ctx(v), p_table: i.table, p_table_changes: i.tableChanges, p_columns: i.columns, p_audit: i.audit, p_notify: true });
export const setTableStatus = (v: Viewer, tables: string[], status: 'approved' | 'blocked') =>
  call<{ affected: ImpactReport[] }>('qr_admin_set_table_status', { p_ctx: ctx(v), p_tables: tables, p_status: status });
export const resolveReviewItem = (v: Viewer, id: number, action: 'approve' | 'dismiss') => call<{ ok: boolean }>('qr_admin_resolve_review_item', { p_ctx: ctx(v), p_id: id, p_action: action });
export const setRelationship = (v: Viewer, action: 'accept' | 'reject' | 'add' | 'remove', child: string, childColumn: string, parent: string, parentColumn: string) =>
  call<{ ok: boolean }>('qr_admin_set_relationship', { p_ctx: ctx(v), p_action: action, p_child: child, p_child_column: childColumn, p_parent: parent, p_parent_column: parentColumn });
export interface HistoryEntry { id: number; action: string; at: string; actor: string; changes: AuditChange[] | null }
export const getAdminHistory = (v: Viewer, entity: string, id: string) => call<HistoryEntry[]>('qr_admin_history', { p_ctx: ctx(v), p_entity: entity, p_id: id });
export const scanSchema = (v: Viewer) => call<{ newColumns: number; droppedColumns: number }>('qr_admin_scan', { p_ctx: ctx(v) });

// --- Health (A4) ------------------------------------------------------------------------------------------
export interface HealthItem {
  id: string;
  name: string;
  kind: 'Report' | 'Template';
  ownerUserId: number;
  ownerName: string | null;
  issues: string[];
  checkedOn: string | null;
  regionIds: number[];
  module: string;
  turnedOff: boolean;
  /** Uses PII columns (a tag). */
  pii?: boolean;
}
export interface OrphanItem { id: string; name: string; ownerUserId: number; ownerName: string | null; module: string; regionIds: number[]; turnedOff: boolean; reason: 'Never run' | 'Owner disabled' | 'District decommissioned' }
export interface FailedRun { runId: number; reportId: string; reportName: string; ownerUserId: number; ownerName: string | null; startedOn: string; error: string | null; status: string }
export interface HealthOverview {
  lastScan: string | null;
  counts: { pendingReview: number; schemaChanges: number; broken: number; needsAttention: number; failedRuns: number; orphaned: number; healthy: number };
  pendingReview: Array<{ table: string; status: string; kind: 'Table' }>;
  schemaChanges: ReviewItem[];
  broken: HealthItem[];
  needsAttention: HealthItem[];
  failedRuns: FailedRun[];
  orphans: OrphanItem[];
  notify: number[];
  canNotify: boolean;
}
export interface AdminUser { userId: number; name: string; regionId: number; active: boolean; district: string | null }

export const getHealth = (v: Viewer) => call<HealthOverview>('qr_admin_health', { p_ctx: ctx(v) });
export const listAdminUsers = (v: Viewer) => call<AdminUser[]>('qr_admin_users', { p_ctx: ctx(v) });
export const setNotifyList = (v: Viewer, area: string, userIds: number[]) => call<{ userIds: number[] }>('qr_admin_set_notify_list', { p_ctx: ctx(v), p_area: area, p_user_ids: userIds });
export const notifyOwner = (v: Viewer, reportId: string, message: string) => call<{ notified: string }>('qr_admin_notify_owner', { p_ctx: ctx(v), p_report_id: reportId, p_message: message });
export const reassignOwner = (v: Viewer, reportId: string, ownerUserId: number) => call<{ ownerName: string }>('qr_admin_reassign_owner', { p_ctx: ctx(v), p_id: reportId, p_owner: ownerUserId });
export const setReportOff = (v: Viewer, reportId: string, off: boolean) => call<{ turnedOff: boolean }>('qr_admin_set_off', { p_ctx: ctx(v), p_id: reportId, p_off: off });

/** Nightly validation, step 1: every saved report and template with its definition (a system job in production). */
export const listForValidation = (v: Viewer) => call<Array<ValidationInput & { dependencies: { tables: string[]; columns: string[] }; health: { status: string } }>>('qr_admin_reports_for_validation', { p_ctx: ctx(v) });
/** Step 2: store the results (health and the dependency index); a newly Broken report tells its owner. */
export const saveHealth = (v: Viewer, results: HealthResult[]) =>
  call<{ changed: Array<{ id: string; name: string; before: string; after: string }>; checkedOn: string }>('qr_save_health', { p_ctx: ctx(v), p_results: results });

// --- Run log ---------------------------------------------------------------------------------------------
export interface RunLogFilters { status?: string; trigger?: string; regionId?: number; userId?: number; report?: string; from?: string; to?: string; limit?: number }
export interface RunLogRow {
  id: number; startedOn: string; reportId: string | null; reportName: string | null; userId: number | null; userName: string; regionIds: number[];
  trigger: string; status: string; rowCount: number | null; durationMs: number | null; truncated: boolean; containsPii: boolean; reason: string | null;
}
export const getRunLog = (v: Viewer, f: RunLogFilters) => call<{ rows: RunLogRow[]; total: number }>('qr_admin_run_log', { p_ctx: ctx(v), p_filters: f });

// --- Templates (A5), smart parameters (A6), PDF template (A7) --------------------------------------------------
export interface AdminTemplate { id: string; name: string; module: string; status: 'Draft' | 'Published'; version: number | null; copies: number; updatedBy: string | null; updatedOn: string; health: string; versions: number }
export interface TemplateVersion { version: number; publishedBy: string | null; publishedOn: string; copies: number }
export const listAdminTemplates = (v: Viewer) => call<AdminTemplate[]>('qr_admin_templates', { p_ctx: ctx(v) });
export const listTemplateVersions = (v: Viewer, id: string) => call<TemplateVersion[]>('qr_admin_template_versions', { p_ctx: ctx(v), p_id: id });

export interface SmartParameterRow { id: string; name: string; meaning: string | null; resolves_to: string | null; depends_on: string | null; active: boolean }
export const listSmartParameters = (v: Viewer) => call<SmartParameterRow[]>('qr_admin_smart_parameters', { p_ctx: ctx(v) });
export const saveSmartParameter = (v: Viewer, r: { id: string; name: string; meaning: string | null; dependsOn: string | null; active: boolean }) =>
  call<SmartParameterRow>('qr_admin_save_smart_parameter', { p_ctx: ctx(v), p_id: r.id, p_name: r.name, p_meaning: r.meaning, p_depends_on: r.dependsOn, p_active: r.active });

export interface PdfOverview { html: string; placeholders: string[]; updatedOn: string | null; districts: Array<{ regionId: number; name: string; title: string | null; subtitle: string | null }> }
export const getPdfOverview = (v: Viewer) => call<PdfOverview>('qr_admin_pdf_overview', { p_ctx: ctx(v) });
export const savePdfTemplate = (v: Viewer, html: string) => call<{ updatedOn: string }>('qr_admin_save_pdf_template', { p_ctx: ctx(v), p_html: html });

// --- Global dashboards (D1-D4) ---------------------------------------------------------------------------
import type { DashboardFilter, DashboardLayout } from '../workspace/dashboard';
import type { ParameterDef } from '../engine/parameters';
import type { VisualDefinition } from '../engine/visual';

export interface DashboardSummary {
  id: string;
  version: number;
  name: string;
  description: string | null;
  ownerName: string | null;
  module: string | null;
  filters: DashboardFilter[];
  layout: DashboardLayout;
  createdOn: string;
  updatedOn: string;
  updatedByName: string | null;
  lastRefreshedOn: string | null;
  widgetCount: number;
}
export interface DashboardWidgetRow {
  id: string;
  version: number;
  type: 'card' | 'bar' | 'line' | 'table' | 'map' | 'pivot';
  name: string;
  queryReportId: string;
  mapping: import('../engine/widget').WidgetMapping;
  filters: import('../engine/widget').WidgetFilter[];
  sort: Array<{ by: 'x' | 'y'; dir: 'asc' | 'desc' }>;
  top: number | null;
  drill: import('../engine/widget').DrillSpec;
  format: import('../engine/widget').WidgetFormat;
}
export interface DashboardReportRow {
  id: string;
  name: string;
  module: 'System' | 'DataExchange';
  mode: 'Visual' | 'SQL';
  scopeLevel: string;
  regionIds: number[];
  visual: VisualDefinition | null;
  sqlText: string | null;
  parameters: ParameterDef[];
  ownerName: string | null;
  health: string;
}
export interface DashboardDetail { dashboard: DashboardSummary; widgets: DashboardWidgetRow[]; reports: DashboardReportRow[] }
export interface PickerView extends DashboardWidgetRow { reportName: string; module: 'System' | 'DataExchange'; scopeLevel: string; report: DashboardReportRow }

export const listDashboards = (v: Viewer) => call<DashboardSummary[]>('qr_admin_dashboards', { p_ctx: ctx(v) });
export const getDashboard = (v: Viewer, id: string) => call<DashboardDetail>('qr_admin_get_dashboard', { p_ctx: ctx(v), p_id: id });
export const listWidgetViews = (v: Viewer) => call<PickerView[]>('qr_admin_widget_views', { p_ctx: ctx(v) });
export interface SaveDashboardInput { id?: string; expectedVersion?: number; name: string; description: string; module: string | null; filters: DashboardFilter[]; layout: DashboardLayout }
export const saveDashboard = (v: Viewer, d: SaveDashboardInput) => call<DashboardSummary>('qr_admin_save_dashboard', { p_ctx: ctx(v), p_dashboard: d });
export const cloneDashboard = (v: Viewer, id: string) => call<DashboardSummary>('qr_admin_clone_dashboard', { p_ctx: ctx(v), p_id: id });
export const deleteDashboard = (v: Viewer, id: string) => call<{ id: string; deleted: boolean }>('qr_admin_delete_dashboard', { p_ctx: ctx(v), p_id: id });
/** Empties the bin: removes a dashboard that was already deleted (never a seeded one), with its history. */
export const purgeDashboard = (v: Viewer, id: string) => call<{ id: string; purged: boolean }>('qr_admin_purge_dashboard', { p_ctx: ctx(v), p_id: id });
/** Empties the bin for a throwaway test report (already deleted, id 100 or later, named "Smoke ..."), with its history. */
export const purgeTestReport = (v: Viewer, id: string) => call<{ id: string; purged: boolean }>('qr_admin_purge_report', { p_ctx: ctx(v), p_id: id });
export const markDashboardRefreshed = (v: Viewer, id: string) => call<{ lastRefreshedOn: string }>('qr_admin_dashboard_refreshed', { p_ctx: ctx(v), p_id: id });
