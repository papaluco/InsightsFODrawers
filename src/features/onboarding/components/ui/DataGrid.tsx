// Reusable grid for Onboarding reports. A generic version of the "standard" Usage grid
// (Usage/schoolie/SchoolieFeedbackGrid.tsx): title with the record count beside it, the shared download menu
// (ExportMenu + CSVExpButton, which exports the visible columns for ALL filtered rows), a column picker with
// show/hide and drag-to-reorder, search, sortable columns, and ReportPaging. Plug in columns and rows.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Inbox } from 'lucide-react';
import { AlertIcon, FilterIcon, SettingsIcon } from '../../../../components/Common/Icons';
import { CSVExpButton } from '../../../../components/Downloading/CSVGen/CSVExpButton';
import type { ICSVReportData } from '../../../../components/Downloading/CSVGen/CSVContract';
import { ExportMenu } from '../../../../components/Downloading/ExportMenu/ExportMenu';
import { ReportPaging } from '../../../../components/InsightsReports/ReportPaging';

export interface GridColumn<T> {
  key: string;
  label: string;
  /** Plain text for search, sorting (unless sortValue is given) and the CSV. */
  text: (row: T) => string;
  /** Optional richer cell. Defaults to the text. */
  render?: (row: T) => ReactNode;
  /** Use a number or sortable string when text does not sort correctly (durations, dates). */
  sortValue?: (row: T) => string | number;
  defaultVisible?: boolean;
  sortable?: boolean;
}

function CollapseChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z" clipRule="evenodd" />
    </svg>
  );
}

interface Props<T> {
  title: string;
  icon: ReactNode;
  rows: T[];
  rowKey: (row: T) => string;
  columns: GridColumn<T>[];
  defaultSort: { key: string; dir: 'asc' | 'desc' };
  csvFileName: string;
  csvTitle: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
}

