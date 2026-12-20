// Running a report and delivering the file: Distribute Now, scheduled runs, Email Now and Download full data
// (brief screens 7, 8, 12; flows 4, 5, 8). Pure orchestration in TypeScript with its side effects passed in (`DeliveryDeps`),
// so the rules are unit-tested without a database.
//
// SIMULATED: nothing is emailed or uploaded. A delivery writes the run log (with what each recipient got), saves the file,
// and puts a message in the recipient's in-app inbox. Production hands the same inputs to the real distribution framework
// (decision "Distribution": scheduling, execution and delivery reuse the existing framework unchanged).
//
// PII (decision 61): each recipient's PII access is checked at send time. See workspace/recipients.ts for the rule.

import { isCyberSoft, type Viewer } from '../access/access';
import { formatDateTimeUS } from '../engine/dateFormat';
import type { Dictionary } from '../engine/dictionary';
import { buildExportTable, exportFileName, FORMAT_INFO, PDF_ROW_CAP, toDelimited, toXlsx, type ExportFormat, type ExportTable } from '../engine/files';
import { hasStudentPii } from '../engine/pii';
import { renderPdfChrome, parametersUsedText } from '../engine/pdfTemplate';
import type { ParameterInput } from '../engine/parameters';
import { buildPrintLayout, DEFAULT_PRINT, type PrintOptions } from '../engine/printLayout';
import type { DistrictCalendar } from '../engine/smartParameters';
import type { QueryContext } from '../engine/types';
import { compileVisual, type ColumnFormat } from '../engine/visual';
import { ROW_LIMIT, type QueryRunResult } from '../service/queryReportsService';
import type { DeliveryDetail, DeliveryRecord, FtpConfig, PdfSettings, StoredFile } from '../service/distributionService';
import { compileDraft, effectiveParameters, reconcileInputs, resolveDraftParameters, type Draft } from './draft';
import { decidePii, expandRecipients, stripPiiFields, type Directory, type PiiAccess, type Recipient, type RecipientSpec } from './recipients';

/** "Download full data" has no row limit (decision 77); this is only the prototype function's safety net. */
export const FULL_DOWNLOAD_LIMIT = 1_000_000;

export interface DeliveryDeps {
  runQuery: (postgres: string, rowLimit: number) => Promise<QueryRunResult>;
  record: (rec: DeliveryRecord) => Promise<number>;
  renderPdf: (layout: ReturnType<typeof buildPrintLayout>, chrome: ReturnType<typeof renderPdfChrome>, note: string | null) => Promise<Uint8Array>;
  pdfSettings: () => Promise<PdfSettings>;
  encode: (fileName: string, mime: string, bytes: Uint8Array) => Promise<StoredFile>;
}

/** What is being run: a saved report, or the workspace's unsaved draft. */
export interface DeliverySource {
  reportId: string | null;
  name: string;
  draft: Draft;
  inputs?: Record<string, ParameterInput>;
  regionIds: number[];
}

interface Common {
  source: DeliverySource;
  dict: Dictionary;
  calendar: DistrictCalendar;
  timeZone: string;
  now: Date;
  /** The district's name for the PDF title, when the district hasn't set one (never SchoolCafé branding). */
  districtName: string;
}

export interface DeliveryRequest extends Common {
  trigger: 'Distribute Now' | 'Scheduled' | 'Email Now';
  format: ExportFormat;
  includeHeaders: boolean;
  customFileName: string | null;
  /** Minimum rows: a run with fewer rows isn't sent. */
  threshold: number | null;
  email: RecipientSpec | null;
  inbox: { userIds: number[]; roleIds: number[] } | null;
  ftp: FtpConfig | null;
  directory: Directory;
  /** Who may see PII (access.piiAccessFor). */
  piiAccess?: PiiAccess;
  subject?: string;
  message?: string;
  /** Scheduled runs: where the schedule goes next. */
  schedule?: { reportId: string; nextRun: string | null; keepEnabled: boolean };
  print?: PrintOptions;
}

