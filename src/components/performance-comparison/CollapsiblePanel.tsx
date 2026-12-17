import React, { useId } from "react";
import { ChevronRight } from "lucide-react";

interface CollapsiblePanelProps {
  title: string;
  /** Element right after the title (e.g. an info icon). Always shown; never toggles the panel. */
  titleAddon?: React.ReactNode;
  isExpanded: boolean;
  onToggle: () => void;
  /** Title-row controls, shown only while expanded (NXT-77202). */
  actions?: React.ReactNode;
  darkMode: boolean;
  children: React.ReactNode;
}

/**
 * Performance Comparison section card (NXT-77202): collapsible from the chevron on its title,
 * expanded by default by the caller, with title-row actions hidden while collapsed.
 */
export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  title,
  titleAddon,
  isExpanded,
  onToggle,
  actions,
  darkMode,
  children,
}) => {
  const contentId = useId();

  return (
    <section
      aria-label={title}
      className={`rounded-xl border shadow-sm p-4 sm:p-5 ${
        darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isExpanded}
            aria-controls={isExpanded ? contentId : undefined}
            className="flex items-center gap-2 rounded outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
          >
            <h3 className={`text-lg font-semibold ${darkMode ? "text-gray-100" : "text-gray-900"}`}>
              {title}
            </h3>
            <ChevronRight
              className={`w-5 h-5 shrink-0 transition-transform duration-200 ${
                isExpanded ? "rotate-90" : ""
              } ${darkMode ? "text-gray-400" : "text-gray-500"}`}
            />
          </button>
          {titleAddon}
        </div>
        {isExpanded && actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>

      {isExpanded && (
        <div id={contentId} className="mt-4">
          {children}
        </div>
      )}
    </section>
  );
};
