// Q1. Open panel (brief): a side panel opened from "Open" in the header. Search (Query Reports by name), the unsaved draft with
// Discard, Starred, Recent, and CyberSoft templates by module (loading a template opens it unsaved; Save makes the person's own
// copy). Insights look.

import { useEffect, useMemo, useState } from 'react';
import { FileText, LayoutTemplate, Search, Trash2 } from 'lucide-react';
import { currentUser } from '../access/access';
import { MODULE_LABEL, formatDateTime } from '../sc/listModel';
import { ScDrawer } from '../sc/ui/ScDrawer';
import { listReports, listTemplates, listRecentRuns, type RecentRun, type SavedReport } from '../service/reportsService';
import { useViewer } from '../store/prototypeStore';
import type { StoredDraft } from '../workspace/draftStore';
import { ConfirmDialog } from '../../onboarding/components/ui/primitives';
import { inputCls } from './panelUi';

interface Props {
  draft: StoredDraft | null;
  timeZone: string;
  onOpenReport: (id: string) => void;
  onOpenTemplate: (template: SavedReport) => void;
  onOpenDraft: () => void;
  onDiscardDraft: () => void;
  onClose: () => void;
}

function Row({ report, detail, onOpen, template }: { report: Pick<SavedReport, 'id' | 'name' | 'module'>; detail: string; onOpen: () => void; template?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
        {template ? <LayoutTemplate size={18} className="mt-0.5 shrink-0 text-violet-500" aria-hidden /> : <FileText size={18} className="mt-0.5 shrink-0 text-indigo-500" aria-hidden />}
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-medium text-slate-900">{report.name}</span>
          <span className="block truncate text-[12px] text-slate-500">{MODULE_LABEL[report.module]} · {detail}</span>
        </span>
      </button>
    </li>
  );
}

