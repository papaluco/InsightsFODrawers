import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Download, Settings } from 'lucide-react';
import { exportInsightsPdf, type PdfSection } from '../../lib/insightsPdfExport';

// ─── Types ───────────────────────────────────────────────────────────────────

type PrintSection = PdfSection;

interface ISection {
  id: PrintSection;
  label: string;
}

const SECTIONS: ISection[] = [
  { id: 'kpi-cards',          label: 'KPI Summary Cards'       },
  { id: 'school-performance', label: 'School Performance Grid' },
  { id: 'performance-trends', label: 'Performance Trend Chart' },
];

const ALL_IDS = new Set<PrintSection>(SECTIONS.map(s => s.id));

// Right-column width shared between gear icon and checkboxes for vertical alignment
const RIGHT_COL = 'w-9';

interface IDownloadDropdownProps {
  darkMode?: boolean;
  exportMeta?: {
    schoolName?: string;
    dateRange?: string;
    userName?: string;
    trendKpiLabel?: string;
  };
}

function getSelectionSummary(selected: Set<PrintSection>): string {
  const hasCard  = selected.has('kpi-cards');
  const hasGrid  = selected.has('school-performance');
  const hasTrend = selected.has('performance-trends');

  if (selected.size === 0)               return 'NONE SELECTED';
  if (selected.size === 3)               return 'ALL';
  if (hasCard  && hasTrend && !hasGrid)  return 'CARD AND TREND';
  if (hasCard  && hasGrid  && !hasTrend) return 'CARD AND GRID';
  if (hasGrid  && hasTrend && !hasCard)  return 'GRID AND TREND';
  if (hasCard  && !hasGrid && !hasTrend) return 'CARD ONLY';
  if (hasGrid  && !hasCard && !hasTrend) return 'GRID ONLY';
  if (hasTrend && !hasCard && !hasGrid)  return 'CHART ONLY';
  return 'CUSTOM';
}

// ─── Sub-components ───────────────────────────────────────────────────────────

