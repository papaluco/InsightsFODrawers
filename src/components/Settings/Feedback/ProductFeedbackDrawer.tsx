import React, { useEffect, useMemo, useState } from 'react';
import { X, ThumbsUp, Database } from 'lucide-react';
import ProductFeedbackDashboard from './ProductFeedbackDashboard';
import SchoolieFeedbackChatDrawer from './SchoolieFeedbackChatDrawer';
import { FeedbackRecord } from '../../../types/feedbackTypes';
import { getAllFeedback } from '../../../services/feedbackService';
import { DashboardFilters, DEFAULT_FILTERS, applyFilters, getFilterChips } from './feedbackHelpers';
import { SchoolieIcon } from '../../Common/Icons';
import { ExportMenu } from '../../Downloading/ExportMenu/ExportMenu';
import { PDFDashExpButton } from '../../Downloading/PDFGen/PDFDashExpButton';
import { prepareFeedbackDashPDFData } from '../../Downloading/PDFGen/adapters/PDFFeedbackDashAdapter';
import { CSVFeedbackDashAdapter } from '../../Downloading/CSVGen/adapters/csvFeedbackDashAdapter';
import { CSVRenderer } from '../../Downloading/CSVGen/CSVRenderer';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  showAIAssistant?: boolean;
}

const ProductFeedbackDrawer: React.FC<Props> = ({ isOpen, onClose, showAIAssistant = true }) => {
  const [allData, setAllData] = useState<FeedbackRecord[]>([]);
  const [filters, setFilters] = useState<DashboardFilters>({ ...DEFAULT_FILTERS });
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Outer drawer Escape — only fires when chat is NOT open (chat Escape intercepts first)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isChatOpen) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isChatOpen, onClose]);

  useEffect(() => {
    if (isOpen) getAllFeedback().then(setAllData);
  }, [isOpen]);

  // Close chat and reset filter state when outer drawer closes
  useEffect(() => {
    if (!isOpen) {
      setIsChatOpen(false);
      setFilters({ ...DEFAULT_FILTERS });
    }
  }, [isOpen]);

  const filteredData = useMemo(() => applyFilters(allData, filters), [allData, filters]);

  // Exports match what's on screen: the filtered records, labelled with the active filters
  const filterChips = useMemo(() => getFilterChips(filters, allData), [filters, allData]);
  const pdfData = useMemo(() => prepareFeedbackDashPDFData(filteredData, filterChips), [filteredData, filterChips]);

  const handleCsvDownload = () => {
    CSVRenderer(CSVFeedbackDashAdapter(filteredData, filterChips.length > 0));
  };

  const handleRecordUpdated = (updated: FeedbackRecord) => {
    setAllData(prev => prev.map(r => (r.feedbackId === updated.feedbackId ? updated : r)));
  };

  return (
    <>
      <div className={`fixed inset-0 bg-white z-50 flex flex-col transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        {/* Header */}
        <div className="px-8 py-5 bg-white border-b border-gray-200 flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
              <ThumbsUp size={20} className="text-amber-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Product Feedback Dashboard</h2>
              <p className="text-xs text-gray-500">Helpful / not helpful ratings across the Insights dashboard, KPI details, Schoolie AI, and Reports</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <ExportMenu>
              <div className="px-4 py-1.5 bg-slate-50 border-b border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Visual Report</p>
              </div>
              <PDFDashExpButton data={pdfData} />
              <div className="px-4 py-1.5 bg-slate-50 border-y border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">Data Exports</p>
              </div>
              <div
                onClick={handleCsvDownload}
                className="flex items-center px-4 py-3 text-sm transition-colors cursor-pointer hover:bg-slate-50 group border-t border-slate-100 bg-slate-50/50"
              >
                <Database size={18} className="mr-3 text-slate-400 group-hover:text-blue-500 flex-shrink-0" />
                <div className="flex flex-col text-left">
                  <span className="font-bold text-slate-700">Raw Data (.csv)</span>
                  <span className="text-[10px] text-slate-400 italic">
                    {filterChips.length > 0 ? `${filteredData.length} records matching your filters` : 'Download all underlying data'}
                  </span>
                </div>
              </div>
            </ExportMenu>

            {showAIAssistant && (
              <button
                onClick={() => setIsChatOpen(true)}
                className="flex items-center px-3 py-1.5 text-gray-700 hover:text-indigo-600 transition-all group"
                title="Open Schoolie Analysis"
              >
                <SchoolieIcon size={52} />
              </button>
            )}

            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto bg-gray-50 px-8 py-6">
          {isOpen && (
            <ProductFeedbackDashboard
              allData={allData}
              filters={filters}
              onFiltersChange={setFilters}
              onRecordUpdated={handleRecordUpdated}
            />
          )}
        </div>
      </div>

      {/* Schoolie chat — renders above the main drawer */}
      <SchoolieFeedbackChatDrawer
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        filteredData={filteredData}
        filters={filters}
      />
    </>
  );
};

export default ProductFeedbackDrawer;
