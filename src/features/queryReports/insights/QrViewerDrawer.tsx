// Reports Directory, "Run Now" for a Query Report (Prompt 3, step 7): a results drawer with the report's parameters, the results
// as Table | Chart | Pivot (each following the district's Queriosity switch) plus the report's saved views, and the export options.
// A report with a saved chart opens on it ("Run Now of a QR report with its chart view"). Same engine and same drawing code as
// the Queriosity query page; this is the read-only way to run a saved report.

import { formatDateTimeUS } from '../engine/dateFormat';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { ActionMenuItem } from '../../goals/components/ActionMenu';
import { currentUser, queryContextFor, isCyberSoft } from '../access/access';
import { DEMO_DISTRICTS } from '../access/personas';
import { demoNow } from '../engine/demoClock';
import { hasStudentPii } from '../engine/pii';
import { stripPiiFields } from '../workspace/recipients';
import { pivotToExportTable } from '../workspace/widgetData';
import { buildExportTable, exportFileName, FORMAT_INFO, FORMAT_LABEL, toXlsx, type ExportFormat } from '../engine/files';
import { DEFAULT_TEMPLATE_HTML, parametersUsedText, renderPdfChrome } from '../engine/pdfTemplate';
import { newWidget, suggestChart, type WidgetDef } from '../engine/widget';
import { getPdfSettings, type PdfSettings } from '../service/distributionService';
import { getReport, type SavedReport } from '../service/reportsService';
import { ScDrawer } from '../sc/ui/ScDrawer';
import { ResultsPanel } from '../sc/workspace/ResultsPanel';
import { ParametersBar } from '../sc/workspace/ParametersBar';
import { deliveryDeps } from '../sc/export/deliveryDeps';
import { useQueriositySettings, useViewer } from '../store/prototypeStore';
import { columnFormats, makeFileBytes } from '../workspace/deliver';
import { compileDraft, draftFromReport, effectiveParameters, generatedTsql, reconcileInputs, resolveDraftParameters } from '../workspace/draft';
import { downloadBytes } from '../workspace/fileStore';
import { loadSiteChoices, useDictionary, useRunner, type SiteChoice } from '../workspace/hooks';
import { printSettings, visibleViews } from '../workspace/views';
import type { ParameterInput } from '../engine/parameters';
import { canExportChart, chartPicture } from './chartExport';
import { ChartTab, PivotTab, type WidgetEnv } from './WidgetTabs';
import { reportRegionIds } from '../workspace/dueSchedules';

interface Props {
  reportId: string;
  reportName: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  onToast: (message: string, tone?: 'info' | 'success') => void;
}

