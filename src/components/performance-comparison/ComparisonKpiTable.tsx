import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, BarChart3, ChevronRight } from "lucide-react";
import type { ComparisonKpiName } from "./comparisonKpis";
import type { ComparisonRow, ComparisonSideRow } from "./comparisonMapper";
import {
  DASH,
  formatChange,
  formatComparisonValue,
  formatTargetLine,
  getClassificationDisplay,
  getTargetStatusDisplay,
  NO_DATA_TEXT,
} from "./comparisonDisplay";
import { ClassificationBadge, TargetStatusLine } from "./ComparisonBadges";
import { buildPerformanceDescription, DescriptionSide } from "./comparisonDescriptions";
import { toneText } from "./comparisonTone";
import { getSiteDriversSummary } from "./siteDriversDisplay";

/**
 * Site Drivers cell (NXT-77212): compact site summary from the API's per-side site counts, then
 * View Sites. The full wording is the tooltip. View Sites opens the drawer without changing focus.
 */
const SiteDriversCell: React.FC<{
  row: ComparisonRow;
  multiSite: [boolean, boolean];
  sideShortNames: [string, string];
  onViewSites: (row: ComparisonRow) => void;
  darkMode: boolean;
}> = ({ row, multiSite, sideShortNames, onViewSites, darkMode }) => {
  const summary = getSiteDriversSummary(row, multiSite, sideShortNames);
  if (!summary) return <td className={`px-3 py-3 align-top text-sm ${darkMode ? "text-gray-600" : "text-gray-300"}`}>{DASH}</td>;
  return (
    <td className="px-3 py-3 align-top">
      <div title={summary.title} className={`flex flex-col gap-0.5 text-xs leading-snug ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
        {summary.lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </div>
      <button
        type="button"
        data-capture-ignore="true"
        onClick={(e) => {
          e.stopPropagation();
          onViewSites(row);
        }}
        onKeyDown={(e) => e.stopPropagation()}
        aria-label={`View sites for ${row.name}`}
        className={`mt-1 text-xs font-semibold rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-indigo-300 ${
          darkMode ? "text-indigo-300 hover:text-indigo-200" : "text-indigo-600 hover:text-indigo-800"
        }`}
      >
        View Sites
      </button>
    </td>
  );
};

const SideValueCell: React.FC<{ side: ComparisonSideRow; row: ComparisonRow; darkMode: boolean }> = ({ side, row, darkMode }) => (
  <td className="px-3 py-3 align-top whitespace-nowrap">
    <div
      className={`text-sm ${
        side.hasData && side.actual !== null
          ? `font-semibold ${darkMode ? "text-gray-100" : "text-gray-900"}`
          : `italic ${darkMode ? "text-gray-500" : "text-gray-400"}`
      }`}
    >
      {side.hasData && side.actual !== null ? formatComparisonValue(side.actual, row.unit) : NO_DATA_TEXT}
    </div>
    <div className={`text-xs ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
      {formatTargetLine(side, row.unit, row.isInformational)}
    </div>
  </td>
);

/** Change value ("-100.0% (-$735.60)", "+17.0%", "0.0% (0.00)"), kept on one line. */
const ChangeText: React.FC<{ text: string }> = ({ text }) => <span className="whitespace-nowrap">{text}</span>;

/**
 * Needs Attention marker next to the KPI name; the flag comes from the API.
 * TODO(API, NXT-77210): the response has no reason (Declined / Below Target) yet, so the
 * tooltip can't name one.
 */
const NeedsAttentionMarker: React.FC<{ darkMode: boolean }> = ({ darkMode }) => {
  const tooltipId = useId();
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label="Needs attention"
      aria-describedby={tooltipId}
      onClick={(e) => e.stopPropagation()}
      className="group relative inline-flex align-[-3px] rounded outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
    >
      <AlertTriangle className={`w-4 h-4 ${toneText("unfavorable", darkMode)}`} aria-hidden="true" />
      <span
        id={tooltipId}
        role="tooltip"
        className="invisible group-hover:visible group-focus-visible:visible absolute left-full top-1/2 -translate-y-1/2 ml-2 z-20 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-semibold text-white shadow-lg"
      >
        Needs attention
      </span>
    </span>
  );
};

/**
 * Performance description, clamped to two lines so rows stay compact (prototype
 * ClampedDescription). When cut off, the full text shows in a tooltip on hover and while the row
 * has keyboard focus; the focused row shows it in full. The whole text stays in the DOM for
 * screen readers.
 */
const ClampedDescription: React.FC<{ text: string; expanded: boolean; darkMode: boolean }> = ({ text, expanded, darkMode }) => {
  const ref = useRef<HTMLParagraphElement>(null);
  const [isClamped, setIsClamped] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) {
      setIsClamped(false);
      return;
    }
    const measure = () => setIsClamped(el.scrollHeight > el.clientHeight + 1);
    measure();
    // Column widths change with the viewport, so re-check when the cell resizes.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className="group/desc relative mt-1.5">
      <p
        ref={ref}
        className={`text-xs leading-relaxed ${darkMode ? "text-gray-300" : "text-gray-600"} ${expanded ? "" : "line-clamp-2"}`}
      >
        {text}
      </p>
      {isClamped && (
        <span
          aria-hidden="true"
          className="invisible group-hover/desc:visible group-focus-visible/row:visible absolute bottom-full left-0 mb-1 z-20 w-80 max-w-[80vw] rounded-md bg-gray-900 px-2.5 py-1.5 text-[11px] leading-snug text-white shadow-lg"
        >
          {text}
        </span>
      )}
    </div>
  );
};