export interface DeliveryOutcome {
  ok: boolean;
  runId?: number;
  message: string;
  sent: number;
  blocked: number;
  withoutPii: number;
}

/** Output label → column format, from the Visual definition's column settings. */
export function columnFormats(draft: Draft, fieldLabels: Record<string, string>): Record<string, ColumnFormat | undefined> {
  const out: Record<string, ColumnFormat | undefined> = {};
  if (draft.mode === 'Visual') for (const f of draft.visual.fields) if (f.format && fieldLabels[f.id]) out[fieldLabels[f.id]] = f.format;
  return out;
}

const dateTime = (d: Date, tz: string) => formatDateTimeUS(d, tz);

export interface FileInput {
  table: ExportTable;
  format: ExportFormat;
  includeHeaders: boolean;
  reportName: string;
  formats: Record<string, ColumnFormat | undefined>;
  timeZone: string;
  now: Date;
  parametersUsed: string;
  containsPii: boolean;
  /** A PII column is student data (the PDF notice says "student PII"). */
  studentPii?: boolean;
  districtName: string;
  print?: PrintOptions;
}

/** The bytes of an export file in a format. PDF uses the Print layout and the district's header and footer. */
export async function makeFileBytes(i: FileInput, deps: Pick<DeliveryDeps, 'renderPdf' | 'pdfSettings'>): Promise<Uint8Array> {
  if (i.format === 'EXCEL') return toXlsx(i.table, i.reportName, i.includeHeaders);
  if (i.format !== 'PDF') return new TextEncoder().encode(toDelimited(i.table, i.format, i.includeHeaders));
  const settings = await deps.pdfSettings();
  const capped = i.table.text.length > PDF_ROW_CAP;
  const table = capped ? { ...i.table, raw: i.table.raw.slice(0, PDF_ROW_CAP), text: i.table.text.slice(0, PDF_ROW_CAP) } : i.table;
  const layout = buildPrintLayout(table, i.print ?? DEFAULT_PRINT, i.formats, i.timeZone);
  const chrome = renderPdfChrome(settings.templateHtml, {
    // The district's own title and subtitle; with none set, the district's name, never SchoolCafé branding.
    title: settings.title || i.districtName, subtitle: settings.subtitle, reportName: i.reportName,
    parametersUsed: i.parametersUsed, runDateTime: dateTime(i.now, i.timeZone), containsPii: i.containsPii, studentPii: i.studentPii,
  });
  return deps.renderPdf(layout, chrome, capped ? `The PDF shows the first ${PDF_ROW_CAP.toLocaleString()} of ${i.table.text.length.toLocaleString()} rows. Use CSV or Excel for everything.` : null);
}

interface Target {
  r: Recipient;
  channel: 'Email' | 'Inbox' | 'FTP' | 'SFTP';
}