export function DataGrid<T>({ title, icon, rows, rowKey, columns, defaultSort, csvFileName, csvTitle, searchPlaceholder = 'Search...', emptyMessage = 'No records found' }: Props<T>) {
  const allKeys = useMemo(() => columns.map((c) => c.key), [columns]);
  const byKey = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns]);

  const [expanded, setExpanded] = useState(true);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [visibleCols, setVisibleCols] = useState<string[]>(() => columns.filter((c) => c.defaultVisible !== false).map((c) => c.key));
  const [colOrder, setColOrder] = useState<string[]>(allKeys);
  const [showPicker, setShowPicker] = useState(false);
  const [dragged, setDragged] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setShowPicker(false);
    };
    if (showPicker) document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showPicker]);

  const orderedVisible = useMemo(() => colOrder.filter((k) => visibleCols.includes(k)).map((k) => byKey.get(k)!), [colOrder, visibleCols, byKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = q ? rows.filter((r) => columns.some((c) => c.text(r).toLowerCase().includes(q))) : rows;
    const col = byKey.get(sort.key);
    if (col) {
      const val = (r: T) => (col.sortValue ? col.sortValue(r) : col.text(r));
      list = [...list].sort((a, b) => {
        const x = val(a);
        const y = val(b);
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, search, sort, columns, byKey]);

  const paged = perPage === -1 ? filtered : filtered.slice((page - 1) * perPage, page * perPage);
  const hiddenCount = allKeys.length - visibleCols.length;

  const csvData = useMemo<ICSVReportData>(
    () => ({
      fileName: `${csvFileName}_${new Date().toISOString().slice(0, 10)}`,
      headers: orderedVisible.map((c) => c.label),
      rows: filtered.map((r) => orderedVisible.map((c) => c.text(r))),
    }),
    [filtered, orderedVisible, csvFileName],
  );

  const requestSort = (c: GridColumn<T>) => {
    if (c.sortable === false) return;
    setSort((prev) => ({ key: c.key, dir: prev.key === c.key && prev.dir === 'asc' ? 'desc' : 'asc' }));
  };
  const drop = (e: React.DragEvent, target: string) => {
    e.preventDefault();
    if (!dragged || dragged === target) return;
    setColOrder((prev) => {
      const next = [...prev];
      next.splice(next.indexOf(dragged), 1);
      next.splice(next.indexOf(target), 0, dragged);
      return next;
    });
    setDragged(null);
    setDragOver(null);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5">
        <button type="button" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded} className="flex items-center gap-2.5 hover:opacity-80">
          {icon}
          <span className="text-sm font-semibold text-slate-700">{title}</span>
          <span className="text-[11px] text-gray-400">{rows.length} {rows.length === 1 ? 'record' : 'records'}</span>
        </button>
        <div className="flex items-center gap-3">
          <ExportMenu title="Download">
            <div className="px-4 py-1.5 bg-slate-50 border-y border-slate-100">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Data Exports</p>
            </div>
            <CSVExpButton title={csvTitle} subtext="Download visible columns as seen" csvData={csvData} />
          </ExportMenu>

          <div className="relative" ref={pickerRef}>
            <button type="button" aria-label="Choose columns" aria-expanded={showPicker} onClick={() => setShowPicker((p) => !p)} className={`p-2 rounded-lg border transition-all ${showPicker ? 'bg-teal-50 border-teal-400 text-teal-600' : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'}`}>
              <SettingsIcon size={18} />
            </button>
            {showPicker && (
              <div className="absolute right-0 mt-2 w-60 bg-white border border-gray-200 shadow-xl rounded-xl z-50 p-4">
                <div className="flex justify-between items-center mb-1 px-1">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Columns</h3>
                  <button type="button" onClick={() => setVisibleCols(visibleCols.length === allKeys.length ? [] : [...allKeys])} className="text-[10px] font-bold text-teal-600 uppercase hover:underline">
                    {visibleCols.length === allKeys.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 px-1 mb-3">Drag to reorder</p>
                <div className="space-y-0.5 max-h-64 overflow-y-auto pr-1">
                  {colOrder.map((key) => (
                    <div
                      key={key}
                      draggable
                      onDragStart={(e) => { setDragged(key); e.dataTransfer.effectAllowed = 'move'; }}
                      onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (key !== dragged) setDragOver(key); }}
                      onDrop={(e) => drop(e, key)}
                      onDragEnd={() => { setDragged(null); setDragOver(null); }}
                      className={`flex items-center gap-2 px-2 py-2 rounded-lg transition-colors select-none ${dragged === key ? 'opacity-40 bg-teal-50' : 'hover:bg-slate-50'} ${dragOver === key && dragged !== key ? 'border-t-2 border-teal-400' : 'border-t-2 border-transparent'}`}
                    >
                      <GripVertical size={14} className="text-gray-300 cursor-grab flex-shrink-0" />
                      <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                        <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-teal-600 focus:ring-teal-500 flex-shrink-0" checked={visibleCols.includes(key)} onChange={() => setVisibleCols((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))} />
                        <span className="text-sm text-slate-600 font-medium truncate">{byKey.get(key)!.label}</span>
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="relative w-56">
            <FilterIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
            <input type="text" aria-label={searchPlaceholder} placeholder={searchPlaceholder} value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-200 focus:border-teal-400 outline-none" />
          </div>
          <button type="button" aria-label={expanded ? 'Collapse' : 'Expand'} onClick={() => setExpanded((e) => !e)}><CollapseChevron expanded={expanded} /></button>
        </div>
      </div>

      {expanded && (
        <>
          {hiddenCount > 0 && (
            <div className="px-5 py-2 border-t border-gray-100 flex items-center gap-2 text-amber-600">
              <AlertIcon size={14} className="text-amber-500" />
              <span className="text-[11px] font-semibold italic">Showing {visibleCols.length} of {allKeys.length} columns.</span>
            </div>
          )}
          <div className={`${hiddenCount > 0 ? '' : 'border-t border-gray-100'} overflow-x-auto`}>
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-gray-200">
                <tr>
                  {orderedVisible.map((c) => (
                    <th key={c.key} onClick={() => requestSort(c)} aria-sort={sort.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={`px-4 py-3 text-[11px] font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap select-none ${c.sortable === false ? '' : 'cursor-pointer hover:bg-gray-100'}`}>
                      <div className="flex items-center gap-1">
                        {c.label}
                        {c.sortable !== false && sort.key === c.key && (sort.dir === 'asc' ? <ChevronUp size={12} className="text-teal-500" /> : <ChevronDown size={12} className="text-teal-500" />)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paged.map((r) => (
                  <tr key={rowKey(r)} className="transition-colors hover:bg-slate-50">
                    {orderedVisible.map((c) => (
                      <td key={c.key} className="px-4 py-2.5 text-sm whitespace-nowrap">{c.render ? c.render(r) : <span className="text-slate-600">{c.text(r) || '—'}</span>}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {paged.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <Inbox size={32} className="mb-2 opacity-20" />
                <p className="text-sm">{emptyMessage}{search ? ' matching your search' : ''}.</p>
              </div>
            )}
          </div>
          <ReportPaging currentPage={page} totalItems={filtered.length} itemsPerPage={perPage} onPageChange={setPage} onItemsPerPageChange={(v) => { setPerPage(v); setPage(1); }} showAllOption />
        </>
      )}
    </div>
  );
}
