import React from "react";

export interface IKpiSummaryCardProps {
  /** Small uppercase label at the top, e.g. "Food Inventory" */
  title: React.ReactNode;
  /** The headline figure, e.g. "$38,357,974.84" */
  value: React.ReactNode;
  /** Optional smaller line under the value, e.g. "(94.55%)" */
  subValue?: React.ReactNode;
  /** Tailwind text colour for the value. Defaults to the neutral body colour. */
  valueColor?: string;
  /** Tailwind text colour for the sub value. Defaults to muted. */
  subValueColor?: string;
  /** Extra classes on the card wrapper — e.g. "flex-1 min-w-[140px]" in a flex row. */
  className?: string;
  darkMode: boolean;
}

/**
 * @Component KpiSummaryCard
 *
 * The bordered summary card used across the KPI drawers and reports:
 *
 *   ┌──────────────────────┐
 *   │  TITLE               │  small, uppercase, muted
 *   │  Main value          │  large, bold
 *   │  (sub text)          │  small, muted — optional
 *   └──────────────────────┘
 *
 * Content is top-aligned and the card fills its row's height, so every title lines up
 * with every other title and every value with every other value — a card without a sub
 * value leaves the space empty at the bottom instead of drifting upwards. A group whose
 * cards all lack a sub value simply renders shorter.
 */
const KpiSummaryCard: React.FC<IKpiSummaryCardProps> = ({
  title,
  value,
  subValue,
  valueColor,
  subValueColor,
  className = "",
  darkMode,
}) => {
  const cardBg = darkMode
    ? "bg-gray-800 border-gray-700"
    : "bg-gray-50 border-gray-300";
  const mutedColor = darkMode ? "text-gray-400" : "text-gray-500";
  const defaultValueColor = darkMode ? "text-white" : "text-gray-900";

  return (
    <div
      // No h-full here: a percentage height cancels the parent's align-items: stretch,
      // which is what actually levels the cards in a flex row or grid track.
      className={`flex flex-col justify-start border rounded-lg p-3 text-center ${cardBg} ${className}`}
    >
      <div
        className={`text-[11px] font-semibold uppercase tracking-wider mb-0.5 ${mutedColor}`}
      >
        {title}
      </div>

      <div className={`text-xl font-bold ${valueColor ?? defaultValueColor}`}>
        {value}
      </div>

      {subValue != null && subValue !== "" && (
        <div className={`text-xs mt-0.5 ${subValueColor ?? mutedColor}`}>
          {subValue}
        </div>
      )}
    </div>
  );
};

KpiSummaryCard.displayName = "KpiSummaryCard";

export default React.memo(KpiSummaryCard);