export async function performDelivery(viewer: Viewer, req: DeliveryRequest, deps: DeliveryDeps): Promise<DeliveryOutcome> {
  const { source, dict } = req;
  const draft = source.draft;
  const system = req.trigger === 'Scheduled';
  const base = { reportId: source.reportId, regionIds: source.regionIds, trigger: req.trigger, system } as const;
  const failed = async (error: string, extra: Partial<DeliveryRecord['run']> = {}): Promise<DeliveryOutcome> => {
    const runId = await deps.record({ run: { ...base, status: 'Failed', error, ...extra }, extra: req.schedule ? { scheduleReportId: req.schedule.reportId, nextRun: req.schedule.nextRun, keepEnabled: req.schedule.keepEnabled } : undefined });
    return { ok: false, runId, message: error, sent: 0, blocked: 0, withoutPii: 0 };
  };

  // Resolve parameters with their smart defaults (or what the user picked), in the district's calendar.
  const defs = effectiveParameters(draft);
  const resolved = resolveDraftParameters(draft, reconcileInputs(defs, source.inputs ?? {}), req.calendar, req.now);
  if (resolved.missing.length) return failed(`Fill in the required parameters first: ${resolved.missing.map((m) => m.label).join(', ')}.`);

  // The run itself is a system run that can read PII; what each recipient gets is decided below.
  const audience: QueryContext['audience'] = isCyberSoft(viewer) && !system ? 'cybersoft' : 'district';
  const ctx: QueryContext = { audience, piiViewer: true, regionIds: source.regionIds, now: req.now, parameters: resolved.values };
  const full = compileDraft(draft, dict, ctx);
  if (!full.ok || !full.postgres) return failed(full.diagnostics.find((d) => d.severity === 'error')?.message ?? "This report can't run.", { sqlDisplay: full.tsql });

  const started = Date.now();
  let result: QueryRunResult;
  try {
    result = await deps.runQuery(full.postgres, ROW_LIMIT);
  } catch (err) {
    return failed((err as Error).message, { sqlDisplay: full.tsql, sqlExecuted: full.postgres });
  }
  const durationMs = Date.now() - started;
  const run = { ...base, status: 'Success' as const, durationMs, rowCount: result.rowCount, truncated: result.truncated, sqlDisplay: full.tsql, sqlExecuted: full.postgres };
  const scheduleExtra = req.schedule ? { scheduleReportId: req.schedule.reportId, nextRun: req.schedule.nextRun, keepEnabled: req.schedule.keepEnabled } : undefined;

  if (req.threshold !== null && result.rowCount < req.threshold) {
    const reason = `Not sent: the report returned ${result.rowCount.toLocaleString()} ${result.rowCount === 1 ? 'row' : 'rows'}, below the threshold of ${req.threshold.toLocaleString()}.`;
    const runId = await deps.record({ run: { ...run, containsPii: false, detail: { format: req.format, skippedReason: reason } }, extra: scheduleExtra });
    return { ok: true, runId, message: reason, sent: 0, blocked: 0, withoutPii: 0 };
  }

  // Recipients: Email (users, roles, external), Inbox (users, roles) and the FTP destination.
  const targets: Target[] = [
    ...expandRecipients(req.email, req.directory, req.piiAccess).map((r) => ({ r, channel: 'Email' as const })),
    ...expandRecipients(req.inbox ? { ...req.inbox, externalEmails: [] } : null, req.directory, req.piiAccess).map((r) => ({ r, channel: 'Inbox' as const })),
    ...(req.ftp
      ? [{ r: { key: 'ftp', kind: 'ftp' as const, name: `${req.ftp.type.toLowerCase()}://${req.ftp.host}${req.ftp.folder ? (req.ftp.folder.startsWith('/') ? '' : '/') + req.ftp.folder : ''}`, email: null, pii: false, active: true }, channel: req.ftp.type }]
      : []),
  ];
  if (!targets.length) return failed('There is nobody to send this to. Choose recipients in the Distribute drawer.', { sqlDisplay: full.tsql });

  // PII per recipient.
  const piiLabels = new Set(full.outputs.filter((o) => o.pii).map((o) => o.name));
  const needsPlain = targets.some((t) => !t.r.pii && t.r.active);
  const plainCompiles = piiLabels.size === 0 && needsPlain ? compileDraft(draft, dict, { ...ctx, piiViewer: false }).ok : false;
  let stripped: { table: ExportTable } | null = null;
  const formats = columnFormats(draft, full.fieldLabels);
  if (needsPlain && piiLabels.size > 0 && draft.mode === 'Visual') {
    const def = stripPiiFields(draft.visual, full.fieldLabels, piiLabels);
    if (def.fields.length > 0) {
      const c = compileVisual(def, dict, { ...ctx, piiViewer: false });
      if (c.ok && c.postgres) {
        try {
          stripped = { table: buildExportTable(await deps.runQuery(c.postgres, ROW_LIMIT), columnFormats({ ...draft, visual: def }, c.fieldLabels), req.timeZone) };
        } catch {
          stripped = null;
        }
      }
    }
  }
  const fullTable = buildExportTable(result, formats, req.timeZone, piiLabels);

  const recipients: NonNullable<DeliveryDetail['recipients']> = [];
  const inboxTo: NonNullable<DeliveryRecord['inbox']> = [];
  let usedFull = false;
  let usedPlain = false;
  let sent = 0;
  let blocked = 0;
  let withoutPii = 0;
  const fileName = exportFileName({ reportName: source.name, customName: req.customFileName, format: req.format, now: req.now });
  const subject = req.subject ?? `${source.name} is ready`;

  for (const t of targets) {
    const entry = { name: t.r.name, channel: t.channel, email: t.r.email };
    if (!t.r.active) {
      recipients.push({ ...entry, outcome: 'Skipped: inactive user', note: 'The account is inactive.' });
      continue;
    }
    const decision = decidePii({ recipientPii: t.r.pii, piiColumns: [...piiLabels], plainCompiles, strippedCompiles: stripped !== null });
    if (decision.kind === 'block') {
      blocked += 1;
      recipients.push({ ...entry, outcome: 'Blocked: PII required', note: decision.reason });
      continue;
    }
    sent += 1;
    if (decision.kind === 'strip') {
      withoutPii += 1;
      usedPlain = true;
      recipients.push({ ...entry, outcome: 'Sent without PII columns', skippedColumns: decision.columns });
    } else {
      usedFull = true;
      recipients.push({ ...entry, outcome: 'Sent' });
    }
    if (t.channel === 'Inbox' && t.r.userId) {
      inboxTo.push({ userId: t.r.userId, subject, body: `${source.name} ran with ${result.rowCount.toLocaleString()} ${result.rowCount === 1 ? 'row' : 'rows'}. The file is ${fileName}.`, link: 'qr-run:{runId}' });
    }
  }

  if (sent === 0) {
    const error = blocked > 0 ? 'Not sent: every recipient needs PII access, and none of them has it.' : 'Not sent: there were no active recipients.';
    const runId = await deps.record({ run: { ...run, status: 'Failed', error, containsPii: false, detail: { format: req.format, recipients } }, extra: scheduleExtra });
    return { ok: false, runId, message: error, sent, blocked, withoutPii };
  }

  // One file per variant: everything for recipients with PII access, a PII-free copy for those without.
  const studentPii = hasStudentPii(full.outputs);
  const fileInput = (table: ExportTable, containsPii: boolean): FileInput => ({
    table, format: req.format, includeHeaders: req.includeHeaders, reportName: source.name, formats, timeZone: req.timeZone, now: req.now,
    parametersUsed: parametersUsedText(defs.map((d) => ({ label: d.label, value: resolved.labels[d.name] ?? '' }))), containsPii, studentPii,
    districtName: req.districtName, print: req.print,
  });
  const mime = FORMAT_INFO[req.format].mime;
  let stored: StoredFile | null = null;
  if (usedFull) {
    stored = await deps.encode(fileName, mime, await makeFileBytes(fileInput(fullTable, piiLabels.size > 0), deps));
    if (usedPlain && stripped) {
      stored.plain = await deps.encode(exportFileName({ reportName: source.name, customName: req.customFileName, format: req.format, now: req.now, suffix: ' (without PII)' }), mime, await makeFileBytes(fileInput(stripped.table, false), deps));
    }
  } else if (usedPlain) {
    // Nobody got the PII columns, so the saved file doesn't have them either.
    const plainTable = stripped ? stripped.table : fullTable;
    stored = await deps.encode(fileName, mime, await makeFileBytes(fileInput(plainTable, false), deps));
  }

  const containsPii = usedFull && piiLabels.size > 0;
  const detail: DeliveryDetail = { format: req.format, recipients, ...(req.subject ? { subject: req.subject } : {}), ...(req.message ? { message: req.message } : {}) };
  const runId = await deps.record({ run: { ...run, containsPii, detail }, file: stored, inbox: inboxTo, extra: scheduleExtra });
  const parts = [`Sent to ${sent} ${sent === 1 ? 'recipient' : 'recipients'}`];
  if (withoutPii) parts.push(`${withoutPii} without PII columns`);
  if (blocked) parts.push(`${blocked} blocked (PII required)`);
  return { ok: true, runId, message: parts.join(', ') + '.', sent, blocked, withoutPii };
}

