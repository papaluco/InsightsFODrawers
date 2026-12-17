import React, { useState } from "react";
import { useStore } from "../../store/useStore";
import { Target, Bot, BarChart2, Settings, GitCompareArrows } from "lucide-react";
import { PerformanceComparisonOverlay } from "../performance-comparison/PerformanceComparisonOverlay";
import { TimeframeSelector } from "./TimeframeSelector";
import { storage } from "../../lib/storage";
import { Page_Options } from "../../pages/RecipeAI";
import { SchoolSelectorDropdown } from "../benchmark/SchoolSelectorDropdown";
import { APP_NAMES } from "../../constants";
import DownloadDropdown from "../common/DownloadDropdown";
import { Filters } from "../../types";
import { canViewPerformanceComparison } from "../../lib/kpi/rbacVisibility";
import { PrototypeHeaderActions } from "../../prototype/PrototypeHeaderActions"; // prototype only


interface DashboardHeaderProps {
  onOpenBenchmarks: () => void;
  onOpenSchoolie: () => void;
  onOpenKPIConfig: () => void;
  isLoading: boolean;
  isFiltersDisabled?: boolean;
  /** User has no site access: filters are disabled and data actions are hidden. */
  isAccessRestricted?: boolean;
  onBeforeApplyFilters?: (filters: Filters) => void;
  onBeforeTimeframeChange?: () => void;
  exportMeta?: {
    schoolName?: string;
    dateRange?: string;
    trendKpiLabel?: string;
  };
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onOpenBenchmarks,
  onOpenSchoolie,
  onOpenKPIConfig,
  
  isFiltersDisabled,
  isAccessRestricted = false,
  onBeforeApplyFilters,
  onBeforeTimeframeChange,
  exportMeta,
}) => {
  const { darkMode, cachedProfile, insightsUserProfile } = useStore();
  const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  // NXT-79001: Compare requires View on the Insights "Performance Comparison" resource (PE and SC)
  const canCompare = canViewPerformanceComparison(insightsUserProfile?.RolesPermissions);

  const enableInsightsAI = isSchoolCafe
    ? localStorage.getItem("insightsAI") == "true"
    : (storage.get("enableInsightsAI", { type: "memory" }) ?? false);

  return (
    <div className="relative flex justify-between items-center">
      <div className="flex items-center space-x-3">
        <BarChart2
          className={`w-8 h-8 ${darkMode ? "text-indigo-400" : "text-indigo-600"}`}
        />
        <h1
          className={`text-2xl font-semibold ${darkMode ? "text-white" : "text-gray-900"}`}
        >
          Insights
        </h1>
      </div>

      <div className="flex items-center space-x-4">
        <TimeframeSelector
          fromPage={Page_Options.insights}
          isDisabled={isFiltersDisabled || isAccessRestricted}
          onBeforeTimeframeChange={onBeforeTimeframeChange}
        />
        <SchoolSelectorDropdown
          isDisabled={isFiltersDisabled || isAccessRestricted}
          onBeforeApplyFilters={onBeforeApplyFilters}
        />
        {!isAccessRestricted && (
          <>
            {canCompare && (
              <button
                type="button"
                onClick={() => setIsCompareOpen(true)}
                className={`p-2 rounded-lg ${
                  darkMode
                    ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                    : "bg-white text-gray-700 hover:bg-gray-50"
                }`}
                title="Compare"
                aria-label="Compare"
              >
                <GitCompareArrows className="w-5 h-5" />
              </button>
            )}
            <PrototypeHeaderActions /> {/* prototype only: Compare + Goals overlays */}
            <DownloadDropdown
              darkMode={darkMode}
              exportMeta={{
                schoolName: exportMeta?.schoolName,
                dateRange: exportMeta?.dateRange,
                userName: cachedProfile?.name,
                trendKpiLabel: exportMeta?.trendKpiLabel,
              }}
            />
            <button
              onClick={onOpenKPIConfig}
              className={`p-2 rounded-lg ${
                darkMode
                  ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
              title="Configure KPIs"
            >
              <Settings className="w-5 h-5" />
            </button>
            {enableInsightsAI && (
              <button
                onClick={onOpenSchoolie}
                className={`p-2 rounded-lg ${
                  darkMode
                    ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                    : "bg-white text-gray-700 hover:bg-gray-50"
                }`}
                title="Ask Schoolie"
              >
                <Bot className="w-5 h-5" />
              </button>
            )}
            <button
              onClick={onOpenBenchmarks}
              className={`p-2 rounded-lg ${
                darkMode
                  ? "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
              title="Configure Benchmarks"
            >
              <Target className="w-5 h-5" />
            </button>
          </>
        )}
      </div>
      {!isAccessRestricted && canCompare && (
        <PerformanceComparisonOverlay isOpen={isCompareOpen} onClose={() => setIsCompareOpen(false)} />
      )}
    </div>
  );
};
