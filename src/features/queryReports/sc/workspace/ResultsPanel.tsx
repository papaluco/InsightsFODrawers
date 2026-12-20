// Results (brief screen 3): tabs Table | Print, a status line (rows, run time, data as of, and the row-limit notice),
// View SQL (read-only, with Copy), the Export menu (Excel, CSV, delimited, PDF, Download full data), and the Table: sortable
// columns using the display names and formats. Blocked queries say which column or statement and why.

import { formatTimeUS } from '../../engine/dateFormat';
import { useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, Copy, Download, Loader2, ShieldAlert } from 'lucide-react';
import { ActionMenu, type ActionMenuItem } from '../../../goals/components/ActionMenu';
import type { ColumnFormat } from '../../engine/visual';
import type { RunState } from '../../workspace/hooks';
import { cellKind, formatCell, sortKey } from '../../workspace/format';

import { SqlEditor } from './SqlEditor';
import type { Dictionary, DictTable } from '../../engine/dictionary';
import type { PanelAudience } from '../../workspace/dataPanel';
import { ScButton } from '../ui/ScUi';

interface Props {
  run: RunState;
  /** Output label → format (Visual mode column settings). */
  formats: Record<string, ColumnFormat | undefined>;
  timeZone: string;
  /** The T-SQL View SQL shows (Visual mode); null hides the control. */
  viewSql: string | null;
  dict: Dictionary;
  tables: DictTable[];
  audience: PanelAudience;
  hasContent: boolean;
  missingRequired: boolean;
  /**
   * Tabs of the results (default Table | Print). Insights adds Chart, Pivot and one tab per saved view (Prompt 3). The workspace
   * owns which one is open and what each non-Table tab shows (`panel`); this component draws the Table tab itself.
   */
  tabs?: Array<{ id: string; label: string }>;
  tab?: string;
  onTab?: (id: string) => void;
  /** Content of the open tab when it is not Table (Print layout, a chart, a pivot, a saved view). */
  panel: ReactNode;
  /** Insights draws the results as a rounded slate card with indigo tabs; SchoolCafé keeps its purple, squared look. */
  look?: 'sc' | 'insights';
  /** Items of the Export menu; empty hides it until there is something to export. */
  exportItems: Array<ActionMenuItem<string>>;
  onExport: (id: string) => void;
  onCopied: () => void;
  /** Rows the open Chart, Pivot or saved view used (null while counting). The header shows this instead of the Table's count. */
  viewRows?: number | null;
}

const PAGE_SIZES = [25, 50, 100];
const DEFAULT_TABS = [{ id: 'table', label: 'Table' }, { id: 'print', label: 'Print' }];

