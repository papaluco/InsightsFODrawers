import React, { useEffect } from "react";
import { AlertTriangle, Bot, X } from "lucide-react";
import { Filters } from "../../types";
import { useStore } from "../../store/useStore";

// Above this many individual sites the comparison is still allowed but less focused.
const MAX_FOCUSED_SITE_COUNT = 3;

// Guidance shown for the current site selection. Warnings never block the comparison.
const getSchoolieCompareWarning = (filters: Filters | null): string | null => {
  const siteIdList = filters?.siteIdList ?? [];
  const siteTypeIdList = filters?.siteTypeIdList ?? [];

  // No filters (or the "All" option) means every site is in the grid.
  if ((siteIdList.length === 0 && siteTypeIdList.length === 0) || siteIdList.includes(0)) {
    return "You have selected all sites for comparison. This may provide limited value because the analysis will compare a large number of sites at once.";
  }
  if (siteTypeIdList.length > 1) {
    return "You have selected multiple site types. Comparing broad site groups may provide less focused results than comparing individual sites.";
  }
  if (siteIdList.length > MAX_FOCUSED_SITE_COUNT) {
    return "You are comparing more than three sites. This is supported, but the analysis may become less focused as more sites are included.";
  }
  return null;
};

interface SchoolieCompareConfirmModalProps {
  show: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SchoolieCompareConfirmModal: React.FC<SchoolieCompareConfirmModalProps> = ({
  show,
  onConfirm,
  onCancel,
}) => {
  const { darkMode, filters } = useStore();

  useEffect(() => {
    if (!show) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [show, onCancel]);

  if (!show) return null;

  const warning = getSchoolieCompareWarning(filters);

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity" onClick={onCancel} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="schoolie-compare-title"
          className={`pointer-events-auto rounded-lg shadow-xl max-w-md w-full mx-auto ${
            darkMode ? "bg-gray-800" : "bg-white"
          }`}
        >
          {/* Header */}
          <div
            className={`flex items-center justify-between px-6 py-4 border-b ${
              darkMode ? "border-gray-700" : "border-gray-200"
            }`}
          >
            <div className="flex items-center space-x-3">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center ${
                  darkMode ? "bg-indigo-900/50" : "bg-indigo-100"
                }`}
              >
                <Bot className={`w-5 h-5 ${darkMode ? "text-indigo-300" : "text-indigo-600"}`} />
              </div>
              <h3
                id="schoolie-compare-title"
                className={`text-lg font-semibold ${darkMode ? "text-gray-100" : "text-gray-900"}`}
              >
                Compare Sites with Schoolie
              </h3>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className={`transition-colors ${
                darkMode ? "text-gray-400 hover:text-gray-200" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 py-5">
            <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
              Schoolie will compare the sites currently shown in the Performance Grid.
            </p>

            {warning && (
              <div
                role="note"
                className={`mt-4 flex items-start gap-2 rounded-md border px-3 py-2.5 text-sm ${
                  darkMode
                    ? "border-amber-700/60 bg-amber-900/20 text-amber-200"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{warning}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end space-x-3 mt-6">
              <button
                type="button"
                onClick={onCancel}
                className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 ${
                  darkMode
                    ? "text-gray-200 bg-gray-700 border-gray-600 hover:bg-gray-600"
                    : "text-gray-700 bg-white border-gray-300 hover:bg-gray-50"
                }`}
              >
                Cancel
              </button>
              <button
                type="button"
                autoFocus
                onClick={onConfirm}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-colors"
              >
                Run Comparison
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
