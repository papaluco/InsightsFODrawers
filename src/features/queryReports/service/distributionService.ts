// Distribution, runs, files, history, inbox, PDF settings and full-download jobs (Prompt 2b). Like reportsService.ts, this is
// part of the ONLY code that talks to Supabase: production swaps it for the real API.
//
// PROTOTYPE STAND-INS: files are saved gzip + base64 in the database (production: Azure Blob Storage, decision 77); delivery
// writes the run log and the inbox but sends nothing; the FTP password is never sent to the database.

import { supabase } from '../../../lib/supabase';
import type { Viewer } from '../access/access';
import type { ExportFormat } from '../engine/files';
import type { Directory, RecipientSpec } from '../workspace/recipients';
import { ReportsError, viewerCtx } from './reportsService';

// --- Types ------------------------------------------------------------------------------------------
export interface FtpConfig {
  host: string;
  port: number;
  folder: string;
  type: 'FTP' | 'SFTP';
  username: string;
}

export interface DistributionConfig {
  enabled: boolean;
  includeHeaders: boolean;
  customFileName: string | null;
  format: ExportFormat;
  /** Minimum rows: a run with fewer rows isn't sent. */
  threshold: number | null;
  email: RecipientSpec | null;
  inbox: { userIds: number[]; roleIds: number[] } | null;
  ftp: FtpConfig | null;
}

export interface ScheduleConfig {
  enabled: boolean;
  kind: 'Once' | 'Recurring';
  startDate: string;
  endDate: string | null;
  days: string[];
  timeLocal: string;
  nextRun?: string | null;
  updatedOn?: string | null;
}

export const EMPTY_DISTRIBUTION: DistributionConfig = {
  enabled: false, includeHeaders: true, customFileName: null, format: 'CSV', threshold: null, email: null, inbox: null, ftp: null,
};

export interface DistributionState {
  distribution: DistributionConfig | null;
  schedule: ScheduleConfig | null;
  canDistribute: boolean;
}

export interface DueSchedule extends DistributionState {
  reportId: string;
  name: string;
  regionIds: number[];
}

export interface RunRow {
  id: number;
  status: 'Success' | 'Failed' | 'Cancelled' | 'Blocked';
  startedOn: string;
  trigger: 'Manual' | 'Scheduled' | 'Distribute Now' | 'Email Now' | 'Full download';
  userId: number | null;
  runBy: string;
  rowCount: number | null;
  truncated: boolean;
  containsPii: boolean;
  error: string | null;
  detail: DeliveryDetail | null;
  fileName: string | null;
  fileSize: number | null;
  /** The run kept a PII-free copy of its file (for people without PII access). */
  hasPlainFile: boolean;
}

/** What a delivery did, recorded in the run log's detail column. */
export interface DeliveryDetail {
  format?: ExportFormat;
  subject?: string;
  message?: string;
  skippedReason?: string;
  recipients?: Array<{
    name: string;
    channel: 'Email' | 'Inbox' | 'FTP' | 'SFTP';
    email?: string | null;
    outcome: 'Sent' | 'Sent without PII columns' | 'Blocked: PII required' | 'Skipped: inactive user';
    skippedColumns?: string[];
    note?: string;
  }>;
}

export interface AuditEntry {
  id: number;
  action: string;
  at: string;
  actorUserId: number | null;
  actor: string;
  changes: Array<{ field: string; before?: unknown; after?: unknown; detail?: Record<string, unknown> }> | null;
}

export interface InboxMessage {
  id: number;
  subject: string;
  body: string | null;
  link: string | null;
  createdOn: string;
  read: boolean;
}

export interface PdfSettings {
  regionId: number;
  title: string;
  subtitle: string;
  updatedBy: string | null;
  updatedOn: string | null;
  templateId: string;
  templateHtml: string;
}

export interface StoredFile {
  fileName: string;
  mime: string;
  encoding: 'gzip';
  contentB64: string;
  sizeBytes: number;
  /** A PII-free copy of the same file, for recipients without PII access (decision 61). */
  plain?: StoredFile | null;
}

// --- Plumbing -------------------------------------------------------------------------------------------
const KINDS: Record<string, ReportsError['kind']> = { QR403: 'forbidden', QR404: 'notFound', QR409: 'conflict', QR422: 'invalid' };

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    throw new ReportsError(error.code === '57014' ? 'The database took too long to answer. Try again.' : error.message, KINDS[error.code ?? ''] ?? 'other');
  }
  return data as T;
}

const ctx = (viewer: Viewer) => ({ ...viewerCtx(viewer), piiViewer: viewer.piiViewer });

// --- Distribution and schedule (screen 7) -------------------------------------------------------------
interface DbDistribution {
  enabled: boolean;
  include_headers: boolean;
  custom_file_name: string | null;
  format: ExportFormat;
  threshold: number | null;
  email: RecipientSpec | null;
  inbox: { userIds: number[]; roleIds: number[] } | null;
  ftp: FtpConfig | null;
}
interface DbSchedule {
  enabled: boolean;
  kind: 'Once' | 'Recurring';
  start_date: string | null;
  end_date: string | null;
  days: string[];
  time_local: string | null;
  next_run: string | null;
  updated_on: string | null;
}
interface DbState {
  distribution: DbDistribution | null;
  schedule: DbSchedule | null;
  canDistribute?: boolean;
}

