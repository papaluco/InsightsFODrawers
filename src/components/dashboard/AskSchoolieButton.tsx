import React from "react";
import { Bot } from "lucide-react";
import { useStore } from "../../store/useStore";
import { APP_NAMES } from "../../constants";
import { storage } from "../../lib/storage";

// Ask Schoolie is only offered when Insights AI is enabled for the user (same flag as the dashboard header).
export const isInsightsAIEnabled = (): boolean =>
  storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE
    ? localStorage.getItem("insightsAI") == "true"
    : (storage.get("enableInsightsAI", { type: "memory" }) ?? false);

interface AskSchoolieButtonProps {
  onClick?: () => void;
  disabled?: boolean;
  // Shown on hover instead of "Ask Schoolie", e.g. why the button is disabled.
  tooltip?: string;
}

export const AskSchoolieButton: React.FC<AskSchoolieButtonProps> = ({ onClick, disabled, tooltip }) => {
  const darkMode = useStore((state) => state.darkMode);

  if (!onClick || !isInsightsAIEnabled()) return null;

  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center px-3 py-1.5 rounded-full transition-all focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed ${
        darkMode
          ? "text-gray-400 hover:text-gray-200 hover:bg-gray-700"
          : "text-gray-500 hover:text-indigo-600 hover:bg-gray-100"
      }`}
      title={tooltip ?? "Ask Schoolie"}
      aria-label={tooltip ? `Ask Schoolie: ${tooltip}` : "Ask Schoolie"}
    >
      <Bot className="w-5 h-5" />
    </button>
  );

  // Disabled buttons don't receive hover events in every browser, so the wrapper carries the tooltip.
  return tooltip && disabled ? <span title={tooltip} className="inline-flex">{button}</span> : button;
};