export function QrViewerDrawer({ reportId, reportName, onClose, onEdit, onToast }: Props) {
  const viewer = useViewer();
  const switches = useQueriositySettings();
  const { dict, calendars, error: dictError } = useDictionary();
  const [report, setReport] = useState<SavedReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getReport(viewer, reportId).then((r) => alive && setReport(r), (e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [viewer, reportId]);

  return (
    <ScDrawer title={report?.name ?? reportName} subtitle="Run Now: parameters, results and export" width="max-w-[1280px]" onClose={onClose}>
      {error || dictError ? <p role="alert" className="text-red-700">{error ?? dictError}</p>
        : !report || !dict ? <p className="flex items-center gap-2 text-slate-600"><Loader2 size={16} className="animate-spin" aria-hidden /> Loading…</p>
        : <Viewer report={report} dict={dict} calendars={calendars} switches={switches} onEdit={onEdit} onToast={onToast} />}
    </ScDrawer>
  );
}

function Viewer({ report, dict, calendars, switches, onEdit, onToast }: {
  report: SavedReport;
  dict: NonNullable<ReturnType<typeof useDictionary>['dict']>;
  calendars: ReturnType<typeof useDictionary>['calendars'];
  switches: ReturnType<typeof useQueriositySettings>;
  onEdit: (id: string) => void;
  onToast: Props['onToast'];
}) {
  const viewer = useViewer();
  const cyber = isCyberSoft(viewer);
  const draft = useMemo(() => draftFromReport(report, viewer.regionId), [report, viewer.regionId]);
  const regionIds = useMemo(() => (cyber ? reportRegionIds(report, viewer.regionId) : [viewer.regionId]), [cyber, report, viewer.regionId]);
  const regionId = regionIds[0];
  const timeZone = DEMO_DISTRICTS.find((d) => d.regionId === viewer.regionId)?.timeZone ?? 'America/Chicago';
  const calendar = useMemo(() => calendars.find((c) => c.regionId === regionId) ?? { regionId, timeZone, schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] }, [calendars, regionId, timeZone]);
  const defs = useMemo(() => effectiveParameters(draft), [draft]);
  const [inputs, setInputs] = useState<Record<string, ParameterInput>>(() => reconcileInputs(defs, {}));
  const now = useMemo(() => demoNow(), []);
  const resolved = useMemo(() => resolveDraftParameters(draft, inputs, calendar, now), [draft, inputs, calendar, now]);
  const ctx = useMemo(() => ({ ...queryContextFor(viewer, now, regionIds), parameters: resolved.values }), [viewer, now, regionIds, resolved.values]);
  // Widgets over PII without PII access follow the distribution rule (Prompt 3b answers): PII columns are left out of the table
  // and the views; a view that needs one says so. An SQL report can't have its PII columns left out, so its views say so too.
  const piiPlan = useMemo(() => {
    if (viewer.piiViewer) return { runDraft: draft, withheld: [] as string[] | 'all' };
    const full = compileDraft(draft, dict, { ...ctx, piiViewer: true });
    if (!full.ok || !full.containsPii) return { runDraft: draft, withheld: [] as string[] | 'all' };
    if (draft.mode !== 'Visual' || !('fieldLabels' in full)) return { runDraft: draft, withheld: 'all' as const };
    const labels = new Set(full.outputs.filter((o) => o.pii).map((o) => o.name));
    return { runDraft: { ...draft, visual: stripPiiFields(draft.visual, full.fieldLabels, labels) }, withheld: [...labels] };
  }, [viewer.piiViewer, draft, dict, ctx]);
  const runDraft = piiPlan.runDraft;
  const missing = resolved.missing.map((m) => m.name);
  const [showMissing, setShowMissing] = useState(false);
  const [sites, setSites] = useState<SiteChoice[]>([]);
  const needsSites = defs.some((d) => d.type === 'site');
  useEffect(() => {
    if (needsSites) void loadSiteChoices(dict, { ...ctx, parameters: undefined }).then(setSites).catch(() => undefined);
  }, [needsSites, dict, ctx.audience, regionIds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const { state: run, execute, cancel } = useRunner(viewer, report.id);
  const doRun = useCallback(() => {
    if (missing.length) return setShowMissing(true);
    setShowMissing(false);
    void execute('run', () => ({ compiled: compileDraft(runDraft, dict, ctx), ctx }));
  }, [missing.length, execute, runDraft, dict, ctx]);
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    doRun();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tabs: Table, then Chart and Pivot (when their switches are on), then the report's saved views. A saved chart is the first
  // thing shown when there is one.
  // Queriosity off: Run Now still works and shows the Table only (3b answers); the saved views stay in the report, hidden.
  const q = switches.show_queriosity;
  const shown = visibleViews(draft.views, { product: 'insights', chartView: q && switches.chart_view, pivotView: q && switches.pivot_view });
  const savedWidgets = shown.filter((v) => v.type === 'widget');
  const tabs = [
    { id: 'table', label: 'Table' },
    ...(q && switches.chart_view ? [{ id: 'chart', label: 'Chart' }] : []),
    ...(q && switches.pivot_view ? [{ id: 'pivot', label: 'Pivot' }] : []),
    ...savedWidgets.map((v) => ({ id: v.id, label: v.name })),
  ];
  const defaultTab = tabs.find((t) => t.id === draft.defaultViewId)?.id ?? savedWidgets.find((v) => v.widget?.type !== 'pivot')?.id ?? 'table';
  const [tab, setTab] = useState(defaultTab);
  const activeTab = tabs.some((t) => t.id === tab) ? tab : 'table';

  const columns = useMemo(() => run.result?.columns ?? [], [run.result]);
  const columnsKey = columns.map((c) => `${c.name}:${c.type}`).join('|');
  const [chartWidget, setChartWidget] = useState<WidgetDef | null>(null);
  const [pivotWidget, setPivotWidget] = useState<WidgetDef | null>(null);
  const suggestion = useMemo(() => (columns.length ? suggestChart(columns, run.result?.rowCount ?? 0) : null), [columnsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!columns.length || !suggestion) return;
    setChartWidget(newWidget(suggestion.type, suggestion.mapping, ''));
    const cats = columns.filter((c) => !/^(integer|smallint|bigint|numeric|double|real|decimal|timestamp|date)/i.test(c.type));
    setPivotWidget(newWidget('pivot', { pivot: { rows: [(cats[0] ?? columns[0]).name], columns: cats[1]?.name ?? null, values: { aggregate: 'COUNT', label: 'Rows' }, totals: true } }, ''));
  }, [columnsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const reportTsql = runDraft.mode === 'Visual' ? generatedTsql(runDraft, dict, ctx).tsql : runDraft.sqlText.trim() || null;
  const chartRef = useRef<HTMLDivElement>(null);
  const [viewRows, setViewRows] = useState<number | null>(null);
  const [pivotExport, setPivotExport] = useState<Parameters<NonNullable<WidgetEnv['onPivot']>>[0]>(null);
  const env: WidgetEnv = {
    onRowsUsed: setViewRows, onPivot: setPivotExport,
    dict, ctx, reportTsql, columns, timeZone, reports: [], canSaveView: false,
    withheld: piiPlan.withheld, saveBlockedReason: 'Open the report in Queriosity to add views.', onOpenReport: (id) => onEdit(id),
  };
  // Saved widgets are shown as saved; settings changes here are not kept (Edit opens Queriosity).
  const [overrides, setOverrides] = useState<Record<string, WidgetDef>>({});
  const view = draft.views.find((v) => v.id === activeTab && v.type === 'widget');
  const viewWidget = view?.widget ? overrides[view.id] ?? view.widget : null;

  // --- Export ---------------------------------------------------------------------------------------------------
  const [pdfSettings, setPdfSettings] = useState<PdfSettings | null>(null);
  useEffect(() => { void getPdfSettings(viewer).then(setPdfSettings).catch(() => undefined); }, [viewer]);
  const formats = useMemo(() => (run.compiled && 'fieldLabels' in run.compiled ? columnFormats(draft, run.compiled.fieldLabels) : {}), [draft, run.compiled]);
  const piiLabels = useMemo(() => new Set((run.compiled?.outputs ?? []).filter((o) => o.pii).map((o) => o.name)), [run.compiled]);
  const table = useMemo(() => (run.status === 'done' && run.kind === 'run' && run.result ? buildExportTable(run.result, formats, timeZone, piiLabels) : null), [run, formats, timeZone, piiLabels]);
  const districtName = DEMO_DISTRICTS.find((d) => d.regionId === regionId)?.name ?? `District ${regionId}`;
  const parametersUsed = parametersUsedText(defs.map((d) => ({ label: d.label, value: resolved.labels[d.name] ?? '' })));
  const chrome = useMemo(() => renderPdfChrome(pdfSettings?.templateHtml ?? DEFAULT_TEMPLATE_HTML, {
    title: pdfSettings?.title || districtName, subtitle: pdfSettings?.subtitle ?? '', reportName: report.name, parametersUsed,
    runDateTime: formatDateTimeUS(run.asOf ?? now, timeZone), containsPii: !!run.compiled?.containsPii, studentPii: hasStudentPii(run.compiled?.outputs ?? []),
  }), [pdfSettings, districtName, report.name, parametersUsed, run.asOf, run.compiled, timeZone, now]);
  const chartOpen = activeTab === 'chart' || (!!viewWidget && viewWidget.type !== 'pivot');
  const pivotOpen = activeTab === 'pivot' || viewWidget?.type === 'pivot';
  const items: Array<ActionMenuItem<string>> = [
    ...(pivotOpen && pivotExport ? [{ id: 'pivot-excel', label: 'Pivot as Excel' }] : []),
    ...(table ? [{ id: 'excel', label: FORMAT_LABEL.EXCEL }, { id: 'csv', label: FORMAT_LABEL.CSV }, { id: 'tab', label: FORMAT_LABEL['TAB-DELIMITED'] }, { id: 'pipe', label: FORMAT_LABEL['PIPED-DELIMITED'] }, { id: 'pdf', label: FORMAT_LABEL.PDF }] : []),
    ...(chartOpen ? [{ id: 'chart-png', label: 'Chart as image (PNG)' }, { id: 'chart-pdf', label: 'Chart as PDF' }] : []),
  ];
  const formatOf: Record<string, ExportFormat> = { excel: 'EXCEL', csv: 'CSV', tab: 'TAB-DELIMITED', pipe: 'PIPED-DELIMITED', pdf: 'PDF' };
  const exportAs = async (id: string) => {
    try {
      const at = demoNow();
      if (id === 'pivot-excel') {
        if (!pivotExport) return;
        const name = exportFileName({ reportName: `${pivotExport.title || report.name} pivot`, format: 'EXCEL', now: at });
        downloadBytes(name, FORMAT_INFO.EXCEL.mime, toXlsx(pivotToExportTable(pivotExport.data, pivotExport.format, pivotExport.valueLabel), 'Pivot', true));
        return onToast(`Downloaded ${name}.`, 'success');
      }
      if (id === 'chart-png' || id === 'chart-pdf') {
        const el = chartRef.current;
        if (!el || !canExportChart(el)) return onToast("There's no chart to export yet. A table view has no picture: export its data instead.");
        const pic = await chartPicture(el);
        const base = (el.dataset.chartTitle || report.name).replace(/[\\/:*?"<>|]/g, '').trim() || 'Chart';
        if (id === 'chart-png') downloadBytes(`${base} ${at.toISOString().slice(0, 10)}.png`, 'image/png', new Uint8Array(await pic.blob.arrayBuffer()));
        else downloadBytes(`${base} ${at.toISOString().slice(0, 10)}.pdf`, 'application/pdf', await (await import('../sc/export/renderChartPdf')).renderChartPdf(pic, chrome));
        return onToast('Downloaded the chart.', 'success');
      }
      const format = formatOf[id];
      if (!format || !table) return;
      const bytes = await makeFileBytes({ table, format, includeHeaders: true, reportName: report.name, formats, timeZone, now: at, parametersUsed, containsPii: !!run.compiled?.containsPii, studentPii: hasStudentPii(run.compiled?.outputs ?? []), districtName, print: printSettings(draft.views) }, deliveryDeps(viewer));
      const name = exportFileName({ reportName: report.name, format, now: at });
      downloadBytes(name, FORMAT_INFO[format].mime, bytes);
      onToast(`Downloaded ${name}.`, 'success');
    } catch (err) {
      onToast(`The file couldn't be made: ${(err as Error).message}`);
    }
  };

  const panel = activeTab === 'chart'
    ? (chartWidget ? <ChartTab ref={chartRef} env={env} widget={chartWidget} onWidget={setChartWidget} suggestion={suggestion} onSaveAsView={() => undefined} /> : <p className="p-6 text-slate-600">Run the report to set up a chart.</p>)
    : activeTab === 'pivot'
      ? (pivotWidget ? <PivotTab env={env} widget={pivotWidget} onWidget={setPivotWidget} onSaveAsView={() => undefined} /> : <p className="p-6 text-slate-600">Run the report to set up a pivot.</p>)
      : view && viewWidget
        ? (viewWidget.type === 'pivot'
          ? <PivotTab env={env} widget={viewWidget} onWidget={(w) => setOverrides((o) => ({ ...o, [view.id]: w }))} editingView={view.name} onSaveAsView={() => undefined} />
          : <ChartTab ref={chartRef} env={env} widget={viewWidget} onWidget={(w) => setOverrides((o) => ({ ...o, [view.id]: w }))} suggestion={null} editingView={view.name} onSaveAsView={() => undefined} />)
        : null;

  const me = currentUser(viewer);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-slate-600">
        <span>{report.description}</span>
        <span className="ml-auto">Running as {me.name}</span>
        <button type="button" onClick={() => onEdit(report.id)} className="font-semibold text-indigo-600 hover:underline">Open in Queriosity</button>
      </div>
      <ParametersBar defs={defs} inputs={inputs} labels={resolved.labels} missing={missing} showMissing={showMissing} sites={sites}
        onChange={(name, input) => setInputs((cur) => { const n = { ...cur }; if (input) n[name] = input; else delete n[name]; return n; })} />
      <div className="flex gap-2">
        {run.status === 'running' ? (
          <button type="button" onClick={cancel} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-[13px] font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
        ) : (
          <button type="button" onClick={doRun} className="rounded-lg bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-indigo-700">Run</button>
        )}
      </div>
      {Array.isArray(piiPlan.withheld) && piiPlan.withheld.length > 0 && (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">
          {piiPlan.withheld.length} {piiPlan.withheld.length === 1 ? 'column' : 'columns'} hidden: you don't have PII access.
        </p>
      )}
      {piiPlan.withheld === 'all' && (
        <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-900">This report uses PII columns and you don't have PII access, so it can't run for you.</p>
      )}
      <ResultsPanel
        run={run} formats={formats} timeZone={timeZone} viewSql={null} dict={dict} tables={[]} audience={{ audience: ctx.audience, piiViewer: ctx.piiViewer }}
        hasContent missingRequired={missing.length > 0} tabs={tabs} tab={activeTab} onTab={setTab} panel={panel} look="insights" viewRows={viewRows}
        exportItems={items} onExport={(id) => void exportAs(id)} onCopied={() => undefined}
      />
    </div>
  );
}