const fromDb = (s: DbState): DistributionState => ({
  distribution: s.distribution && {
    enabled: s.distribution.enabled,
    includeHeaders: s.distribution.include_headers,
    customFileName: s.distribution.custom_file_name,
    format: s.distribution.format,
    threshold: s.distribution.threshold,
    email: s.distribution.email,
    inbox: s.distribution.inbox,
    ftp: s.distribution.ftp,
  },
  schedule: s.schedule && {
    enabled: s.schedule.enabled,
    kind: s.schedule.kind,
    startDate: s.schedule.start_date ?? '',
    endDate: s.schedule.end_date,
    days: s.schedule.days,
    timeLocal: (s.schedule.time_local ?? '').slice(0, 5),
    nextRun: s.schedule.next_run,
    updatedOn: s.schedule.updated_on,
  },
  canDistribute: s.canDistribute ?? false,
});

export async function getDistribution(viewer: Viewer, reportId: string): Promise<DistributionState> {
  return fromDb(await call<DbState>('qr_get_distribution', { p_ctx: ctx(viewer), p_id: reportId }));
}

/** The FTP password is checked in the drawer and never sent. */
export async function saveDistribution(viewer: Viewer, reportId: string, distribution: DistributionConfig, schedule: ScheduleConfig): Promise<DistributionState> {
  return fromDb(await call<DbState>('qr_save_distribution', { p_ctx: ctx(viewer), p_id: reportId, p_distribution: distribution, p_schedule: schedule }));
}

export async function listDueSchedules(viewer: Viewer): Promise<DueSchedule[]> {
  const rows = await call<Array<DbState & { reportId: string; name: string; regionIds: number[] }>>('qr_list_due_schedules', { p_ctx: ctx(viewer) });
  return rows.map((r) => ({ ...fromDb(r), canDistribute: true, reportId: r.reportId, name: r.name, regionIds: r.regionIds }));
}

// --- Runs, files, history -------------------------------------------------------------------------------
export const listRuns = (viewer: Viewer, reportId: string) => call<RunRow[]>('qr_list_runs', { p_ctx: ctx(viewer), p_id: reportId });
export const getRunFile = (viewer: Viewer, runId: number) => call<StoredFile>('qr_get_run_file', { p_ctx: ctx(viewer), p_run_id: runId });
export const listAudit = (viewer: Viewer, reportId: string) => call<AuditEntry[]>('qr_list_audit', { p_ctx: ctx(viewer), p_id: reportId });

export interface DeliveryRecord {
  run: {
    reportId: string | null;
    regionIds: number[];
    trigger: RunRow['trigger'];
    status: 'Success' | 'Failed';
    system?: boolean;
    durationMs?: number;
    rowCount?: number | null;
    truncated?: boolean;
    sqlDisplay?: string | null;
    sqlExecuted?: string | null;
    error?: string | null;
    containsPii?: boolean;
    detail?: DeliveryDetail | null;
  };
  file?: StoredFile | null;
  /** `{runId}` in a link is replaced by the new run's id. */
  inbox?: Array<{ userId: number; subject: string; body: string; link: string }>;
  extra?: { scheduleReportId?: string; nextRun?: string | null; keepEnabled?: boolean; jobId?: number; jobStatus?: 'Ready' | 'Failed' };
}

export async function recordDelivery(viewer: Viewer, rec: DeliveryRecord): Promise<number> {
  const out = await call<{ runId: number }>('qr_record_delivery', {
    p_ctx: ctx(viewer), p_run: rec.run, p_file: rec.file ?? null, p_inbox: rec.inbox ?? null, p_extra: rec.extra ?? {},
  });
  return out.runId;
}

// --- Full downloads (screen 12) -------------------------------------------------------------------------
export const createExportJob = (viewer: Viewer, reportId: string | null, format: ExportFormat) =>
  call<{ jobId: number }>('qr_create_export_job', { p_ctx: ctx(viewer), p_report_id: reportId ?? '', p_format: format }).then((r) => r.jobId);
export const setExportJob = (viewer: Viewer, jobId: number, status: 'Running' | 'Ready' | 'Failed') =>
  call<unknown>('qr_set_export_job', { p_ctx: ctx(viewer), p_job_id: jobId, p_status: status });

// --- Recipients, inbox -----------------------------------------------------------------------------------
export const listRecipients = (viewer: Viewer, regionId?: number) =>
  call<Directory>('qr_list_recipients', { p_ctx: { ...ctx(viewer), ...(regionId ? { regionId } : {}) } });
export const listInbox = (viewer: Viewer) => call<InboxMessage[]>('qr_list_inbox', { p_ctx: ctx(viewer) });
/** Deletes one message from the viewer's own inbox (Prompt 3b: smoke tests clean up the messages they create). */
export const deleteInboxMessage = (viewer: Viewer, id: number) => call<boolean>('qr_delete_inbox_message', { p_ctx: ctx(viewer), p_id: id });
export const markInboxRead = (viewer: Viewer, id: number) => call<boolean>('qr_mark_inbox_read', { p_ctx: ctx(viewer), p_id: id });

// --- PDF title and subtitle (Settings → System Settings → Reports) ----------------------------------------
export const getPdfSettings = (viewer: Viewer) => call<PdfSettings>('qr_get_pdf_settings', { p_ctx: ctx(viewer) });
export const setPdfSettings = (viewer: Viewer, title: string, subtitle: string) =>
  call<PdfSettings>('qr_set_pdf_settings', { p_ctx: ctx(viewer), p_title: title, p_subtitle: subtitle });
