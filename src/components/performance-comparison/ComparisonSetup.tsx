import React from "react";
import { ArrowLeftRight, ArrowUpDown, Info } from "lucide-react";
import type { TimeframeValue } from "../dashboard/TimeframeSelector";
import type { Filters } from "../../types";
import { useStore } from "../../store/useStore";
import { CollapsiblePanel } from "./CollapsiblePanel";
import { ComparisonSidePanel } from "./ComparisonSidePanel";
import { ComparisonSidePanelSkeleton } from "./ComparisonSkeletons";
import type { ComparisonView } from "./useComparison";
import { ComparisonSideKey, useComparisonStore } from "./useComparisonStore";

interface ComparisonSetupProps {
  comparison: ComparisonView;
  onSitesChange: (side: ComparisonSideKey, sites: Filters | null) => void;
  onTimeframeChange: (side: ComparisonSideKey, timeframe: TimeframeValue) => void;
  onSwap: () => void;
  darkMode: boolean;
}

/**
 * Comparison Setup (NXT-77202): the two independent sides with Swap between them, and the
 * informational period-length notice below them.
 */
export const ComparisonSetup: React.FC<ComparisonSetupProps> = ({
  comparison,
  onSitesChange,
  onTimeframeChange,
  onSwap,
  darkMode,
}) => {
  const left = useComparisonStore((s) => s.left);
  const right = useComparisonStore((s) => s.right);
  const isExpanded = useComparisonStore((s) => s.expandedSections.setup);
  const toggleSection = useComparisonStore((s) => s.toggleSection);
  const canSwap = comparison.bothSidesSet;
  // The site and timeframe selectors need the district's sites and DateFilter options. They are
  // normally loaded by the dashboard already; until they are, each side shows its skeleton.
  const optionsLoading = useStore((state) => state.sites === null || state.dateFilterOptions === null);

  return (
    <CollapsiblePanel
      title="Comparison Setup"
      isExpanded={isExpanded}
      onToggle={() => toggleSection("setup")}
      darkMode={darkMode}
    >
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 md:items-stretch">
        {optionsLoading ? (
          <ComparisonSidePanelSkeleton darkMode={darkMode} />
        ) : (
          <ComparisonSidePanel
            ariaLabel="First comparison"
            definition={left}
            side={comparison.left}
            timeframeOptions={comparison.timeframeOptions}
            onSitesChange={(sites) => onSitesChange("left", sites)}
            onTimeframeChange={(timeframe) => onTimeframeChange("left", timeframe)}
            darkMode={darkMode}
          />
        )}

        {/* Swap: disabled until both sides are configured */}
        <div className="flex justify-center md:self-center">
          <span title={canSwap ? "Swap comparisons" : "Select sites and a timeframe for both comparisons to swap"}>
            <button
              type="button"
              onClick={onSwap}
              disabled={!canSwap}
              aria-label="Swap comparisons"
              className={`p-2.5 rounded-full border shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                darkMode
                  ? "border-gray-600 bg-gray-800 text-gray-300 enabled:hover:text-indigo-300"
                  : "border-gray-200 bg-white text-gray-500 enabled:hover:text-indigo-600 enabled:hover:border-indigo-200"
              }`}
            >
              <ArrowLeftRight className="w-5 h-5 hidden md:block" />
              <ArrowUpDown className="w-5 h-5 md:hidden" />
            </button>
          </span>
        </div>

        {optionsLoading ? (
          <ComparisonSidePanelSkeleton darkMode={darkMode} />
        ) : (
          <ComparisonSidePanel
            ariaLabel="Second comparison"
            definition={right}
            side={comparison.right}
            timeframeOptions={comparison.timeframeOptions}
            onSitesChange={(sites) => onSitesChange("right", sites)}
            onTimeframeChange={(timeframe) => onTimeframeChange("right", timeframe)}
            darkMode={darkMode}
          />
        )}
      </div>

      {/* Period-length notice: informational only, never changes a selection */}
      {comparison.periodLengthNotice && (
        <p
          role="note"
          className={`mt-3 flex items-start gap-2 px-4 py-2.5 rounded-lg border text-sm ${
            darkMode
              ? "border-indigo-800 bg-indigo-900/30 text-indigo-200"
              : "border-indigo-100 bg-indigo-50 text-indigo-800"
          }`}
        >
          <Info className="w-4 h-4 mt-0.5 shrink-0" />
          {comparison.periodLengthNotice}
        </p>
      )}
    </CollapsiblePanel>
  );
};