const Spinner: React.FC = () => (
  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

interface ICheckboxCellProps {
  checked: boolean;
  darkMode: boolean;
}

const CheckboxCell: React.FC<ICheckboxCellProps> = ({ checked, darkMode }) => (
  <div
    className={`w-[18px] h-[18px] rounded-[5px] border-2 flex items-center justify-center flex-shrink-0
      transition-all duration-150
      ${checked
        ? 'bg-indigo-600 border-indigo-600'
        : darkMode ? 'border-gray-500 bg-gray-700' : 'border-gray-300 bg-white'
      }`}
  >
    {checked && (
      <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 10 10" fill="none" aria-hidden="true">
        <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )}
  </div>
);
CheckboxCell.displayName = 'CheckboxCell';

interface IOptionRowProps {
  section: ISection;
  checked: boolean;
  darkMode: boolean;
  onChange: (id: PrintSection) => void;
}

const OptionRow: React.FC<IOptionRowProps> = React.memo(({ section, checked, darkMode, onChange }) => (
  <label
    className={`flex items-center justify-between px-4 py-2.5 cursor-pointer select-none transition-colors
      ${darkMode ? 'hover:bg-gray-700/60' : 'hover:bg-indigo-50/70'}`}
  >
    <span className={`text-[13px] font-medium leading-none
      ${darkMode ? 'text-gray-200' : 'text-gray-700'}`}
    >
      {section.label}
    </span>

    {/* Right: checkbox — same column width as gear button above */}
    <div className={`${RIGHT_COL} flex justify-center`}>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={() => onChange(section.id)}
        aria-label={section.label}
      />
      <CheckboxCell checked={checked} darkMode={darkMode} />
    </div>
  </label>
));
OptionRow.displayName = 'OptionRow';

// ─── Main component ───────────────────────────────────────────────────────────

/**
 * @Component DownloadDropdown
 * @parent DashboardHeader
 *
 * Step 1: clicking the trigger opens the "DASHBOARD REPORTS" popup.
 * Step 2: clicking the gear icon reveals section checkboxes.
 * Clicking "Download Visualization" generates a multi-page PDF via
 * jsPDF + html2canvas — no browser print dialog, no page redirect.
 */
const DownloadDropdown: React.FC<IDownloadDropdownProps> = React.memo(({ darkMode = false, exportMeta }) => {
  const [isPanelOpen, setIsPanelOpen]     = useState(false);
  const [panelVisible, setPanelVisible]   = useState(false);
  const [optionsOpen, setOptionsOpen]     = useState(false);
  const [selected, setSelected]           = useState<Set<PrintSection>>(new Set(ALL_IDS));
  const [isDownloading, setIsDownloading] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const dm = darkMode;

  const summary      = useMemo(() => getSelectionSummary(selected), [selected]);
  const noneSelected = selected.size === 0;

  // ── Panel open / close animation ──────────────────────────────────────────
  useEffect(() => {
    if (isPanelOpen) requestAnimationFrame(() => setPanelVisible(true));
    else {
      setPanelVisible(false);
      setOptionsOpen(false);
    }
  }, [isPanelOpen]);

  // ── Close on outside click ────────────────────────────────────────────────
  useEffect(() => {
    if (!isPanelOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node))
        setIsPanelOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [isPanelOpen]);

  // ── Close on Escape ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!isPanelOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsPanelOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isPanelOpen]);

  // ── Download — generate PDF via jsPDF + html2canvas ─────────────────────
  const handleDownload = useCallback(async () => {
    if (noneSelected || isDownloading) return;
    setIsDownloading(true);
    setIsPanelOpen(false);
    try {
      await exportInsightsPdf({
        sections:      selected,
        schoolName:    exportMeta?.schoolName,
        dateRange:     exportMeta?.dateRange,
        userName:      exportMeta?.userName,
        trendKpiLabel: exportMeta?.trendKpiLabel,
      });
    } finally {
      setTimeout(() => setIsDownloading(false), 600);
    }
  }, [selected, noneSelected, isDownloading, exportMeta]);

  const toggleSection = useCallback((id: PrintSection) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, []);

  // ── Derived classes ───────────────────────────────────────────────────────
  const summaryColor = noneSelected
    ? dm ? 'text-[#94A3FF]' : 'text-[#8B9CFF]'
    : dm ? 'text-indigo-300' : 'text-indigo-600';

  const panelCls = [
    'absolute right-0 mt-2 w-72 rounded-2xl z-50 overflow-hidden',
    'shadow-[0_8px_30px_rgba(0,0,0,0.12)] border',
    'transition-all duration-200 ease-out origin-top-right',
    panelVisible
      ? 'opacity-100 scale-100 translate-y-0'
      : 'opacity-0 scale-95 -translate-y-1 pointer-events-none',
    dm ? 'bg-gray-800 border-gray-700/80' : 'bg-white border-gray-200/80',
  ].join(' ');

  const gearBoxCls = [
    `${RIGHT_COL} h-9 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors`,
    optionsOpen
      ? dm ? 'bg-indigo-800/80 text-indigo-200' : 'bg-indigo-200/80 text-indigo-700'
      : dm
        ? 'bg-indigo-900/50 text-indigo-300 hover:bg-indigo-800/60'
        : 'bg-[#EEE9FF] text-indigo-600 hover:bg-[#E4DEFF]',
  ].join(' ');

  return (
    <div ref={containerRef} className="relative">

      {/* ── Trigger ─────────────────────────────────────────────────────── */}
      <button
        type="button"
        onClick={() => setIsPanelOpen(o => !o)}
        disabled={isDownloading}
        className={[
          'p-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
          isPanelOpen
            ? dm ? 'bg-indigo-900/80 text-indigo-300' : 'bg-indigo-50 text-indigo-600'
            : dm ? 'bg-gray-800 text-gray-300 hover:bg-gray-700' : 'bg-white text-gray-700 hover:bg-gray-50',
        ].join(' ')}
        title="Download visualization"
        aria-label="Download visualization"
        aria-expanded={isPanelOpen}
        aria-haspopup="dialog"
      >
        {isDownloading ? <Spinner /> : <Download className="w-5 h-5" aria-hidden="true" />}
      </button>

      {/* ── Popup panel ─────────────────────────────────────────────────── */}
      <div className={panelCls} role="dialog" aria-label="Dashboard Reports">

        <div className="px-4 pt-3.5 pb-2.5">
          <p className={`text-[11px] font-bold tracking-[0.14em] uppercase
            ${dm ? 'text-gray-400' : 'text-gray-400'}`}
          >
            Dashboard Reports
          </p>
        </div>

        <div className={`mx-4 border-t ${dm ? 'border-gray-700' : 'border-gray-100'}`} />

        {/* ── Primary action row ───────────────────────────────────────── */}
        <div className="flex items-center gap-3 px-4 py-3">

          <button
            type="button"
            onClick={handleDownload}
            disabled={noneSelected || isDownloading}
            className={[
              'flex items-center gap-2 flex-1 text-left transition-opacity',
              noneSelected || isDownloading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
            ].join(' ')}
            aria-label={noneSelected
              ? 'Select at least one section to download'
              : `Download Dashboard Visualization PDF — ${summary}`}
          >
            {isDownloading
              ? <Spinner />
              : <Download className={`w-5 h-5 flex-shrink-0 ${dm ? 'text-gray-300' : 'text-gray-500'}`} aria-hidden="true" />
            }
            <div>
              <p className={`text-[14px] font-semibold leading-snug
                ${dm ? 'text-gray-100' : 'text-gray-800'}`}
              >
                Download Visualization{' '}
                <span className={`font-medium text-[13px] ${dm ? 'text-gray-500' : 'text-gray-400'}`}>
                  (.PDF)
                </span>
              </p>
              <p className={`text-[11px] font-bold tracking-[0.1em] uppercase mt-1 leading-none ${summaryColor}`}>
                {isDownloading ? 'PREPARING…' : summary}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setOptionsOpen(o => !o)}
            className={gearBoxCls}
            title="Configure export sections"
            aria-label="Toggle section options"
            aria-expanded={optionsOpen}
          >
            <Settings
              className={`w-4 h-4 transition-transform duration-300 ${optionsOpen ? 'rotate-90' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* ── Options section (gear-toggled) ───────────────────────────── */}
        <div
          className={[
            'overflow-hidden transition-all duration-200 ease-in-out',
            optionsOpen ? 'max-h-52 opacity-100' : 'max-h-0 opacity-0',
          ].join(' ')}
          style={{ transitionProperty: 'max-height, opacity' }}
        >
          <div className={`mx-3 mb-3 rounded-xl overflow-hidden border
            ${dm
              ? 'bg-gray-700/30 border-gray-700/60'
              : 'bg-[#F7F5FF] border-[#E8E3FF]'
            }`}
          >
            {SECTIONS.map((section, idx) => (
              <React.Fragment key={section.id}>
                {idx > 0 && (
                  <div className={`mx-4 border-t ${dm ? 'border-gray-700/50' : 'border-[#EAE6FF]'}`} />
                )}
                <OptionRow
                  section={section}
                  checked={selected.has(section.id)}
                  darkMode={dm}
                  onChange={toggleSection}
                />
              </React.Fragment>
            ))}
          </div>

          
        </div>

        <div className="pb-1" />
      </div>
    </div>
  );
});

DownloadDropdown.displayName = 'DownloadDropdown';

export default DownloadDropdown;
