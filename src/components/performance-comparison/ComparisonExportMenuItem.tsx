import React from "react";

/**
 * A download item under the CopyMenu's "Available Exports" (NXT-77213), styled like
 * CSVExpButton. Shared by the KPI Comparison table and the Performance Trend menus.
 */
export const ExportMenuItem: React.FC<{ icon: React.ReactNode; title: string; subtext: string; onSelect: () => void }> = ({
  icon,
  title,
  subtext,
  onSelect,
}) => (
  <button
    type="button"
    onClick={onSelect}
    className="w-full flex items-center px-4 py-3 text-sm transition-colors group text-left text-slate-700 hover:bg-indigo-50 dark:text-gray-200 dark:hover:bg-gray-700"
  >
    <span className="mr-3 flex-shrink-0">{icon}</span>
    <span className="flex flex-col text-left min-w-0">
      <span className="font-bold whitespace-nowrap">{title}</span>
      <span className="text-[10px] text-slate-400 dark:text-gray-500">{subtext}</span>
    </span>
  </button>
);
