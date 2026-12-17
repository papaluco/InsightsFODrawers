import React from "react";
import { TREND_INTERVAL_UNAVAILABLE_TOOLTIP, TrendIntervalOption } from "./performanceTrendMapper";

interface TrendIntervalSelectorProps {
  options: TrendIntervalOption[];
  /** API id of the interval shown; null when none applies. */
  selectedIntervalId: number | null;
  onChange: (intervalId: number) => void;
  /** Disables every option, e.g. while a trend is loading. */
  disabled?: boolean;
  darkMode: boolean;
}

/**
 * Day | Week | Month | Quarter (NXT-77211). Intervals the API didn't offer for both ranges stay
 * visible but disabled, with a tooltip. The tooltip sits on a wrapper because disabled buttons
 * don't show one in every browser.
 */
export const TrendIntervalSelector: React.FC<TrendIntervalSelectorProps> = ({
  options,
  selectedIntervalId,
  onChange,
  disabled = false,
  darkMode,
}) => (
  <div
    role="radiogroup"
    aria-label="Trend interval"
    className={`inline-flex rounded-lg border p-0.5 ${darkMode ? "border-gray-600 bg-gray-900/40" : "border-gray-200 bg-gray-50"}`}
  >
    {options.map((option) => {
      const isSelected = option.intervalId !== null && option.intervalId === selectedIntervalId;
      return (
        <span
          key={option.key}
          title={option.available ? `Show by ${option.label.toLowerCase()}` : TREND_INTERVAL_UNAVAILABLE_TOOLTIP}
          className="inline-flex"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled || !option.available}
            onClick={() => {
              if (option.intervalId !== null && !isSelected) onChange(option.intervalId);
            }}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed ${
              isSelected
                ? darkMode
                  ? "bg-gray-700 text-indigo-200 shadow-sm ring-1 ring-indigo-500/60"
                  : "bg-white text-indigo-700 shadow-sm ring-1 ring-indigo-200"
                : darkMode
                  ? "text-gray-300 hover:text-indigo-300 disabled:text-gray-600 disabled:hover:text-gray-600"
                  : "text-gray-600 hover:text-indigo-600 disabled:text-gray-300 disabled:hover:text-gray-300"
            }`}
          >
            {option.label}
          </button>
        </span>
      );
    })}
  </div>
);