const Group = ({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) => (
  <section aria-label={title} className="space-y-1">
    <h3 className="flex items-center gap-2 px-3 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">{title}{count !== undefined && <span className="rounded-full bg-slate-100 px-1.5 text-[11px] text-slate-600">{count}</span>}</h3>
    {children}
  </section>
);

export function OpenPanel({ draft, timeZone, onOpenReport, onOpenTemplate, onOpenDraft, onDiscardDraft, onClose }: Props) {
  const viewer = useViewer();
  const me = currentUser(viewer);
  const [query, setQuery] = useState('');
  const [reports, setReports] = useState<SavedReport[] | null>(null);
  const [templates, setTemplates] = useState<SavedReport[]>([]);
  const [runs, setRuns] = useState<RecentRun[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([listReports(viewer), listTemplates(viewer), listRecentRuns(viewer)]).then(
      ([r, t, x]) => alive && (setReports(r), setTemplates(t.filter((y) => y.templateStatus === 'Published' || y.canEdit)), setRuns(x)),
      (e) => alive && setError((e as Error).message),
    );
    return () => { alive = false; };
  }, [viewer]);

  const q = query.trim().toLowerCase();
  // Prompt 4 item 25: search covers every Query Report the user can see and every template they can open.
  const matches = useMemo(() => (q && reports ? reports.filter((r) => r.name.toLowerCase().includes(q)) : []), [q, reports]);
  const templateMatches = useMemo(() => (q ? templates.filter((t) => `${t.name} ${t.description ?? ''}`.toLowerCase().includes(q)) : []), [q, templates]);
  const starred = (reports ?? []).filter((r) => r.isFavorite);
  const recent = useMemo(() => {
    const byId = new Map((reports ?? []).map((r) => [r.id, r]));
    const mine = runs.filter((r) => r.runBy === me.name);
    const seen = new Set<string>();
    const out: Array<{ report: SavedReport; at: string }> = [];
    for (const r of [...mine, ...runs]) {
      const rep = byId.get(r.reportId);
      if (rep && !seen.has(rep.id)) { seen.add(rep.id); out.push({ report: rep, at: r.startedOn }); }
      if (out.length >= 6) break;
    }
    return out;
  }, [reports, runs, me.name]);
  const byModule = useMemo(() => {
    const g = new Map<string, SavedReport[]>();
    for (const t of templates) g.set(t.module, [...(g.get(t.module) ?? []), t]);
    return [...g.entries()];
  }, [templates]);

  return (
    <ScDrawer title="Open" subtitle="Pick a query to load" width="max-w-[480px]" onClose={onClose}>
      <div className="space-y-6">
        <label className="relative block">
          <span className="sr-only">Search Query Reports and templates</span>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden />
          <input type="search" className={`${inputCls} pl-9`} placeholder="Search Query Reports and templates" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        {error && <p role="alert" className="text-[13px] text-red-700">{error}</p>}

        {q ? (
          <>
            <Group title="Query Reports" count={matches.length}>
              {matches.length === 0 ? <p className="px-3 text-[13px] text-slate-600">No Query Report is named like "{query.trim()}".</p> : (
                <ul>{matches.map((r) => <Row key={r.id} report={r} detail={`Last run ${formatDateTime(r.lastRun, timeZone)}`} onOpen={() => onOpenReport(r.id)} />)}</ul>
              )}
            </Group>
            <Group title="Templates" count={templateMatches.length}>
              {templateMatches.length === 0 ? <p className="px-3 text-[13px] text-slate-600">No template matches.</p> : (
                <ul>{templateMatches.map((t) => <Row key={t.id} report={t} template detail={t.description ?? 'CyberSoft template'} onOpen={() => onOpenTemplate(t)} />)}</ul>
              )}
            </Group>
          </>
        ) : (
          <>
            {draft && (
              <Group title="Unsaved draft">
                <div className="flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <button type="button" onClick={onOpenDraft} className="min-w-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
                    <span className="block truncate text-[14px] font-semibold text-slate-900">{draft.draft.name.trim() || 'Untitled query'}</span>
                    <span className="block text-[12px] text-slate-600">Not saved · kept {formatDateTime(draft.savedAt, timeZone)}</span>
                  </button>
                  <button type="button" onClick={() => setConfirmDiscard(true)} className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[12px] font-semibold text-amber-900 hover:bg-amber-100"><Trash2 size={13} aria-hidden /> Discard</button>
                </div>
              </Group>
            )}
            <Group title="Starred" count={starred.length}>
              {!reports ? <p className="px-3 text-[13px] text-slate-600">Loading…</p> : starred.length === 0 ? <p className="px-3 text-[13px] text-slate-600">Star a Query Report to find it here.</p> : (
                <ul>{starred.map((r) => <Row key={r.id} report={r} detail={`Last run ${formatDateTime(r.lastRun, timeZone)}`} onOpen={() => onOpenReport(r.id)} />)}</ul>
              )}
            </Group>
            <Group title="Recent" count={recent.length}>
              {recent.length === 0 ? <p className="px-3 text-[13px] text-slate-600">Reports you run or edit appear here.</p> : (
                <ul>{recent.map(({ report, at }) => <Row key={report.id} report={report} detail={formatDateTime(at, timeZone)} onOpen={() => onOpenReport(report.id)} />)}</ul>
              )}
            </Group>
            <Group title="Templates">
              {byModule.length === 0 ? <p className="px-3 text-[13px] text-slate-600">No templates are published.</p> : byModule.map(([module, list]) => (
                <div key={module} className="space-y-1">
                  <p className="px-3 pt-1 text-[12px] font-semibold text-slate-700">{MODULE_LABEL[module as keyof typeof MODULE_LABEL] ?? module}</p>
                  <ul>
                    {list.map((t) => (
                      <li key={t.id}>
                        <button type="button" onClick={() => onOpenTemplate(t)} className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300">
                          <LayoutTemplate size={18} className="mt-0.5 shrink-0 text-violet-500" aria-hidden />
                          <span className="min-w-0">
                            <span className="block truncate text-[14px] font-medium text-slate-900">{t.name}</span>
                            <span className="block text-[12px] text-slate-500">{t.description ?? 'CyberSoft template'}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="px-3 pt-1 text-[12px] text-slate-500">A template opens unsaved. Save makes your own copy.</p>
            </Group>
          </>
        )}
      </div>
      {confirmDiscard && (
        <ConfirmDialog title="Discard the unsaved draft?" confirmLabel="Discard" destructive onConfirm={() => { setConfirmDiscard(false); onDiscardDraft(); }} onClose={() => setConfirmDiscard(false)}>
          <p>"{draft?.draft.name.trim() || 'Untitled query'}" hasn't been saved. If you discard it you can't get it back.</p>
        </ConfirmDialog>
      )}
    </ScDrawer>
  );
}