interface ComparisonKpiTableProps {
  /** Rows in scope (KPI filter + Needs Attention), in display order. */
  rows: ComparisonRow[];
  /** Each side's generated label and timeframe (column headings and descriptions). */
  leftSide: DescriptionSide;
  rightSide: DescriptionSide;
  /** Short side names for Target Status. */
  sideShortNames: [string, string];
  focusedKpi: ComparisonKpiName | null;
  onFocusKpi: (kpi: ComparisonKpiName | null) => void;
  needsAttentionOnly: boolean;
  darkMode: boolean;
  /**
   * Content opened inline under the focused KPI's row (the Performance Trend, NXT-77211).
   * Without it, focusing only highlights the row.
   */
  renderExpanded?: (row: ComparisonRow) => React.ReactNode;
  /**
   * Site Drivers column (NXT-77212). Rendered only when at least one side has more than one
   * site; otherwise the column is left out entirely.
   */
  siteDrivers?: {
    multiSite: [boolean, boolean];
    onViewSites: (row: ComparisonRow) => void;
  };
  /**
   * Show every description in full (Copy Image capture layer, NXT-78453). The live table keeps
   * the two-line clamp.
   */
  expandDescriptions?: boolean;
}

/**
 * KPI Comparison table (NXT-77210), one row per KPI in scope. Values, target status,
 * classification and Needs Attention all come from the KpiComparison API.
 *
 * Clicking a row (or Enter/Space) focuses its KPI; clicking it again or Escape clears focus.
 * Focus is separate from the KPI filter and never changes it.
 */