export function ResultsPanel({ run, formats, timeZone, viewSql, dict, tables, audience, hasContent, missingRequired, tabs = DEFAULT_TABS, tab: tabProp, onTab, panel, look = 'sc', exportItems, onExport, onCopied, viewRows }: Props) {
  const [sort, setSort] = useState<{ col: string; dir: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(50);
  const [showSql, setShowSql] = useState(false);
  const [ownTab, setOwnTab] = useState('table');
  const tab = tabProp ?? ownTab;
  // Prompt 4 item 26: on a chart, pivot or saved view the header counts the rows that view used, with no Preview badge.
  const onView = tab !== 'table' && tab !== 'print';
  const setTab = onTab ?? setOwnTab;
  const insights = look === 'insights';

  // After a failed run the previous results stay on screen, dimmed, under the error (Prompt 3b item 6).
  const stale = run.status === 'error' && !!run.previous;
  const result = run.result ?? (stale ? run.previous : null);
  const cols = useMemo(() => (result?.columns ?? []).map((c) => ({ ...c, kind: cellKind(c.type) })), [result]);
  const rows = useMemo(() => {
    const list = result?.rows ?? [];
    if (!sort) return list;
    const kind = cols.find((c) => c.name === sort.col)?.kind ?? 'text';
    const dir = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = sortKey(a[sort.col], kind);
      const bv = sortKey(b[sort.col], kind);
      if (av === '' && bv !== '') return 1;
      if (bv === '' && av !== '') return -1;
      return (av < bv ? -1 : av > bv ? 1 : 0) * dir;
    });
  }, [result, cols, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const shown = rows.slice((Math.min(page, pages) - 1) * size, Math.min(page, pages) * size);

  const toggleSort = (name: string) => {
    setPage(1);
    setSort((s) => (s?.col === name ? (s.dir === 'asc' ? { col: name, dir: 'desc' } : null) : { col: name, dir: 'asc' }));
  };

  const isPreview = run.kind === 'preview';
  const cutOff = run.result?.truncated;

  return (
    <section aria-label="Results" className={insights ? 'rounded-xl border border-slate-200 bg-white shadow-sm' : 'rounded border border-gray-200 bg-white'}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-gray-200 px-4">
        <div role="tablist" aria-label="Results view" className="flex">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`results-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls="results-tabpanel"
              type="button"
              onClick={() => setTab(t.id)}
              className={insights
                ? `-mb-px border-b-2 px-4 py-3 text-[14px] font-semibold ${tab === t.id ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500 hover:text-indigo-600'}`
                : `-mb-px border-b-2 px-4 py-3 text-[14px] font-semibold uppercase tracking-wide ${tab === t.id ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-primary'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-x-4 gap-y-1 text-[13px] text-gray-700" aria-live="polite">
          {run.status === 'running' && <span className="flex items-center gap-1.5"><Loader2 size={14} className="animate-spin" aria-hidden /> {isPreview ? 'Updating preview…' : 'Running…'}</span>}
          {run.status === 'done' && result && (
            <>
              {onView ? (
                viewRows != null && <span className="font-semibold text-gray-900">{viewRows.toLocaleString()} {viewRows === 1 ? 'row' : 'rows'} used</span>
              ) : (
                <span className="font-semibold text-gray-900">{result.rowCount.toLocaleString()} {result.rowCount === 1 ? 'row' : 'rows'}</span>
              )}
              <span>{(run.elapsedMs / 1000).toFixed(1)} s</span>
              {run.asOf && <span>data as of {formatTimeUS(run.asOf, timeZone)}</span>}
              {isPreview && !onView && <span className="rounded bg-primary/10 px-2 py-0.5 text-[12px] font-semibold text-primary">Preview · first {result.rowLimit.toLocaleString()} rows at most</span>}
            </>
          )}
          {viewSql && <button type="button" onClick={() => setShowSql((s) => !s)} aria-expanded={showSql} className="font-semibold text-primary hover:underline">View SQL</button>}
          {exportItems.length > 0 ? (
            <ActionMenu
              items={exportItems}
              onSelect={onExport}
              label="Export"
              trigger={<><Download size={14} aria-hidden /> Export <ChevronDown size={14} aria-hidden /></>}
              triggerClassName="flex items-center gap-1 font-semibold text-primary hover:underline"
              menuWidth="w-60"
            />
          ) : (
            <button type="button" disabled title="Run the report to export it" className="flex items-center gap-1 font-semibold text-gray-400"><Download size={14} aria-hidden /> Export</button>
          )}
        </div>
      </div>

      {showSql && viewSql && (
        <div className="space-y-2 border-b border-gray-200 bg-gray-50/60 p-4">
          <div className="flex items-center justify-between">
            <p className="text-[13px] text-gray-700">The query this configuration generates (T-SQL). Read-only.</p>
            <ScButton variant="outline" onClick={() => void navigator.clipboard?.writeText(viewSql).then(onCopied)}><Copy size={14} aria-hidden /> Copy</ScButton>
          </div>
          <SqlEditor value={viewSql} readOnly diagnostics={[]} dict={dict} tables={tables} audience={audience} minHeight={120} ariaLabel="Generated SQL (read-only)" />
        </div>
      )}

      {cutOff && !isPreview && (
        <div role="status" className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[13px] text-amber-900">
          <AlertTriangle size={16} aria-hidden /> Showing the first {result!.rowLimit.toLocaleString()} rows. Use Download full data for everything.
        </div>
      )}

      {tab === 'table' && run.status === 'error' && (
        <div role="alert" className="m-4 rounded border border-red-200 bg-red-50 p-4">
          <p className="flex items-center gap-2 text-[14px] font-semibold text-red-900"><ShieldAlert size={18} aria-hidden /> This query can't run</p>
          <ul className="mt-2 list-disc space-y-1 pl-6 text-[14px] text-red-900">
            {run.errors.map((e, i) => <li key={i}>{e.message}</li>)}
          </ul>
        </div>
      )}

      {tab === 'table' && run.status === 'idle' && (
        <div className="px-4 py-14 text-center">
          <p className="text-[16px] font-semibold text-gray-900">{run.cancelled ? 'Run cancelled' : hasContent ? 'Ready to run' : 'Nothing to show yet'}</p>
          <p className="mx-auto mt-1 max-w-md text-[14px] text-gray-600">
            {run.cancelled ? 'Press Run to start again.'
              : !hasContent ? 'Pick a module, then check fields in the Data panel (or switch to SQL) to build a query. A preview of the first rows appears as you go.'
              : missingRequired ? 'Fill in the required parameters above, then press Run.'
              : 'Press Run to see the results.'}
          </p>
        </div>
      )}

      {tab !== 'table' && <div id="results-tabpanel" role="tabpanel" aria-labelledby={`results-tab-${tab}`} className={insights ? 'bg-slate-50/60 p-4' : ''}>{panel}</div>}

      {tab === 'table' && result && (run.status === 'done' || run.status === 'running' || stale) && (
        <div id="results-tabpanel" role="tabpanel" aria-labelledby="results-tab-table" className={stale ? 'opacity-45' : undefined} aria-label={stale ? 'Previous results, from before this run failed' : undefined}>
          {stale && <p className="px-4 pt-3 text-[12px] font-semibold uppercase tracking-wide text-gray-600">Previous results (before this run failed)</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr>
                  {cols.map((c) => {
                    const active = sort?.col === c.name;
                    return (
                      <th key={c.name} scope="col" aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={`border-b border-gray-200 bg-gray-50 px-4 py-3 text-[13px] font-bold text-gray-800 ${c.kind === 'number' ? 'text-right' : 'text-left'}`}>
                        <button type="button" onClick={() => toggleSort(c.name)} className={`flex items-center gap-1 hover:text-primary ${c.kind === 'number' ? 'ml-auto' : ''}`}>
                          {c.name}
                          {active && (sort!.dir === 'asc' ? <ArrowUp size={13} aria-hidden /> : <ArrowDown size={13} aria-hidden />)}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={i} className="odd:bg-white even:bg-gray-50/40">
                    {cols.map((c) => (
                      <td key={c.name} className={`border-b border-gray-100 px-4 py-2 text-[14px] text-gray-900 ${c.kind === 'number' ? 'text-right tabular-nums' : ''}`}>
                        {formatCell(r[c.name], c.kind, formats[c.name], timeZone)}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr><td colSpan={Math.max(1, cols.length)} className="px-4 py-10 text-center text-[14px] text-gray-600">No rows match.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {rows.length > 0 && (
            <div className="flex items-center justify-end gap-6 px-4 py-2.5 text-[13px] text-gray-700">
              <label className="flex items-center gap-2">Rows per page
                <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(1); }} className="rounded border border-gray-300 bg-white px-1.5 py-1">
                  {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
                </select>
              </label>
              <span>{(Math.min(page, pages) - 1) * size + 1}–{Math.min(rows.length, Math.min(page, pages) * size)} of {rows.length.toLocaleString()}</span>
              <div className="flex gap-1">
                <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page" className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-30">‹</button>
                <button type="button" disabled={page >= pages} onClick={() => setPage(page + 1)} aria-label="Next page" className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-30">›</button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
