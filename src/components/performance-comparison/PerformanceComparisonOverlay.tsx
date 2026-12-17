import React, { useCallback, useEffect } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { Bot, ChevronLeft, Download, GitCompareArrows, Loader2 } from "lucide-react";
import { useStore } from "../../store/useStore";
import type { TimeframeValue } from "../dashboard/TimeframeSelector";
import type { Filters } from "../../types";
import { ComparisonResultsArea } from "./ComparisonResultsArea";
import { ComparisonSetup } from "./ComparisonSetup";
import { useComparison } from "./useComparison";
import { ComparisonSideKey, isSideComplete, useComparisonStore } from "./useComparisonStore";

/** Page body: Setup → Summary → KPI Comparison → Performance Trend (NXT-77202 layout order). */
const PerformanceComparisonContent: React.FC<{ darkMode: boolean }> = ({ darkMode }) => {
  const comparison = useComparison();
  const setSideSites = useComparisonStore((s) => s.setSideSites);
  const setSideTimeframe = useComparisonStore((s) => s.setSideTimeframe);
  const swapSides = useComparisonStore((s) => s.swapSides);
  const resetComparison = useComparisonStore((s) => s.resetComparison);

  // Leaving Performance Comparison (Back, Escape, or navigating away from Insights) discards
  // both sides' selections; returning starts from the default, unselected state.
  useEffect(() => () => resetComparison(), [resetComparison]);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <ComparisonSetup
        comparison={comparison}
        onSitesChange={(side: ComparisonSideKey, sites: Filters | null) => setSideSites(side, sites)}
        onTimeframeChange={(side: ComparisonSideKey, timeframe: TimeframeValue) => setSideTimeframe(side, timeframe)}
        // Swap exchanges the definitions; both datasets and everything derived from them are
        // re-established from the new orientation (useComparison keys data on each side's selection).
        onSwap={swapSides}
        darkMode={darkMode}
      />
      <ComparisonResultsArea comparison={comparison} darkMode={darkMode} />
    </div>
  );
};

interface HeaderActionProps {
  label: string;
  disabledReason: string;
  disabled: boolean;
  icon: React.ReactNode;
  darkMode: boolean;
}

/**
 * Header action placeholder for Schoolie (NXT-77214): disabled, with a
 * tooltip saying why, until both sides are configured.
 */
const HeaderAction: React.FC<HeaderActionProps> = ({ label, disabledReason, disabled, icon, darkMode }) => {
  const title = disabled ? disabledReason : label;
  // The title sits on a wrapper because disabled buttons don't show tooltips in every browser.
  return (
    <span title={title} className="inline-flex">
      <button
        type="button"
        disabled={disabled}
        aria-label={title}
        onClick={() => toast(`${label} is coming in an upcoming release.`)}
        className={`p-2 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
          darkMode ? "text-gray-300 enabled:hover:bg-gray-700" : "text-gray-600 enabled:hover:bg-gray-100"
        }`}
      >
        {icon}
      </button>
    </span>
  );
};

/**
 * Page Download (NXT-78456): downloads the current analysis as a PDF. Disabled, with a tooltip
 * saying why, until both sides are set and the comparison has a result; shows progress while the
 * PDF is made.
 */
const DownloadPdfAction: React.FC<{ bothSidesSet: boolean; darkMode: boolean }> = ({ bothSidesSet, darkMode }) => {
  const isPdfExporting = useComparisonStore((s) => s.isPdfExporting);
  const pdfUnavailableReason = useComparisonStore((s) => s.pdfUnavailableReason);
  const requestPdfExport = useComparisonStore((s) => s.requestPdfExport);
  const disabledReason = !bothSidesSet ? "Set both sides to download this comparison" : pdfUnavailableReason;
  const title = isPdfExporting ? "Preparing PDF…" : disabledReason ?? "Download PDF";
  // The title sits on a wrapper because disabled buttons don't show tooltips in every browser.
  return (
    <span title={title} className="inline-flex">
      <button
        type="button"
        disabled={disabledReason !== null || isPdfExporting}
        aria-label={title}
        aria-busy={isPdfExporting}
        onClick={requestPdfExport}
        className={`p-2 rounded-lg transition-colors disabled:cursor-not-allowed ${
          disabledReason !== null ? "disabled:opacity-40" : ""
        } ${darkMode ? "text-gray-300 enabled:hover:bg-gray-700" : "text-gray-600 enabled:hover:bg-gray-100"}`}
      >
        {isPdfExporting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Download className="w-5 h-5" />}
      </button>
    </span>
  );
};

interface PerformanceComparisonOverlayProps {
  isOpen: boolean;
  /** Back navigation to the Insights Dashboard. */
  onClose: () => void;
}

/**
 * Insights Performance Comparison (NXT-77202): full-screen overlay that slides in from the right,
 * with back navigation, the Performance Comparison header and the Schoolie / Download actions.
 * Rendered only for users with View on the Performance Comparison resource (see DashboardHeader).
 */
export const PerformanceComparisonOverlay: React.FC<PerformanceComparisonOverlayProps> = ({ isOpen, onClose }) => {
  const darkMode = useStore((state) => state.darkMode);
  const bothSidesSet = useComparisonStore((s) => isSideComplete(s.left) && isSideComplete(s.right));

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Open menus handle Escape first (capture phase) and stop it.
      if (event.key === "Escape" && isOpen) onClose();
    },
    [isOpen, onClose],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="performance-comparison-title"
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 flex flex-col transform transition-transform duration-300 ease-in-out ${
        isOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
      } ${darkMode ? "bg-gray-900" : "bg-white"}`}
    >
      <div
        className={`px-4 sm:px-6 lg:px-8 py-4 border-b flex items-center justify-between gap-3 shrink-0 shadow-sm ${
          darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            title="Back to Insights"
            aria-label="Back to Insights"
            className={`p-2 -ml-2 rounded-full transition-colors ${
              darkMode ? "text-gray-300 hover:bg-gray-700" : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            }`}
          >
            <ChevronLeft size={22} />
          </button>
          <div
            className={`w-10 h-10 rounded-xl hidden sm:flex items-center justify-center shrink-0 ${
              darkMode ? "bg-indigo-900/40" : "bg-indigo-50"
            }`}
          >
            <GitCompareArrows size={20} className="text-indigo-600" />
          </div>
          <div className="min-w-0">
            <h2
              id="performance-comparison-title"
              className={`text-xl font-bold truncate ${darkMode ? "text-gray-100" : "text-gray-900"}`}
            >
              Performance Comparison
            </h2>
            <p className={`text-xs truncate ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
              Compare KPI performance across sites and timeframes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <HeaderAction
            label="Ask Schoolie"
            disabledReason="Set both sides to analyze this comparison with Schoolie"
            disabled={!bothSidesSet}
            icon={<Bot className="w-5 h-5" />}
            darkMode={darkMode}
          />
          <DownloadPdfAction bothSidesSet={bothSidesSet} darkMode={darkMode} />
        </div>
      </div>

      <div className={`flex-1 overflow-y-auto ${darkMode ? "bg-gray-900" : "bg-gray-50"}`}>
        {isOpen && <PerformanceComparisonContent darkMode={darkMode} />}
      </div>
    </div>,
    document.body,
  );
};
