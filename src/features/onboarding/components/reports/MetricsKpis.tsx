// "Key Metrics": collapsible KPI section, same pattern as the Usage KPI sections
// (Usage/app/AppUsageOverviewKPICards.tsx) using the shared FeedbackKPICard. Cards are display-only (not filters).
import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ClipboardList, Clock, PlayCircle, XCircle } from 'lucide-react';
import FeedbackKPICard from '../../../../components/Settings/Feedback/FeedbackKPICard';
import { TAB_TAILWIND } from '../../../../components/Usage/common/usageHelpers';
import type { Summary } from '../../domain/metrics';

function CollapseChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z" clipRule="evenodd" />
    </svg>
  );
}

export function MetricsKpis({ summary }: { summary: Summary }) {
  const [expanded, setExpanded] = useState(true);
  const avg = summary.averageDurationDays;
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)} className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors">
        <span className="text-sm font-semibold text-slate-700">Key Metrics</span>
        <CollapseChevron expanded={expanded} />
      </button>
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <div title="All onboarding records in this selection">
              <FeedbackKPICard label="Total" value={summary.total.toLocaleString()} icon={<ClipboardList size={20} />} colorClass={TAB_TAILWIND.Overview} />
            </div>
            <div title="Draft and Active records">
              <FeedbackKPICard label="Active" value={summary.active.toLocaleString()} icon={<PlayCircle size={20} />} colorClass={TAB_TAILWIND.Sessions} />
            </div>
            <div title="Includes Closed records that were completed">
              <FeedbackKPICard label="Completed" value={summary.completed.toLocaleString()} icon={<CheckCircle2 size={20} />} colorClass={TAB_TAILWIND.Users} />
            </div>
            <FeedbackKPICard label="Cancelled" value={summary.cancelled.toLocaleString()} icon={<XCircle size={20} />} colorClass={TAB_TAILWIND.Events} />
            <div title="Open records with failed configuration or Data Exchange work">
              <FeedbackKPICard label="Failed / Incomplete" value={summary.incompleteOrFailed.toLocaleString()} icon={<AlertTriangle size={20} />} colorClass={TAB_TAILWIND.Errors} />
            </div>
            <div title={avg === null ? 'No completed implementations in this selection' : 'Average days from creation to completion, completed implementations only'}>
              <FeedbackKPICard label="Avg Completion" value={avg === null ? '—' : `${avg} days`} icon={<Clock size={20} />} colorClass={TAB_TAILWIND.Timing} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
