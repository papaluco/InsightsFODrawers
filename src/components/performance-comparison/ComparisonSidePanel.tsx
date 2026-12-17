import React from "react";
import { AlertCircle, Clock } from "lucide-react";
import { SchoolSelectorDropdown } from "../benchmark/SchoolSelectorDropdown";
import { TimeframeSelector, TimeframeValue } from "../dashboard/TimeframeSelector";
import type { DateFilterOption, Filters } from "../../types";
import { getPartialPeriodLabel } from "./comparisonTimeframes";
import type { ComparisonSideState } from "./useComparison";
import type { ComparisonSideDefinition } from "./useComparisonStore";

interface ComparisonSidePanelProps {
  /** Accessible name. Never "A"/"B", "left/right side" or "baseline" (NXT-77202). */
  ariaLabel: string;
  definition: ComparisonSideDefinition;
  side: ComparisonSideState;
  timeframeOptions: DateFilterOption[];
  onSitesChange: (sites: Filters | null) => void;
  onTimeframeChange: (timeframe: TimeframeValue) => void;
  darkMode: boolean;
}

/**
 * One comparison side: Site Scope + Timeframe, reusing the Insights site and timeframe
 * selectors, with the generated label and partial-period badge below them.
 */
export const ComparisonSidePanel: React.FC<ComparisonSidePanelProps> = ({
  ariaLabel,
  definition,
  side,
  timeframeOptions,
  onSitesChange,
  onTimeframeChange,
  darkMode,
}) => {
  const { context, isLoading, error } = side;
  const partialLabel = context ? getPartialPeriodLabel(context.timeframe) : null;
  const caption = `text-[10px] font-bold uppercase tracking-widest ${darkMode ? "text-gray-400" : "text-gray-500"}`;

  return (
    <section
      aria-label={ariaLabel}
      className={`min-w-0 rounded-lg border p-4 flex flex-col gap-4 ${
        darkMode ? "bg-gray-900/40 border-gray-700" : "bg-gray-50 border-gray-200"
      }`}
    >
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <span className={caption}>Sites</span>
          <SchoolSelectorDropdown
            value={definition.sites}
            onChange={onSitesChange}
            placeholder="Select sites"
            menuAlign="left"
            commitOnClose
          />
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <span className={caption}>Timeframe</span>
          <TimeframeSelector
            value={definition.timeframe}
            onChange={onTimeframeChange}
            options={timeframeOptions}
            placeholder="Select timeframe"
          />
        </div>
      </div>

      <div
        className={`min-h-[3rem] border-t pt-3 ${darkMode ? "border-gray-700" : "border-gray-200"}`}
        aria-live="polite"
      >
        {error ? (
          <p className="flex items-center gap-1.5 text-sm text-red-600">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Data is currently unavailable for this selection.
          </p>
        ) : context ? (
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 transition-opacity ${isLoading ? "opacity-60" : ""}`}>
            {/* NXT-77202 generated label */}
            <p className={`text-base font-semibold break-words ${darkMode ? "text-gray-100" : "text-gray-900"}`}>
              {context.label}
            </p>
            {partialLabel && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap px-2 py-0.5 rounded-full border border-amber-200 bg-amber-50 text-[11px] font-semibold text-amber-700">
                <Clock className="w-3 h-3" />
                {partialLabel}
              </span>
            )}
          </div>
        ) : (
          <p className={`text-sm ${darkMode ? "text-gray-500" : "text-gray-400"}`}>
            Choose sites and a timeframe.
          </p>
        )}
      </div>
    </section>
  );
};
