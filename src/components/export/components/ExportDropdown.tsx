import React, { useState, useRef, useEffect } from 'react';
import { Download, FileText, Sheet, Loader2 } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import { useKpiExport, type KpiExportContextInput } from '../hooks/useKpiExport';
import type { ICSVData } from '../contracts/ExportContracts';

interface ExportDropdownProps {
  context: KpiExportContextInput;
  rawData: unknown;
  disabled?: boolean;
}

// ─── Section header ───────────────────────────────────────────────────────────

const SectionLabel: React.FC<{ label: string; withTopBorder?: boolean }> = ({ label, withTopBorder }) => (
  <div className={`px-4 py-2 bg-slate-50 ${withTopBorder ? 'mt-1 border-t border-slate-100' : 'mt-1'} border-b border-slate-100`}>
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
  </div>
);

// ─── Export option row ────────────────────────────────────────────────────────

interface ExportItemProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtext: string;
  loading?: boolean;
  loadingLabel?: string;
  onClick: () => void;
}

const ExportItem: React.FC<ExportItemProps> = ({ icon, iconBg, title, subtext, loading, loadingLabel, onClick }) => (
  <button
    type="button"
    disabled={loading}
    onClick={onClick}
    className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-indigo-50 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
  >
    <div className={`p-2 rounded-lg flex-shrink-0 ${iconBg}`}>
      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : icon}
    </div>
    <div className="min-w-0">
      <p className="text-sm font-medium text-gray-800 leading-snug">
        {loading ? loadingLabel : title}
      </p>
      <p className="text-[11px] text-gray-400 mt-1 leading-tight">{subtext}</p>
    </div>
  </button>
);

// ─── Main component ───────────────────────────────────────────────────────────

export const ExportDropdown: React.FC<ExportDropdownProps> = ({ context, rawData, disabled }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { darkMode } = useStore();
  const { isExportingPDF, exportingCSVIndex, isExporting, exportPDF, exportCSV, getCSVOptions } = useKpiExport(context);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const noData     = !rawData;
  const isDisabled = disabled || noData || isExporting;
  const csvOptions: ICSVData[] = noData ? [] : getCSVOptions(rawData);

  const triggerCls = `flex items-center justify-center px-3 py-1.5 rounded-full transition-all focus:outline-none group ${
    darkMode
      ? 'text-gray-400 hover:text-gray-200 hover:bg-gray-700'
      : 'text-gray-500 hover:bg-gray-100'
  } ${isDisabled ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer'}`;

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => !isDisabled && setOpen(o => !o)}
        className={triggerCls}
        title={noData ? 'No data to export' : 'Export'}
        aria-haspopup="true"
        aria-expanded={open}
      >
        {isExporting
          ? <Loader2 className="w-5 h-5 animate-spin" />
          : <Download className={`w-5 h-5 transition-colors ${darkMode ? '' : 'group-hover:text-indigo-600'}`} />
        }
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl ring-1 ring-black ring-opacity-5 z-[100] overflow-hidden"
        >
          {/* Panel header */}
          <div className="bg-slate-50 px-4 py-2 border-b border-slate-100">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Available Exports
            </p>
          </div>

          {/* Visual Report — PDF always available */}
          <SectionLabel label="Visual Report" />
          <ExportItem
            icon={<FileText className="w-4 h-4 text-indigo-500" />}
            iconBg="bg-indigo-50"
            title="Drawer Visualization (.pdf)"
            subtext="Download a PDF of this drawer"
            loading={isExportingPDF}
            loadingLabel="Generating PDF…"
            onClick={() => { setOpen(false); exportPDF(rawData); }}
          />

          {/* Data Exports — one item per CSV table */}
          {csvOptions.length > 0 && (
            <>
              <SectionLabel label="Data Exports" withTopBorder />
              {csvOptions.map((csv, i) => (
                <ExportItem
                  key={csv.fileName}
                  icon={<Sheet className="w-4 h-4 text-green-500" />}
                  iconBg="bg-green-50"
                  title={csv.label}
                  subtext="Download grid data as seen"
                  loading={exportingCSVIndex === i}
                  loadingLabel="Generating CSV…"
                  onClick={() => { setOpen(false); exportCSV(csv, i); }}
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};
