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
  gridClassName = 'grid grid-cols-1 md:grid-cols-4 gap-6',
  icon,
  subtitle,
}: {
  title?: string;
  isOpen: boolean;
  onToggle: () => void;
  children: ReactNode;
  canReset?: boolean;
  onReset?: () => void;
  /** Layout of the fields. Defaults to four columns from md up; Goals uses two columns until lg. */
  gridClassName?: string;
  /** Header icon in place of the funnel (Goals' Summary card). */
  icon?: ReactNode;
  /** Muted text after the title, e.g. "SY 2026–27 · as of Dec 9" (Goals' Summary card). */
  subtitle?: ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-left">
          {icon ?? <FilterIcon size={18} className="text-slate-500" />}
          {/* leading-6 leaves room under the capitals at any zoom or display scaling (Goals review: clipped title). */}
          <span className="text-sm font-bold leading-6 text-slate-800 uppercase tracking-wider">{title}</span>
          {subtitle && <span className="text-sm font-normal leading-6 normal-case tracking-normal text-gray-500">{subtitle}</span>}
        </div>
        {isOpen ? <ChevronUpIcon size={20} className="text-gray-400" /> : <ChevronDownIcon size={20} className="text-gray-400" />}
      </button>

      {isOpen && (
        <div className="p-6 border-t border-gray-100 bg-white">
          <div className={gridClassName}>{children}</div>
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
