import React from "react";
import { CheckCircle2, Info, Minus, MinusCircle, TrendingDown, TrendingUp, XCircle } from "lucide-react";
import type { ChangeDirection, ClassificationDisplay, TargetStatusDisplay, TargetStatusTone } from "./comparisonDisplay";
import { toneBorder, toneText } from "./comparisonTone";

/**
 * Status badges for Performance Comparison, matching the prototype (ClassificationBadge,
 * TrendIndicator: TrendingUp / Minus / TrendingDown at w-4 h-4; Info at w-3.5 h-3.5). Every status
 * has text and an icon, never colour alone.
 */

const DIRECTION_ICON: Record<ChangeDirection, React.FC<{ className?: string }>> = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
};

export const DirectionIcon: React.FC<{ direction: ChangeDirection; className?: string }> = ({ direction, className }) => {
  const Icon = DIRECTION_ICON[direction];
  return <Icon className={className ?? "w-4 h-4"} aria-hidden="true" />;
};

/** Classification badge: tone colour + text + icon. Informational is neutral with an info icon; No Data is gray. */
export const ClassificationBadge: React.FC<{ display: ClassificationDisplay; darkMode: boolean }> = ({ display, darkMode }) => {
  const tone = display.tone
    ? `${toneBorder(display.tone, darkMode)} ${toneText(display.tone, darkMode)}`
    : darkMode
      ? "border-gray-600 text-gray-400"
      : "border-gray-300 text-gray-500";
  // Icon and label are centred independently in a fixed-height pill. The label's pb-0.5 is an optical
  // correction: with line-height 1, the system font's ink sits ~1px below its box centre (measured in
  // Edge and in html2canvas for Copy Image), so the text read lower than the icon.
  return (
    <span
      className={`inline-flex h-6 items-center justify-center gap-1 whitespace-nowrap rounded-full border px-2 text-xs font-semibold leading-none ${
        darkMode ? "bg-gray-800" : "bg-white"
      } ${tone}`}
    >
      {display.direction && display.tone && (
        <DirectionIcon direction={display.direction} className="block w-4 h-4 shrink-0" />
      )}
      {display.label === "Informational" && <Info className="block w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span className="block leading-none pb-0.5">{display.label}</span>
    </span>
  );
};

export const TargetStatusIcon: React.FC<{ tone: TargetStatusTone; darkMode: boolean }> = ({ tone, darkMode }) => {
  const className = "w-3.5 h-3.5 shrink-0";
  if (tone === "met") return <CheckCircle2 className={`${className} ${toneText("favorable", darkMode)}`} aria-hidden="true" />;
  if (tone === "notMet") return <XCircle className={`${className} ${toneText("unfavorable", darkMode)}`} aria-hidden="true" />;
  return <MinusCircle className={`${className} ${darkMode ? "text-gray-600" : "text-gray-300"}`} aria-hidden="true" />;
};

/** "This Month: ✓ Met" — side name, then icon + status text that never splits. */
export const TargetStatusLine: React.FC<{ name: string; display: TargetStatusDisplay; darkMode: boolean }> = ({
  name,
  display,
  darkMode,
}) => (
  <div className="flex items-start gap-1.5 text-xs leading-snug">
    <span className="mt-px">
      <TargetStatusIcon tone={display.tone} darkMode={darkMode} />
    </span>
    <span>
      <span className={darkMode ? "text-gray-400" : "text-gray-500"}>{name}:</span>{" "}
      <span
        className={`whitespace-nowrap ${
          display.tone === "none"
            ? darkMode
              ? "text-gray-400"
              : "text-gray-500"
            : `font-semibold ${darkMode ? "text-gray-100" : "text-gray-800"}`
        }`}
      >
        {display.text}
      </span>
    </span>
  </div>
);
