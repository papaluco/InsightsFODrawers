import React from "react";
import { getTextColor } from "../../../../utility/benchmarkStatusColor";
import type { IKpiSummaryPart } from "../../../../utility/kpiSummaries";
import KpiSummaryText from "./KpiSummaryText";
import KpiSummaryCard from "../../../common/KpiSummaryCard";

/** Each card shares the row evenly but never squeezes below a readable width. */
const CARD_CLASS = "flex-1 min-w-[140px]";

interface IKpiOverviewPanelProps {
  /** Label shown above the actual value card, e.g. "ACTUAL PNA" */
  actualLabel: string;
  /** Formatted actual value, e.g. "11.85%" */
  actualValue: string;
  /** Formatted benchmark value, e.g. "10.00%" */
  benchmarkValue: string;
  /** Label for the middle card. Defaults to "BENCHMARK"; the currency KPIs use
   *  their own wording, e.g. "Expected Revenue". */
  benchmarkLabel?: string;
  /** Operator between the first two cards. Defaults to "vs"; MPLH school view divides. */
  firstSeparator?: string;
  /** Operator between the last two cards. Defaults to "=". */
  secondSeparator?: string;
  /** Formatted difference value, e.g. "+1.85%" */
  differenceValue: string;
  /** Label for the last card. Defaults to "DIFFERENCE". */
  differenceLabel?: string;
  /** Small line under the difference value, e.g. "(+4.32%)" */
  differenceSubValue?: string;
  /** benchmarkStatusId drives green/red colouring */
  benchmarkStatusId?: number;
  /** False keeps the actual value neutral instead of status-coloured — only for a first
   *  card that isn't the KPI value itself (MPLH school view's TOTAL MEQs). Defaults to true. */
  colorActualValue?: boolean;
  /** Optional summary sentence rendered below the cards */
  description?: React.ReactNode;
  /** Summary sentence as shared parts — same source the PDF adapters use.
   *  Rendered below the cards; takes precedence over `description`. */
  summaryParts?: IKpiSummaryPart[] | null;
  darkMode: boolean;
}

/**
 * @Component KpiOverviewPanel
 * @parent PnaDetails | MplhDetails | EnpDetails
 *
 * Renders the shared 3-card overview row used by PNA, MPLH and ENP detail panels:
 *   [ACTUAL VALUE]  VS  [BENCHMARK]  =  [DIFFERENCE]
 */
const KpiOverviewPanel: React.FC<IKpiOverviewPanelProps> = ({
  actualLabel,
  actualValue,
  benchmarkValue,
  benchmarkLabel = "BENCHMARK",
  firstSeparator = "vs",
  secondSeparator = "=",
  differenceValue,
  differenceLabel = "DIFFERENCE",
  differenceSubValue,
  benchmarkStatusId,
  colorActualValue = true,
  description,
  summaryParts,
  darkMode,
}) => {
  const valueColor = getTextColor(benchmarkStatusId, darkMode, "primary");
  const separatorColor = darkMode ? "text-gray-500" : "text-gray-400";
  const benchmarkValueColor = darkMode ? "text-gray-100" : "text-gray-900";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-stretch gap-x-3 gap-y-3">
        <KpiSummaryCard
          title={actualLabel}
          value={actualValue}
          valueColor={colorActualValue ? valueColor : benchmarkValueColor}
          className={CARD_CLASS}
          darkMode={darkMode}
        />

        <span className={`self-center text-sm font-bold ${separatorColor}`}>{firstSeparator}</span>

        <KpiSummaryCard
          title={benchmarkLabel}
          value={benchmarkValue}
          valueColor={benchmarkValueColor}
          className={CARD_CLASS}
          darkMode={darkMode}
        />

        <span className={`self-center text-sm font-bold ${separatorColor}`}>{secondSeparator}</span>

        <KpiSummaryCard
          title={differenceLabel}
          value={differenceValue}
          subValue={differenceSubValue}
          valueColor={valueColor}
          className={CARD_CLASS}
          darkMode={darkMode}
        />
      </div>

      <KpiSummaryText
        parts={summaryParts}
        benchmarkStatusId={benchmarkStatusId}
        darkMode={darkMode}
      />

      {!summaryParts && description && (
        <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
          {description}
        </p>
      )}
    </div>
  );
};

KpiOverviewPanel.displayName = "KpiOverviewPanel";

export default React.memo(KpiOverviewPanel);
