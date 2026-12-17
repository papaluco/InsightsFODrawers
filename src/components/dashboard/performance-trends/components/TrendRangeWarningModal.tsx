import React, { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useStore } from "../../../../store/useStore";

interface TrendRangeWarningModalProps {
  show: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// Shown before Schoolie trend analysis when the date range is below the recommended length.
// The warning never blocks the analysis.
export const TrendRangeWarningModal: React.FC<TrendRangeWarningModalProps> = ({
  show,
  onConfirm,
  onCancel,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  useEffect(() => {
    if (!show) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [show, onCancel]);

  if (!show) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity" onClick={onCancel} />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trend-range-warning-title"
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
                  darkMode ? "bg-amber-900/40" : "bg-amber-100"
                }`}
              >
                <AlertTriangle className={`w-5 h-5 ${darkMode ? "text-amber-300" : "text-amber-600"}`} />
              </div>
              <h3
                id="trend-range-warning-title"
                className={`text-lg font-semibold ${darkMode ? "text-gray-100" : "text-gray-900"}`}
              >
                Short Date Range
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
              You have selected a short date range. Trend analysis may provide limited insights with fewer
              days of data. Try selecting a longer date range to get better trending results.
            </p>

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
                Continue
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
