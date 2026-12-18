// Screen 3: the workspace, a full-page overlay. One screen for building, running and editing a Query Report: header with the
// four states (New, Saved with Edit, Saved View-only, Template), Module and Visual | SQL, the Data panel and configuration,
// the Parameters bar, and the results. Brief: "One screen, no stepper".
//
// The component only wires things together. The rules are in engine/ (compiler, visual, parameters), workspace/ (model,
// draft, dataPanel, format) and access/ (permissions).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MoreVertical, X } from 'lucide-react';
import { useToast } from '../../../../components/Common/toastContext';
import { ActionMenu, type ActionMenuItem } from '../../../goals/components/ActionMenu';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import {
  canCreateReports, canDistributeReport, canEditReport, canUseSqlMode, canDeleteReport, currentUser, isCyberSoft, queryContextFor, reportRef,
} from '../../access/access';
import { BACKGROUND_REGION_IDS, DEMO_DISTRICTS } from '../../access/personas';
import { PrototypeBar } from '../../components/PrototypeBar';
import { demoNow } from '../../engine/demoClock';
import { isUsableTable } from '../../engine/dictionary';
import { SITE_TYPE_CHOICES, DATE_SMART_CHOICES, type ParameterDef, type ParameterInput } from '../../engine/parameters';
import { buildExportTable, exportFileName, FORMAT_INFO, type ExportFormat } from '../../engine/files';
import { DEFAULT_TEMPLATE_HTML, parametersUsedText, renderPdfChrome } from '../../engine/pdfTemplate';
import { DEFAULT_PRINT, type PrintOptions } from '../../engine/printLayout';
import { QR_ROUTES } from '../../routes';
import {
  createExportJob, getPdfSettings, getRunFile, recordDelivery, setExportJob, type PdfSettings,
} from '../../service/distributionService';
import { ROW_LIMIT } from '../../service/queryReportsService';
import {
  cloneReport, deleteReport, getReport, listDistrictUsers, saveReport, type DistrictUser, type SavedReport,
} from '../../service/reportsService';
import { useViewer } from '../../store/prototypeStore';
import { buildDataPanel } from '../../workspace/dataPanel';
import {
  clearConfiguration, compileDraft, draftFromReport, effectiveParameters, generatedTsql, hasContent, newDraft, reconcileInputs,
  resolveDraftParameters, savePayload, snapshot, toSqlMode, type Draft,
} from '../../workspace/draft';
import {
  loadDistrictChoices, loadSiteChoices, loadValueOptions, useDictionary, useRunner, type DistrictChoice, type SiteChoice,
} from '../../workspace/hooks';
import { columnFormats, makeFileBytes, performFullDownload, type DeliverySource } from '../../workspace/deliver';
import { downloadBytes, downloadStored } from '../../workspace/fileStore';
import { deliveryDeps, notifyInboxChanged } from '../export/deliveryDeps';
import { addSourceField, isColumnShown, findFieldBySource, removeField, moduleLocked } from '../../workspace/model';
import { formatDate, MODULE_LABEL, scheduleSummary } from '../listModel';
import { ScSelect } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';
import { ColumnSettingsDrawer } from './ColumnSettingsDrawer';
import { ConfigurationPanel } from './ConfigurationPanel';
import { DataPanel } from './DataPanel';
import { DistrictPicker } from './DistrictPicker';
import { ParametersBar } from './ParametersBar';
import { ResultsPanel } from './ResultsPanel';
import { DownloadFullDrawer } from './DownloadFullDrawer';
import { PrintPanel } from './PrintPanel';
import { ReportActionHost, type HostAction } from './ReportActionHost';
import { SaveDrawer, type SaveValues } from './SaveDrawer';
import { SqlEditor, type SqlEditorHandle } from './SqlEditor';

const MAIN_IDS = DEMO_DISTRICTS.map((d) => d.regionId);

