// Collapsible "Filters" card, same structure and styling as the Reports filter section
// (InsightsReports/ReportFilters.tsx): funnel icon, uppercase header, chevron, padded body.
// (Class constants live in styles.ts.) Used by the Onboarding list and the Metrics page so both filter areas look and behave the same.
import type { ReactNode } from 'react';
import { ChevronDownIcon, ChevronUpIcon, FilterIcon } from '../../../../components/Common/Icons';

export function FilterCard({
  title = 'Filters',
  isOpen,
  onToggle,
  children,
  canReset = false,
  onReset,
}: {
  title?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  canReset?: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors focus:outline-none"
      >
        <div className="flex items-center gap-3">
          <FilterIcon size={18} className="text-slate-500" />
          <span className="text-sm font-bold text-slate-800 uppercase tracking-wider">{title}</span>
        </div>
        {isOpen ? <ChevronUpIcon size={20} className="text-gray-400" /> : <ChevronDownIcon size={20} className="text-gray-400" />}
      </button>

      {isOpen && (
        <div className="p-6 border-t border-gray-100 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">{children}</div>
          {canReset && onReset && (
            <div className="mt-4">
              <button type="button" className="text-sm font-semibold text-primary hover:underline" onClick={onReset}>Reset filters</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