export const ComparisonKpiTable: React.FC<ComparisonKpiTableProps> = ({
  rows,
  leftSide,
  rightSide,
  sideShortNames,
  focusedKpi,
  onFocusKpi,
  needsAttentionOnly,
  darkMode,
  renderExpanded,
  siteDrivers,
  expandDescriptions = false,
}) => {
  const showSiteDrivers = Boolean(siteDrivers && (siteDrivers.multiSite[0] || siteDrivers.multiSite[1]));
  const columnCount = showSiteDrivers ? 7 : 6;
  const panelIdPrefix = useId();
  const rowRefs = useRef(new Map<ComparisonKpiName, HTMLTableRowElement>());
  const panelRef = useRef<HTMLTableRowElement>(null);
  const toggleFocus = (kpi: ComparisonKpiName) => onFocusKpi(focusedKpi === kpi ? null : kpi);

  // Bring newly opened inline content into view; 'nearest' doesn't move the page when it already fits.
  useEffect(() => {
    if (focusedKpi && renderExpanded) panelRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focusedKpi, renderExpanded]);

  /** Escape clears focus while focus is in the row or its panel, without also closing the overlay. */
  const handleEscape = (e: React.KeyboardEvent, kpi: ComparisonKpiName) => {
    if (e.key !== "Escape" || focusedKpi !== kpi) return;
    e.stopPropagation();
    onFocusKpi(null);
    rowRefs.current.get(kpi)?.focus();
  };

  const th = `px-3 py-3 text-left text-xs font-medium uppercase tracking-wider align-bottom ${
    darkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const sideHeading = `block normal-case tracking-normal text-sm font-semibold ${darkMode ? "text-gray-100" : "text-gray-800"}`;
  const focusedBg = darkMode ? "bg-indigo-900/30" : "bg-indigo-50";
  const divide = darkMode ? "divide-gray-700" : "divide-gray-200";

  return (
    <div className={`rounded-lg border shadow-sm ${darkMode ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white"}`}>
      {/* The table scrolls horizontally inside its own container. */}
      <div className="overflow-x-auto">
        <table className={`${showSiteDrivers ? "min-w-[1250px]" : "min-w-[1070px]"} w-full divide-y ${divide}`}>
          <thead className={darkMode ? "bg-gray-900/40" : "bg-gray-50"}>
            <tr>
              <th className={`${th} w-48`}>KPI</th>
              <th className={`${th} min-w-[140px]`}>
                <span className={sideHeading}>{leftSide.label}</span>
                Actual · Target
              </th>
              <th className={`${th} min-w-[140px]`}>
                <span className={sideHeading}>{rightSide.label}</span>
                Actual · Target
              </th>
              <th className={`${th} w-[150px]`}>Change</th>
              <th className={`${th} min-w-[160px]`}>Target Status</th>
              <th className={`${th} min-w-[380px]`}>Performance</th>
              {showSiteDrivers && <th className={`${th} min-w-[180px]`}>Site Drivers</th>}
            </tr>
          </thead>
          <tbody className={`divide-y ${divide}`}>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={columnCount} className={`px-6 py-10 text-center text-sm ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  {needsAttentionOnly
                    ? "No KPIs in the current filters need attention."
                    : "No KPIs selected. Choose KPIs in the KPI filter to compare them."}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isFocused = focusedKpi === row.kpi;
                const isExpanded = isFocused && Boolean(renderExpanded);
                // While inline content is open, other rows dim; hover or keyboard focus restores them.
                const isDimmed = Boolean(renderExpanded) && focusedKpi !== null && !isFocused;
                const panelId = `${panelIdPrefix}-panel-${row.benchmarkId}`;
                const change = formatChange(row);
                return (
                  <React.Fragment key={row.benchmarkId}>
                    <tr
                      ref={(el) => {
                        if (el) rowRefs.current.set(row.kpi, el);
                        else rowRefs.current.delete(row.kpi);
                      }}
                      tabIndex={0}
                      aria-current={isFocused ? "true" : undefined}
                      aria-expanded={renderExpanded ? isFocused : undefined}
                      aria-controls={isExpanded ? panelId : undefined}
                      onClick={() => toggleFocus(row.kpi)}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          toggleFocus(row.kpi);
                        }
                        handleEscape(e, row.kpi);
                      }}
                      className={`group/row cursor-pointer transition-[background-color,opacity] outline-none ${
                        isFocused
                          ? `${focusedBg} shadow-[inset_4px_0_0_0_#6366f1]`
                          : darkMode
                            ? "hover:bg-gray-700/50 focus-visible:bg-gray-700/50"
                            : "hover:bg-blue-50/50 focus-visible:bg-indigo-50/60"
                      } ${isDimmed ? "opacity-50 hover:opacity-100 focus-visible:opacity-100" : ""}`}
                    >
                      <td className="px-3 py-3 align-top">
                        {/* The marker flows inline after the name, so it stays with the last word when the name wraps. */}
                        <div
                          className={`text-sm font-medium ${
                            isFocused ? (darkMode ? "text-indigo-300" : "text-indigo-700") : darkMode ? "text-gray-100" : "text-gray-900"
                          }`}
                        >
                          {row.name}
                          {row.needsAttention && (
                            <>
                              {" "}
                              <NeedsAttentionMarker darkMode={darkMode} />
                            </>
                          )}
                        </div>
                      </td>
                      <SideValueCell side={row.left} row={row} darkMode={darkMode} />
                      <SideValueCell side={row.right} row={row} darkMode={darkMode} />
                      <td className={`px-3 py-3 align-top text-sm ${darkMode ? "text-gray-200" : "text-gray-800"}`}>
                        {change ? <ChangeText text={change} /> : DASH}
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <TargetStatusLine
                            name={sideShortNames[0]}
                            display={getTargetStatusDisplay(row.left, row.isInformational)}
                            darkMode={darkMode}
                          />
                          <TargetStatusLine
                            name={sideShortNames[1]}
                            display={getTargetStatusDisplay(row.right, row.isInformational)}
                            darkMode={darkMode}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <ClassificationBadge display={getClassificationDisplay(row)} darkMode={darkMode} />
                          {renderExpanded && (
                            <button
                              type="button"
                              data-capture-ignore="true"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleFocus(row.kpi);
                              }}
                              onKeyDown={(e) => {
                                // Escape still closes the trend from here; other keys stay on the button.
                                handleEscape(e, row.kpi);
                                e.stopPropagation();
                              }}
                              aria-expanded={isExpanded}
                              aria-controls={isExpanded ? panelId : undefined}
                              className={`inline-flex items-center gap-1 rounded text-xs font-semibold outline-none hover:underline focus-visible:ring-2 focus-visible:ring-indigo-300 ${
                                darkMode ? "text-indigo-300 hover:text-indigo-200" : "text-indigo-600 hover:text-indigo-800"
                              }`}
                            >
                              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                              {isExpanded ? "Hide trend" : "Show trend"}
                              <ChevronRight
                                className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-90" : ""}`}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                        </div>
                        {/* The badge carries the classification, so the description has no "<Classification> — " prefix. */}
                        <ClampedDescription
                          text={buildPerformanceDescription(row, leftSide, rightSide)}
                          expanded={isFocused || expandDescriptions}
                          darkMode={darkMode}
                        />
                      </td>
                      {showSiteDrivers && siteDrivers && (
                        <SiteDriversCell
                          row={row}
                          multiSite={siteDrivers.multiSite}
                          sideShortNames={sideShortNames}
                          onViewSites={siteDrivers.onViewSites}
                          darkMode={darkMode}
                        />
                      )}
                    </tr>
                    {isExpanded && renderExpanded && (
                      <tr
                        ref={panelRef}
                        id={panelId}
                        onKeyDown={(e) => handleEscape(e, row.kpi)}
                        className={`${focusedBg} shadow-[inset_4px_0_0_0_#6366f1]`}
                      >
                        <td colSpan={columnCount} className="px-4 pb-4 pt-1">
                          {renderExpanded(row)}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