/** Loads the report (if any), then mounts the workspace keyed by it so each report starts from clean state. */
export function QueryReportWorkspacePage() {
  const { id } = useParams();
  const viewer = useViewer();
  const navigate = useNavigate();
  const { dict, calendars, error: dictError } = useDictionary();
  const [report, setReport] = useState<SavedReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(!id);

  useEffect(() => {
    if (!id) {
      setReport(null);
      setLoaded(true);
      return;
    }
    let alive = true;
    setLoaded(false);
    getReport(viewer, id).then(
      (r) => alive && (setReport(r), setError(null), setLoaded(true)),
      (e) => alive && (setError((e as Error).message), setLoaded(true)),
    );
    return () => {
      alive = false;
    };
  }, [id, viewer]);

  const shell = (children: React.ReactNode) => (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#F6F5FB]">
      <PrototypeBar compact />
      <div className="flex flex-1 items-center justify-center p-6">{children}</div>
    </div>
  );

  if (dictError) return shell(<p role="alert" className="text-red-700">Couldn't load the Data Dictionary: {dictError}</p>);
  if (error)
    return shell(
      <div className="max-w-md rounded border border-gray-200 bg-white p-8 text-center">
        <p className="text-[16px] font-semibold text-gray-900">This report isn't available</p>
        <p className="mt-1 text-[14px] text-gray-600">{error}</p>
        <div className="mt-4"><ScButton onClick={() => navigate(QR_ROUTES.scQueryReports)}>Back to the list</ScButton></div>
      </div>,
    );
  if (!loaded || !dict) return shell(<p className="text-gray-600">Loading…</p>);
  if (!id && !canCreateReports(viewer))
    return shell(
      <div className="max-w-md rounded border border-gray-200 bg-white p-8 text-center">
        <p className="text-[16px] font-semibold text-gray-900">You can't create Query Reports</p>
        <p className="mt-1 text-[14px] text-gray-600">Building a report needs the Create permission. You can still run and email saved reports.</p>
        <div className="mt-4"><ScButton onClick={() => navigate(QR_ROUTES.scQueryReports)}>Back to the list</ScButton></div>
      </div>,
    );
  return <Workspace key={report?.id ?? 'new'} initial={report} dict={dict} calendars={calendars} />;
}

type ModalState = null | { kind: 'close' } | { kind: 'sql' } | { kind: 'module'; module: 'System' | 'DataExchange' } | { kind: 'delete' };

function Workspace({ initial, dict, calendars }: { initial: SavedReport | null; dict: NonNullable<ReturnType<typeof useDictionary>['dict']>; calendars: ReturnType<typeof useDictionary>['calendars'] }) {
  const viewer = useViewer();
  const navigate = useNavigate();
  const [search] = useSearchParams();
  const { showToast } = useToast();
  const cyber = isCyberSoft(viewer);
  const me = currentUser(viewer);

  const [saved, setSaved] = useState<SavedReport | null>(initial);
  const [draft, setDraft] = useState<Draft>(() => (initial ? draftFromReport(initial, viewer.regionId) : newDraft(viewer.regionId)));
  const [savedSnap, setSavedSnap] = useState(() => snapshot(draft));
  const dirty = snapshot(draft) !== savedSnap;
  const [convertedFrom, setConvertedFrom] = useState<string | null>(null);

  const isTemplate = saved?.scopeLevel === 'Template';
  const canEdit = saved ? canEditReport(viewer, reportRef(saved)) : canCreateReports(viewer);
  const state: 'new' | 'edit' | 'view' | 'template' = !saved ? 'new' : isTemplate && !canEdit ? 'template' : canEdit ? 'edit' : 'view';
  const readOnlyConfig = state === 'template' || state === 'view';
  const showConfig = state !== 'view';
  const [configOpen, setConfigOpen] = useState(state === 'new' || search.get('edit') === '1');

  const [modal, setModal] = useState<ModalState>(null);
  const [columnId, setColumnId] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [users, setUsers] = useState<DistrictUser[]>([]);
  const [sites, setSites] = useState<SiteChoice[]>([]);
  const [districts, setDistricts] = useState<DistrictChoice[]>([]);
  const [showMissing, setShowMissing] = useState(false);
  const editor = useRef<SqlEditorHandle>(null);
  // Drawers (screens 7–12). Distribute saves the report first; this remembers what to open once the save is done.
  const [host, setHost] = useState<HostAction | null>(null);
  const afterSave = useRef<HostAction | null>(null);
  const [fullOpen, setFullOpen] = useState(false);
  const [runsKey, setRunsKey] = useState(0);
  const [printOpts, setPrintOpts] = useState<PrintOptions>(DEFAULT_PRINT);
  const [pdfSettings, setPdfSettings] = useState<PdfSettings | null>(null);

  // --- Query context ---------------------------------------------------------------------------------
  const regionIds = useMemo(() => (!cyber ? [viewer.regionId] : draft.allDistricts ? [...MAIN_IDS, ...BACKGROUND_REGION_IDS] : draft.regionIds.length ? draft.regionIds : [viewer.regionId]), [cyber, viewer.regionId, draft.allDistricts, draft.regionIds]);
  const regionKey = regionIds.join(',');
  const calendar = useMemo(
    () => calendars.find((c) => c.regionId === regionIds[0]) ?? { regionId: regionIds[0], timeZone: DEMO_DISTRICTS.find((d) => d.regionId === regionIds[0])?.timeZone ?? 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] },
    [calendars, regionIds],
  );
  const timeZone = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.timeZone ?? calendar.timeZone;

  const defs = useMemo(() => effectiveParameters(draft), [draft]);
  const [inputs, setInputs] = useState<Record<string, ParameterInput>>(() => reconcileInputs(effectiveParameters(draft), {}));
  useEffect(() => setInputs((cur) => reconcileInputs(defs, cur)), [defs]);

  const now = useMemo(() => demoNow(), []);
  const resolved = useMemo(() => resolveDraftParameters(draft, inputs, calendar, now), [draft, inputs, calendar, now]);
  const ctx = useMemo(() => ({ ...queryContextFor(viewer, now, regionIds), parameters: resolved.values }), [viewer, now, regionKey, resolved.values]); // eslint-disable-line react-hooks/exhaustive-deps
  const audience = useMemo(() => ({ audience: ctx.audience, piiViewer: ctx.piiViewer }), [ctx.audience, ctx.piiViewer]);
  const missing = resolved.missing.map((m) => m.name);

  const content = hasContent(draft) && !!draft.module;
  const compiled = useMemo(() => (content ? compileDraft(draft, dict, ctx) : null), [content, draft, dict, ctx]);
  const tables = useMemo(
    () => (draft.module ? [...dict.tables.values()].filter((t) => t.module === draft.module && isUsableTable(t) && (t.audience !== 'Support only' || cyber)) : []),
    [dict, draft.module, cyber],
  );
  const panel = useMemo(() => (draft.module ? buildDataPanel(dict, draft.module, audience) : []), [dict, draft.module, audience]);

  const { state: run, execute, schedulePreview, cancel, clear } = useRunner(viewer, saved?.id ?? null);

  // --- Loading helpers ------------------------------------------------------------------------------
  useEffect(() => {
    void listDistrictUsers(viewer, regionIds[0]).then(setUsers).catch(() => undefined);
  }, [viewer, regionIds]);
  useEffect(() => {
    if (cyber) void loadDistrictChoices(dict, [...MAIN_IDS, ...BACKGROUND_REGION_IDS], now).then(setDistricts).catch(() => undefined);
  }, [cyber, dict]); // eslint-disable-line react-hooks/exhaustive-deps
  const needsSites = defs.some((d) => d.type === 'site');
  useEffect(() => {
    if (needsSites) void loadSiteChoices(dict, { ...ctx, parameters: undefined }).then(setSites).catch(() => undefined);
  }, [needsSites, dict, regionKey, ctx.audience]); // eslint-disable-line react-hooks/exhaustive-deps
  const loadOptions = useCallback((src: { table: string; column: string }) => loadValueOptions(dict, { ...ctx, parameters: undefined }, src), [dict, ctx]);

  // --- Preview (Visual mode) and Run ---------------------------------------------------------------------
  const doRun = useCallback(() => {
    if (!content) return;
    if (missing.length) {
      setShowMissing(true);
      return;
    }
    setShowMissing(false);
    void execute('run', () => ({ compiled: compileDraft(draft, dict, ctx), ctx }));
  }, [content, missing.length, execute, draft, dict, ctx]);

  // The preview follows edits (a new report, or a saved one being changed). A saved report that hasn't been touched waits
  // for Run, so Run from the list isn't replaced by a preview.
  const previewing = state === 'new' || (state === 'edit' && dirty);
  useEffect(() => {
    if (draft.mode !== 'Visual' || !content || !previewing) {
      if (draft.mode === 'Visual' && !content) clear();
      return;
    }
    if (missing.length) {
      clear();
      return;
    }
    schedulePreview(() => ({ compiled: compileDraft(draft, dict, ctx), ctx }));
  }, [draft.mode, draft.visual, content, previewing, missing.length, ctx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Opened with Run from the list: run once with the saved parameters.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current || search.get('run') !== '1' || !saved || !content) return;
    autoRan.current = true;
    if (missing.length) setShowMissing(true);
    else void execute('run', () => ({ compiled: compileDraft(draft, dict, ctx), ctx }));
  }, [saved, content]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reset demo data regenerates what a result shows.
  useEffect(() => {
    const onReset = () => clear();
    window.addEventListener('qr-demo-reset', onReset);
    return () => window.removeEventListener('qr-demo-reset', onReset);
  }, [clear]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // --- Actions ------------------------------------------------------------------------------------------
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const setVisual = (visual: Draft['visual']) => setDraft((d) => ({ ...d, visual }));
  const setParams = (updater: (prev: ParameterDef[]) => ParameterDef[]) => setDraft((d) => ({ ...d, parameters: updater(d.parameters) }));

  const close = () => (dirty ? setModal({ kind: 'close' }) : navigate(QR_ROUTES.scQueryReports));

  const pickModule = (module: 'System' | 'DataExchange') => {
    if (module === draft.module) return;
    if (content || moduleLocked(draft.visual)) setModal({ kind: 'module', module });
    else patch({ module });
  };

  const requestSql = () => {
    if (draft.mode === 'SQL') return;
    if (!content) {
      setDraft((d) => toSqlMode(d, ''));
      setConvertedFrom('');
      return;
    }
    setModal({ kind: 'sql' });
  };
  const convertToSql = () => {
    const g = generatedTsql(draft, dict, ctx);
    if (!g.tsql) {
      showToast(g.messages[0] ?? "This configuration can't be converted yet.");
    } else {
      setDraft((d) => toSqlMode(d, g.tsql!));
      setConvertedFrom(g.tsql);
      clear();
    }
    setModal(null);
  };
  const canGoBackToVisual = draft.mode === 'SQL' && convertedFrom !== null && draft.sqlText === convertedFrom && !saved?.sqlText;

  const toggleField = (node: Parameters<React.ComponentProps<typeof DataPanel>['onToggleField']>[0], f: Parameters<React.ComponentProps<typeof DataPanel>['onToggleField']>[1]) => {
    if (isColumnShown(draft.visual, f.table.key, f.column.name, f.raw)) {
      const existing = findFieldBySource(draft.visual, f.table.key, f.column.name, f.raw)!;
      setVisual(removeField(draft.visual, existing.id));
      return;
    }
    const r = addSourceField(draft.visual, dict, node.root, f.table, f.column, f.raw);
    if (r.ok) setVisual(r.def);
    else showToast(r.message);
  };

  const save = async (v: SaveValues): Promise<string | null> => {
    const next: Draft = { ...draft, name: v.name, description: v.description, ownerUserId: v.ownerUserId };
    const c = compileDraft(next, dict, ctx);
    if (!c.ok && next.mode === 'SQL') return `Fix the SQL before saving: ${c.diagnostics.find((d) => d.severity === 'error')?.message ?? ''}`;
    try {
      const out = await saveReport(viewer, savePayload(next, c, saved));
      const wasNew = !saved;
      setSaved(out);
      const fresh = { ...draftFromReport(out, viewer.regionId), regionIds: draft.regionIds, allDistricts: draft.allDistricts };
      setDraft(fresh);
      setSavedSnap(snapshot(fresh));
      setConvertedFrom(null);
      setSaveOpen(false);
      showToast(wasNew ? `Saved "${out.name}".` : `Saved changes to "${out.name}".`, 'success');
      if (afterSave.current) {
        const next = afterSave.current;
        afterSave.current = null;
        setHost(next);
      }
      // The report now has an address; update the URL without remounting (results stay on screen).
      if (wasNew) window.history.replaceState(null, '', QR_ROUTES.scQueryReport(out.id));
      return null;
    } catch (err) {
      return (err as Error).message;
    }
  };

  const clone = async () => {
    if (!saved) return;
    try {
      const copy = await cloneReport(viewer, saved.id);
      showToast(`Cloned "${saved.name}". The copy is yours to change.`, 'success');
      navigate(`${QR_ROUTES.scQueryReport(copy.id)}?edit=1`, { replace: true });
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const remove = async () => {
    if (!saved) return;
    try {
      await deleteReport(viewer, saved.id);
      showToast(`Deleted "${saved.name}".`, 'success');
      navigate(QR_ROUTES.scQueryReports, { replace: true });
    } catch (err) {
      showToast((err as Error).message);
      setModal(null);
    }
  };

  // View Configuration, Recently Run Reports and View History need only the right to view (PO answer, 2b step 0).
  const menuItems: Array<ActionMenuItem<string>> = saved
    ? [
        { id: 'viewConfiguration', label: 'View Configuration' },
        { id: 'recentRuns', label: 'Recently Run Reports' },
        { id: 'viewHistory', label: 'View History' },
        ...(canCreateReports(viewer) ? [{ id: 'clone', label: 'Clone' }] : []),
        ...(canDeleteReport(viewer, reportRef(saved)) ? [{ id: 'delete', label: 'Delete', danger: true }] : []),
      ]
    : [];
  const onMenu = (id: string) => {
    if (id === 'clone') void clone();
    else if (id === 'delete') setModal({ kind: 'delete' });
    else setHost(id as HostAction);
  };

  /** Distribute: "a new report is saved first" (brief screen 7). */
  const openDistribute = () => {
    if (!saved || dirty) {
      afterSave.current = 'distribute';
      setSaveOpen(true);
    } else setHost('distribute');
  };
  const openEmail = () => {
    if (!content) return showToast('Choose a module and build a query first.');
    if (missing.length) return setShowMissing(true);
    setHost('emailNow');
  };

  const paramDisplay = (name: string): string | undefined => {
    const i = inputs[name];
    if (!i) return undefined;
    if ('smart' in i) return [...DATE_SMART_CHOICES, ...SITE_TYPE_CHOICES].find((c) => c.id === i.smart)?.name ?? i.smart;
    if ('range' in i) return `${i.range.from} – ${i.range.to}`;
    return Array.isArray(i.value) ? i.value.join(', ') : String(i.value);
  };

  const formats = useMemo(() => (compiled && 'fieldLabels' in compiled ? columnFormats(draft, compiled.fieldLabels) : {}), [draft, compiled]);
  const viewSql = useMemo(() => (draft.mode === 'Visual' && content ? generatedTsql(draft, dict, ctx).tsql : null), [draft, content, dict, ctx]);

  // --- Export, Print and full downloads (brief screen 3 Export menu, screens 12) -----------------------------------
  useEffect(() => {
    void getPdfSettings(viewer).then(setPdfSettings).catch(() => undefined);
  }, [viewer]);
  const reportTitle = saved?.name ?? (draft.name.trim() || 'Query Report');
  const districtName = DEMO_DISTRICTS.find((d) => d.regionId === regionIds[0])?.name ?? `District ${regionIds[0]}`;
  const parametersUsed = useMemo(() => parametersUsedText(defs.map((d) => ({ label: d.label, value: resolved.labels[d.name] ?? '' }))), [defs, resolved.labels]);
  const piiLabels = useMemo(() => new Set((run.compiled?.outputs ?? []).filter((o) => o.pii).map((o) => o.name)), [run.compiled]);
  // Print and Export work from a Run, not the 100-row preview.
  const exportTable = useMemo(() => (run.status === 'done' && run.kind === 'run' && run.result ? buildExportTable(run.result, formats, timeZone, piiLabels) : null), [run, formats, timeZone, piiLabels]);
  const chrome = useMemo(
    () => renderPdfChrome(pdfSettings?.templateHtml ?? DEFAULT_TEMPLATE_HTML, {
      title: pdfSettings?.title || districtName, subtitle: pdfSettings?.subtitle ?? '', reportName: reportTitle, parametersUsed,
      runDateTime: new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(run.asOf ?? now), containsPii: !!run.compiled?.containsPii,
    }),
    [pdfSettings, districtName, reportTitle, parametersUsed, run.asOf, run.compiled, timeZone, now],
  );
  const source: DeliverySource = useMemo(() => ({ reportId: saved?.id ?? null, name: reportTitle, draft, inputs, regionIds }), [saved, reportTitle, draft, inputs, regionIds]);

  const EXPORT_IDS: Record<string, ExportFormat> = { excel: 'EXCEL', csv: 'CSV', tab: 'TAB-DELIMITED', pipe: 'PIPED-DELIMITED', pdf: 'PDF' };
  const exportItems: Array<ActionMenuItem<string>> = [
    ...(exportTable ? [
      { id: 'excel', label: 'Excel (.xlsx)' }, { id: 'csv', label: 'CSV' }, { id: 'tab', label: 'Tab-delimited' }, { id: 'pipe', label: 'Pipe-delimited' },
      { id: 'pdf', label: 'PDF (Print layout)' },
    ] : []),
    ...(content ? [{ id: 'full', label: 'Download full data' }] : []),
  ];

  const exportAs = async (id: string): Promise<void> => {
    if (id === 'full') {
      if (missing.length) return setShowMissing(true);
      return setFullOpen(true);
    }
    const format = EXPORT_IDS[id];
    if (!format || !exportTable) return;
    try {
      const at = demoNow();
      const bytes = await makeFileBytes({ table: exportTable, format, includeHeaders: true, reportName: reportTitle, formats, timeZone, now: at, parametersUsed, containsPii: !!run.compiled?.containsPii, districtName, print: printOpts }, deliveryDeps(viewer));
      const name = exportFileName({ reportName: reportTitle, format, now: at });
      downloadBytes(name, FORMAT_INFO[format].mime, bytes);
      showToast(`Downloaded ${name}.`, 'success');
      // Every export that contains PII is logged (decision 61).
      if (run.compiled?.containsPii) {
        void recordDelivery(viewer, { run: { reportId: saved?.id ?? null, regionIds, trigger: 'Manual', status: 'Success', rowCount: run.result?.rowCount ?? null, containsPii: true, detail: { format, subject: `Exported as ${FORMAT_INFO[format].label}` } } })
          .then(() => setRunsKey((k) => k + 1)).catch(() => undefined);
      }
    } catch (err) {
      showToast(`The file couldn't be made: ${(err as Error).message}`);
    }
  };

  /** Download full data (decision 77): queued, runs in the background with no row limit, then a toast with a link, an inbox
   *  message and a run-log entry. The prototype waits a few seconds to stand in for the queue. */
  const startFullDownload = async (format: ExportFormat) => {
    let jobId: number;
    try {
      jobId = await createExportJob(viewer, saved?.id ?? null, format);
    } catch (err) {
      return showToast((err as Error).message);
    }
    showToast("We're preparing your download. We'll tell you when it's ready.");
    window.setTimeout(() => {
      void (async () => {
        await setExportJob(viewer, jobId, 'Running').catch(() => undefined);
        const outcome = await performFullDownload(viewer, { source, dict, calendar, timeZone, now: demoNow(), districtName, format, jobId, print: printOpts }, me.userId, deliveryDeps(viewer));
        notifyInboxChanged();
        setRunsKey((k) => k + 1);
        if (outcome.ok && outcome.runId) {
          const runId = outcome.runId;
          showToast(`Your full download is ready (${outcome.message.replace(/\.$/, '')}).`, 'success', { label: 'Download', onClick: () => void getRunFile(viewer, runId).then(downloadStored).catch((e) => showToast((e as Error).message)) }, { duration: null });
        } else showToast(`The download didn't finish: ${outcome.message}`);
      })();
    }, 3000);
  };

  // --- Render ----------------------------------------------------------------------------------------------
  const title = saved ? saved.name : 'New Query Report';
  const changed = saved ? `${formatDate(saved.updatedOn ?? saved.createdOn, timeZone)}${saved.updatedByName ?? saved.createdByName ? ` by ${saved.updatedByName ?? saved.createdByName}` : ''}` : '';
  const sched = saved ? scheduleSummary(saved) : null;
  const scopeNote = cyber ? (draft.allDistricts ? 'All districts (a Global report)' : regionIds.length === 1 ? districts.find((d) => d.regionId === regionIds[0])?.name ?? DEMO_DISTRICTS.find((d) => d.regionId === regionIds[0])?.name : `${regionIds.length} districts (a Global report)`) : undefined;
  const isRunning = run.status === 'running' && run.kind === 'run';
  const diagnosticsForEditor = draft.mode === 'SQL' && compiled ? compiled.diagnostics : [];
  const inSql = draft.mode === 'SQL';

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#F6F5FB]">
      <PrototypeBar compact />
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-gray-200 bg-white px-5 py-3">
        <button type="button" onClick={close} aria-label="Close" className="rounded p-1.5 text-gray-700 hover:bg-gray-100"><X size={22} /></button>
        <h1 className="text-[22px] font-semibold text-gray-900">{title}</h1>
        {dirty && <span className="rounded bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-900">Unsaved changes</span>}
        {state === 'template' && <span className="rounded bg-primary/10 px-2 py-0.5 text-[12px] font-semibold text-primary">CyberSoft template</span>}
        {isTemplate && saved?.templateStatus === 'Draft' && <span className="rounded bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-900">Draft</span>}
        {state === 'view' && <span className="rounded bg-gray-200 px-2 py-0.5 text-[12px] font-semibold text-gray-800">View only</span>}
        {saved?.health.status === 'Broken' && <span title={saved.health.issues.join(' ')} className="rounded bg-red-100 px-2 py-0.5 text-[12px] font-semibold text-red-800">Broken</span>}
        {saved?.health.status === 'Needs attention' && <span title={saved.health.issues.join(' ')} className="rounded bg-amber-100 px-2 py-0.5 text-[12px] font-semibold text-amber-900">Needs attention</span>}

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {isRunning ? (
            <ScButton variant="outline" onClick={cancel}>Cancel</ScButton>
          ) : (
            <ScButton onClick={doRun} disabled={!content} title={!content ? 'Choose a module and build a query first' : undefined}>Run</ScButton>
          )}
          {state === 'template' ? (
            canCreateReports(viewer) && <ScButton variant="outline" onClick={() => void clone()}>Clone</ScButton>
          ) : (
            <>
              {(state === 'new' || (dirty && canEdit)) && (
                <ScButton variant="outline" onClick={() => setSaveOpen(true)} disabled={!draft.module || !content}>Save</ScButton>
              )}
              {(saved ? canDistributeReport(viewer, reportRef(saved)) : canCreateReports(viewer)) && (
                <ScButton variant="outline" onClick={openDistribute} disabled={!content}>Distribute</ScButton>
              )}
              <ScButton variant="outline" onClick={openEmail} disabled={!content}>Email Now</ScButton>
            </>
          )}
          {saved && (
            <ActionMenu
              items={menuItems}
              onSelect={onMenu}
              label={`More actions for ${saved.name}`}
              trigger={<MoreVertical size={20} aria-hidden />}
              triggerClassName="rounded p-2 text-gray-700 hover:bg-gray-100"
              menuWidth="w-56"
            />
          )}
        </div>
        {saved && (
          <p className="basis-full pl-11 text-[13px] text-gray-600">
            Owner {saved.ownerName} · Changed {changed}
            {saved.distributedMethods.length > 0 && ` · Distributed via ${saved.distributedMethods.join(', ')}`}
            {sched && ` · ${sched}`}
          </p>
        )}
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        {/* Module, District, mode */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-[260px]">
            <ScSelect
              label="Module"
              required
              value={draft.module ?? ''}
              disabled={!!saved || readOnlyConfig}
              onChange={(e) => e.target.value && pickModule(e.target.value as 'System' | 'DataExchange')}
              title={saved ? 'A saved report keeps its module. Clone it, or start a new report, to use another.' : undefined}
            >
              <option value="">Choose a module…</option>
              <option value="DataExchange">{MODULE_LABEL.DataExchange}</option>
              <option value="System">{MODULE_LABEL.System}</option>
            </ScSelect>
          </div>
          {cyber && (
            <DistrictPicker
              choices={districts}
              regionIds={regionIds}
              allDistricts={draft.allDistricts}
              mainIds={MAIN_IDS}
              onChange={(ids, all) => patch({ regionIds: ids, allDistricts: all })}
            />
          )}
          <div className="ml-auto flex items-center gap-3">
            {showConfig && (
              <button type="button" onClick={() => setConfigOpen((o) => !o)} aria-expanded={configOpen} className="text-[13px] font-semibold text-primary hover:underline">
                {configOpen ? 'Collapse configuration' : readOnlyConfig ? 'Show configuration' : 'Edit'}
              </button>
            )}
            <div role="group" aria-label="Mode" className="flex overflow-hidden rounded border border-primary text-[13px] font-semibold uppercase tracking-wide">
              <button
                type="button"
                aria-pressed={!inSql}
                disabled={readOnlyConfig || (inSql && !canGoBackToVisual)}
                onClick={() => { if (canGoBackToVisual) { setDraft((d) => ({ ...d, mode: 'Visual', sqlText: '' })); setConvertedFrom(null); clear(); } }}
                title={inSql && !canGoBackToVisual ? "You can't switch back to Visual once the report is SQL." : undefined}
                className={`px-4 py-2 ${!inSql ? 'bg-primary text-white' : 'bg-white text-primary'} disabled:cursor-not-allowed ${inSql ? 'disabled:opacity-50' : ''}`}
              >
                Visual
              </button>
              <button
                type="button"
                aria-pressed={inSql}
                disabled={readOnlyConfig || !canUseSqlMode(viewer) || !draft.module}
                onClick={requestSql}
                title={!canUseSqlMode(viewer) ? 'SQL mode needs the Edit permission.' : !draft.module ? 'Choose a module first.' : undefined}
                className={`px-4 py-2 ${inSql ? 'bg-primary text-white' : 'bg-white text-primary'} disabled:cursor-not-allowed disabled:opacity-50`}
              >
                SQL
              </button>
            </div>
          </div>
        </div>

        {/* Configuration */}
        {showConfig && configOpen && (
          <div className="grid items-start gap-4 lg:grid-cols-[290px_1fr]" style={{ minHeight: 260 }}>
            <div className="max-h-[420px] min-h-0 lg:sticky lg:top-0 [&>aside]:max-h-[420px]">
              <DataPanel nodes={panel} def={draft.visual} mode={draft.mode} readOnly={readOnlyConfig} onToggleField={toggleField} onInsert={(t) => editor.current?.insert(t)} />
            </div>
            <div className="min-w-0">
              {inSql ? (
                <section aria-label="SQL" className="space-y-2">
                  <SqlEditor
                    ref={editor}
                    value={draft.sqlText}
                    onChange={(sqlText) => patch({ sqlText })}
                    readOnly={readOnlyConfig}
                    diagnostics={diagnosticsForEditor}
                    dict={dict}
                    tables={tables}
                    audience={audience}
                    onRun={doRun}
                    minHeight={240}
                  />
                  <p className="text-[12px] text-gray-600">
                    T-SQL, one SELECT. Press Ctrl+Enter to run. Use <code>@Name</code> for parameters (<code>@Dates_start</code> and <code>@Dates_end</code> make a date range). Blocked or hidden fields are underlined as you type.
                  </p>
                  {diagnosticsForEditor.filter((d) => d.severity !== 'info').length > 0 && (
                    <ul className="space-y-1 text-[13px]" aria-label="Problems">
                      {diagnosticsForEditor.filter((d) => d.severity !== 'info').slice(0, 5).map((d, i) => (
                        <li key={i} className={d.severity === 'error' ? 'text-red-700' : 'text-amber-800'}>{d.message}</li>
                      ))}
                    </ul>
                  )}
                  {diagnosticsForEditor.filter((d) => d.severity === 'info').map((d, i) => <p key={i} className="text-[12px] text-gray-600">{d.message}</p>)}
                </section>
              ) : (
                <ConfigurationPanel
                  def={draft.visual}
                  dict={dict}
                  params={draft.parameters}
                  panel={panel}
                  readOnly={readOnlyConfig}
                  paramDisplay={paramDisplay}
                  setDef={setVisual}
                  setParams={setParams}
                  onOpenColumn={setColumnId}
                  loadOptions={loadOptions}
                />
              )}
            </div>
          </div>
        )}

        <ParametersBar
          defs={defs}
          inputs={inputs}
          labels={resolved.labels}
          missing={missing}
          showMissing={showMissing}
          sites={sites}
          onChange={(name, input) => setInputs((cur) => { const n = { ...cur }; if (input) n[name] = input; else delete n[name]; return n; })}
        />

        <ResultsPanel
          run={run}
          formats={formats}
          timeZone={timeZone}
          viewSql={viewSql}
          dict={dict}
          tables={tables}
          audience={audience}
          hasContent={content}
          missingRequired={missing.length > 0}
          print={
            <PrintPanel
              table={exportTable}
              formats={formats}
              timeZone={timeZone}
              chrome={chrome}
              options={printOpts}
              onOptions={setPrintOpts}
              onDownload={() => exportAs('pdf')}
              containsPii={!!run.compiled?.containsPii}
            />
          }
          exportItems={exportItems}
          onExport={(id) => void exportAs(id)}
          onCopied={() => showToast('SQL copied.', 'success')}
        />
      </div>

      {columnId && (
        <ColumnSettingsDrawer def={draft.visual} dict={dict} fieldId={columnId} readOnly={readOnlyConfig} onChange={setVisual} onClose={() => setColumnId(null)} />
      )}
      {saveOpen && draft.module && (
        <SaveDrawer
          isNew={!saved}
          isTemplate={!!isTemplate}
          initial={{ name: draft.name, description: draft.description, ownerUserId: draft.ownerUserId }}
          module={draft.module}
          users={users}
          me={me}
          scopeNote={scopeNote}
          onSave={save}
          onClose={() => { afterSave.current = null; setSaveOpen(false); }}
        />
      )}

      {host && (
        <ReportActionHost
          action={host}
          report={saved}
          source={host === 'emailNow' ? source : undefined}
          onClose={() => setHost(null)}
          onDone={() => setRunsKey((k) => k + 1)}
          runsRefreshKey={runsKey}
        />
      )}
      {fullOpen && <DownloadFullDrawer reportName={source.name} rowLimit={ROW_LIMIT} wasCutOff={!!run.result?.truncated} onConfirm={(f) => { setFullOpen(false); void startFullDownload(f); }} onClose={() => setFullOpen(false)} />}

      {modal?.kind === 'close' && (
        <ConfirmDialog title="Discard unsaved changes?" confirmLabel="Discard" destructive onConfirm={() => navigate(QR_ROUTES.scQueryReports)} onClose={() => setModal(null)}>
          <p>{saved ? `Your changes to "${saved.name}" haven't been saved.` : "This query isn't saved."} If you close now you'll lose them.</p>
        </ConfirmDialog>
      )}
      {modal?.kind === 'sql' && (
        <ConfirmDialog title="Switch to SQL mode?" confirmLabel="Switch to SQL" onConfirm={convertToSql} onClose={() => setModal(null)}>
          <p>The generated SQL is copied into the editor and the report becomes an SQL report.</p>
          <p>You can't switch back to Visual once you edit the SQL.</p>
        </ConfirmDialog>
      )}
      {modal?.kind === 'module' && (
        <ConfirmDialog title="Change the module?" confirmLabel="Change module" destructive onConfirm={() => { setDraft((d) => clearConfiguration(d, modal.module)); setConvertedFrom(null); clear(); setModal(null); }} onClose={() => setModal(null)}>
          <p>Changing the module clears the columns, filters and everything else you've set up.</p>
        </ConfirmDialog>
      )}
      {modal?.kind === 'delete' && saved && (
        <ConfirmDialog title="Delete report?" confirmLabel="Delete" destructive onConfirm={() => void remove()} onClose={() => setModal(null)}>
          <p>"{saved.name}" will be removed from the list. Its history stays in View History.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