// --- Download full data (screen 12, decision 77) ------------------------------------------------------------------
export interface FullDownloadRequest extends Common {
  format: ExportFormat;
  jobId: number;
  includeHeaders?: boolean;
  print?: PrintOptions;
}

/**
 * The background job: runs the same query with NO row limit, saves the file, writes the run log (trigger "Full download"),
 * completes the job and leaves an inbox message with the link. The caller shows the toast. Runs as the person who asked, so
 * their own PII access applies.
 */
export async function performFullDownload(viewer: Viewer, req: FullDownloadRequest, userId: number, deps: DeliveryDeps): Promise<DeliveryOutcome> {
  const { source, dict } = req;
  const draft = source.draft;
  const defs = effectiveParameters(draft);
  const resolved = resolveDraftParameters(draft, reconcileInputs(defs, source.inputs ?? {}), req.calendar, req.now);
  const base = { reportId: source.reportId, regionIds: source.regionIds, trigger: 'Full download' as const };
  const jobFailed = async (error: string): Promise<DeliveryOutcome> => {
    const runId = await deps.record({ run: { ...base, status: 'Failed', error }, extra: { jobId: req.jobId, jobStatus: 'Failed' } });
    return { ok: false, runId, message: error, sent: 0, blocked: 0, withoutPii: 0 };
  };
  if (resolved.missing.length) return jobFailed(`Fill in the required parameters first: ${resolved.missing.map((m) => m.label).join(', ')}.`);
  const ctx: QueryContext = { audience: isCyberSoft(viewer) ? 'cybersoft' : 'district', piiViewer: viewer.piiViewer, regionIds: source.regionIds, now: req.now, parameters: resolved.values };
  const compiled = compileDraft(draft, dict, ctx);
  if (!compiled.ok || !compiled.postgres) return jobFailed(compiled.diagnostics.find((d) => d.severity === 'error')?.message ?? "This report can't run.");
  const started = Date.now();
  let result: QueryRunResult;
  try {
    result = await deps.runQuery(compiled.postgres, FULL_DOWNLOAD_LIMIT);
  } catch (err) {
    return jobFailed((err as Error).message);
  }
  const piiLabels = new Set(compiled.outputs.filter((o) => o.pii).map((o) => o.name));
  const table = buildExportTable(result, columnFormats(draft, compiled.fieldLabels), req.timeZone, piiLabels);
  const fileName = exportFileName({ reportName: source.name, format: req.format, now: req.now, suffix: ' (full data)' });
  const bytes = await makeFileBytes({
    table, format: req.format, includeHeaders: req.includeHeaders ?? true, reportName: source.name, formats: columnFormats(draft, compiled.fieldLabels),
    timeZone: req.timeZone, now: req.now, parametersUsed: parametersUsedText(defs.map((d) => ({ label: d.label, value: resolved.labels[d.name] ?? '' }))),
    containsPii: compiled.containsPii, studentPii: hasStudentPii(compiled.outputs), districtName: req.districtName, print: req.print,
  }, deps);
  const file = await deps.encode(fileName, FORMAT_INFO[req.format].mime, bytes);
  const rows = result.rowCount.toLocaleString();
  const runId = await deps.record({
    run: { ...base, status: 'Success', durationMs: Date.now() - started, rowCount: result.rowCount, truncated: false, sqlDisplay: compiled.tsql, sqlExecuted: compiled.postgres, containsPii: compiled.containsPii, detail: { format: req.format } },
    file,
    inbox: [{ userId, subject: `Your full download is ready: ${source.name}`, body: `${rows} ${result.rowCount === 1 ? 'row' : 'rows'} in ${fileName}.`, link: 'qr-run:{runId}' }],
    extra: { jobId: req.jobId, jobStatus: 'Ready' },
  });
  return { ok: true, runId, message: `${rows} ${result.rowCount === 1 ? 'row' : 'rows'}.`, sent: 1, blocked: 0, withoutPii: 0 };
}
