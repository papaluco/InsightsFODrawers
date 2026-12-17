import React from "react";
import { Activity, Target } from "lucide-react";
import type { ComparisonSideAttainment, ComparisonSummaryModel } from "./comparisonMapper";
import {
  ChangeDirection,
  ComparisonTone,
  getAttainmentText,
  getKpisComparedText,
  getNoDataText,
  NO_ATTAINMENT_TEXT,
} from "./comparisonDisplay";
import { DirectionIcon } from "./ComparisonBadges";
import { toneText } from "./comparisonTone";
import { InfoTip } from "./InfoTip";

/** Counts follow the KPI filter and Needs Attention, the same rows as the KPI table (NXT-79248). */
export const SUMMARY_COUNTS_NOTE =
  "Counts cover the KPIs shown in KPI Comparison. Inventory KPIs are informational and are not counted.";

export const ATTAINMENT_NOTE = "KPIs without a target or without data aren't counted.";

interface CountPartProps {
  label: string;
  count: number;
  direction: ChangeDirection;
  tone: ComparisonTone;
  darkMode: boolean;
}

/** "6 ↗ Improved": count, icon and label in the classification's colour (never colour alone). */
const CountPart: React.FC<CountPartProps> = ({ label, count, direction, tone, darkMode }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap font-semibold ${toneText(tone, darkMode)}`}>
    {count}
    <DirectionIcon direction={direction} />
    {label}
  </span>
);

const AttainmentRow: React.FC<{ name: string; attainment: ComparisonSideAttainment; darkMode: boolean }> = ({
  name,
  attainment,
  darkMode,
}) => {
  const text = getAttainmentText(attainment);
  const strong = darkMode ? "text-gray-100" : "text-gray-900";
  const faint = darkMode ? "text-gray-500" : "text-gray-400";
  return (
    <li className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
      <span className={`font-semibold ${strong}`}>{name}</span> <span className={faint}>—</span>{" "}
      {text ? (
        <>
          <span className={`font-bold ${strong}`}>{text.count}</span> {text.rest} <span className={faint}>·</span>{" "}
          <span className={`font-semibold ${strong}`}>{text.percent}</span>
        </>
      ) : (
        <span className={darkMode ? "text-gray-400" : "text-gray-500"}>{NO_ATTAINMENT_TEXT}</span>
      )}
    </li>
  );
};

interface SummaryColumnsProps {
  left: React.ReactNode;
  right: React.ReactNode;
  darkMode: boolean;
}

/**
 * The Summary's two-column layout: Performance change left, Target attainment right with a
 * divider; stacked below lg. Shared by the loaded Summary and its loading skeleton.
 */
export const ComparisonSummaryColumns: React.FC<SummaryColumnsProps> = ({ left, right, darkMode }) => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-5">
    <div className="flex flex-col gap-2 min-w-0">{left}</div>
    <div
      className={`flex flex-col gap-2 min-w-0 border-t pt-4 lg:border-t-0 lg:pt-0 lg:border-l lg:pl-8 ${
        darkMode ? "border-gray-700" : "border-gray-100"
      }`}
    >
      {right}
    </div>
  </div>
);

interface SummaryHeadingProps {
  section: "performance" | "attainment";
  /** Info tip beside the title; omitted while loading. */
  showInfo?: boolean;
  darkMode: boolean;
}

/** "Performance change" / "Target attainment" heading, shared with the loading skeleton. */
export const ComparisonSummaryHeading: React.FC<SummaryHeadingProps> = ({ section, showInfo = true, darkMode }) => {
  const isPerformance = section === "performance";
  const Icon = isPerformance ? Activity : Target;
  return (
    <h4 className={`flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
      {isPerformance ? "Performance change" : "Target attainment"}
      {showInfo &&
        (isPerformance ? (
          <InfoTip text={SUMMARY_COUNTS_NOTE} label="What the counts cover" />
        ) : (
          <InfoTip text={ATTAINMENT_NOTE} label="What target attainment counts" />
        ))}
    </h4>
  );
};

interface ComparisonSummaryProps {
  /** Counted from the KPI rows in scope (summarizeComparisonRows); 0 rows shows the no-match message. */
  summary: ComparisonSummaryModel;
  /** Compact side names (the differing part of each generated label). */
  sideShortNames: [string, string];
  darkMode: boolean;
}

/**
 * Comparison Summary (NXT-77208 / NXT-79248): Performance change (directional KPIs compared,
 * Improved / Comparable / Declined) and Target attainment per side, counted from the same
 * filtered rows as the KPI table using the API's per-KPI results; no cards, charts, scores or winners.
 */
export const ComparisonSummary: React.FC<ComparisonSummaryProps> = ({ summary, sideShortNames, darkMode }) => {
  const muted = darkMode ? "text-gray-400" : "text-gray-500";

  if (summary.totalKpis === 0) {
    return <p className={`text-sm ${muted}`}>No KPIs match the current filters.</p>;
  }

  return (
    <ComparisonSummaryColumns
      darkMode={darkMode}
      left={
        <>
          <ComparisonSummaryHeading section="performance" darkMode={darkMode} />
          <p className={`text-sm ${muted}`}>{getKpisComparedText(summary.directional)}</p>
          <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
            <CountPart label="Improved" count={summary.improved} direction="up" tone="favorable" darkMode={darkMode} />,{" "}
            <CountPart label="Comparable" count={summary.comparable} direction="flat" tone="neutral" darkMode={darkMode} />,{" "}
            <CountPart label="Declined" count={summary.declined} direction="down" tone="unfavorable" darkMode={darkMode} />.
            {/* NXT-79250: No Data follows the counts and is never a direction. */}
            {summary.noData > 0 && <span className={muted}> {getNoDataText(summary.noData)}</span>}
          </p>
        </>
      }
      right={
        <>
          <ComparisonSummaryHeading section="attainment" darkMode={darkMode} />
          <ul className="flex flex-col gap-1.5">
            <AttainmentRow name={sideShortNames[0]} attainment={summary.left} darkMode={darkMode} />
            <AttainmentRow name={sideShortNames[1]} attainment={summary.right} darkMode={darkMode} />
          </ul>
        </>
      }
    />
  );
};
