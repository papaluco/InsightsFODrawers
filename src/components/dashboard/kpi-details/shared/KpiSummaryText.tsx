import React from "react";
import { getTextColor } from "../../../../utility/benchmarkStatusColor";
import type { IKpiSummaryPart } from "../../../../utility/kpiSummaries";

interface IKpiSummaryTextProps {
  /** Sentence parts from a builder in utility/kpiSummaries — same source the PDF uses */
  parts?: IKpiSummaryPart[] | null;
  /** Colours the `value` parts. Omit for KPIs with no benchmark — they stay neutral. */
  benchmarkStatusId?: number;
  darkMode: boolean;
}

/**
 * @Component KpiSummaryText
 * @parent KpiOverviewPanel | InventoryValue
 *
 * The plain-language sentence under a KPI's overview cards. Emphasised parts render
 * semibold — `value` in the benchmark-status colour, `neutral` in the body colour.
 */
const KpiSummaryText: React.FC<IKpiSummaryTextProps> = ({
  parts,
  benchmarkStatusId,
  darkMode,
}) => {
  if (!parts || parts.length === 0) return null;

  // Sentence text sits on the page background, so it uses the subtle variant.
  const valueColor = getTextColor(benchmarkStatusId, darkMode);
  const neutralColor = darkMode ? "text-gray-100" : "text-gray-900";

  return (
    <div className={`text-sm space-y-2 ${darkMode ? "text-gray-300" : "text-gray-700"}`}>
      {parts.map((part, i) => (
        <React.Fragment key={i}>
          {part.emphasis ? (
            <span
              className={`font-semibold ${
                part.emphasis === "value" ? valueColor : neutralColor
              }`}
            >
              {part.text}
            </span>
          ) : (
            <span>{part.text}</span>
          )}
          {part.break && i < parts.length - 1 && <br />}
        </React.Fragment>
      ))}
    </div>
  );
};

KpiSummaryText.displayName = "KpiSummaryText";

export default React.memo(KpiSummaryText);
