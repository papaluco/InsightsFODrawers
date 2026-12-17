import { format } from "date-fns";
import type { ICSVReportData } from "../../types/reports";
import { DASH, formatComparisonValue, NO_DATA_TEXT } from "./comparisonDisplay";
import { getCopySideContext, toKpiTableTsv, type KpiTableCopy, type KpiTableCopySide } from "./comparisonKpiTableCopy";
import type { KpiComparisonUnitText } from "./comparisonTypes";
import type { TrendChartModel, TrendPanelState } from "./performanceTrendMapper";

/**
 * Performance Trend Copy (NXT-78455, story NXT-77213). Copies the trend as displayed: the chart's
 * own rows (aligned positions, No Data gaps, target lines) in the current orientation, plus the
 * comparison context and the partial-period notes. Nothing is re-fetched or recalculated.
 * Download CSV / Download PNG use the same content (included here per the approved UX).
 */

export const TREND_COPY_SUCCESS = "Copied to clipboard.";
export const TREND_DOWNLOAD_FAILED_MESSAGE = "Could not download the trend.";

/** Shared target column, matching the chart legend. */
export const SHARED_TARGET_HEADER = "Target · both comparisons";

export const getTrendCopyTitle = (kpiName: string): string => `${kpiName} · Performance Trend`;

/**
 * Why Copy is disabled; null when the trend can be copied. An unavailable or empty trend is never
 * copied as though it were trend data (NXT-77213).
 */
export const getTrendCopyDisabledReason = (state: TrendPanelState["kind"]): string | null => {
  switch (state) {
    case "chart":
      return null;
    case "loading":
      return "The trend is still loading.";
    case "error":
      return "The trend could not be loaded.";
    case "noData":
      return "There is no trend data to copy.";
    default:
      return "The trend is unavailable for the current comparison.";
  }
};

export interface TrendCopyTableInput {
  chart: TrendChartModel;
  unit: KpiComparisonUnitText;
  leftLabel: string;
  rightLabel: string;
  /** False for informational KPIs: no target columns. */
  showTargets: boolean;
}

const actualText = (value: number | null, unit: KpiComparisonUnitText) =>
  value === null ? NO_DATA_TEXT : formatComparisonValue(value, unit);
const targetText = (value: number | null, unit: KpiComparisonUnitText) => (value === null ? DASH : formatComparisonValue(value, unit));

/**
 * One row per chart position, in chart order. A side without data at a position is "No Data"
 * (never 0); a missing target is "—" (never manufactured). Target columns follow the chart's
 * lines: one shared column when the targets are merged, otherwise one per side that has a target.
 */
export const buildTrendCopyTable = ({ chart, unit, leftLabel, rightLabel, showTargets }: TrendCopyTableInput) => {
  const merged = showTargets && chart.targetsMerged;
  const leftTarget = showTargets && !merged && chart.hasLeftTarget;
  const rightTarget = showTargets && !merged && chart.hasRightTarget;

  const headers = [
    "Interval",
    `${leftLabel} Period`,
    `${leftLabel} Actual`,
    ...(leftTarget ? [`${leftLabel} Target`] : []),
    `${rightLabel} Period`,
    `${rightLabel} Actual`,
    ...(rightTarget ? [`${rightLabel} Target`] : []),
    ...(merged ? [SHARED_TARGET_HEADER] : []),
  ];

  const rows = chart.rows.map((row) => [
    row.axisLabel,
    row.leftPeriodLabel ?? DASH,
    actualText(row.leftActual, unit),
    ...(leftTarget ? [targetText(row.leftTarget, unit)] : []),
    row.rightPeriodLabel ?? DASH,
    actualText(row.rightActual, unit),
    ...(rightTarget ? [targetText(row.rightTarget, unit)] : []),
    ...(merged ? [targetText(row.sharedTarget, unit)] : []),
  ]);

  return { headers, rows };
};

export interface TrendCopyInput extends Omit<TrendCopyTableInput, "leftLabel" | "rightLabel"> {
  kpiName: string;
  /** "Day" | "Week" | "Month" | "Quarter"; null when the API sent none. */
  intervalLabel: string | null;
  /** Sides in the current orientation (swap changes the copy). */
  left: KpiTableCopySide;
  right: KpiTableCopySide;
  /** The notes shown under the chart, one per partial side. */
  partialNotes: string[];
}

export interface TrendCopy extends KpiTableCopy {
  notes: string[];
}

const sideContextRow = (side: KpiTableCopySide): string[] => {
  const { label, sites, timeframe, dates } = getCopySideContext(side);
  return [label, sites, timeframe, dates];
};

export const buildTrendCopy = ({ kpiName, intervalLabel, left, right, partialNotes, ...table }: TrendCopyInput): TrendCopy => ({
  context: [
    ["Performance Comparison", getTrendCopyTitle(kpiName)],
    ["Interval", intervalLabel ?? DASH],
    ["Comparison", "Sites", "Timeframe", "Dates"],
    sideContextRow(left),
    sideContextRow(right),
  ],
  ...buildTrendCopyTable({ ...table, leftLabel: left.label, rightLabel: right.label }),
  notes: partialNotes,
});

/** Tab-separated text (Excel friendly): context, the table, then the partial-period notes. */
export const toTrendTsv = (copy: TrendCopy): string =>
  copy.notes.length ? [toKpiTableTsv(copy), "", ...copy.notes].join("\n") : toKpiTableTsv(copy);

// ─── Downloads (Download CSV / Download PNG, NXT-78455 per the approved UX) ─────────────────

/** "Performance_Comparison_Trend_Lunch_ADP_2026-12-03.csv": KPI name made file-safe, date of the download. */
export const getTrendDownloadFileName = (kpiName: string, extension: "csv" | "png", now: Date = new Date()): string => {
  const kpi = kpiName.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "KPI";
  return `Performance_Comparison_Trend_${kpi}_${format(now, "yyyy-MM-dd")}.${extension}`;
};

/**
 * Download CSV: the same content as Copy Data (context, a blank line, the table, then the
 * partial notes) in the shared CSVRenderer shape, whose first line is `headers`.
 */
export const toTrendCsvData = (copy: TrendCopy, kpiName: string, now: Date = new Date()): ICSVReportData => {
  const [first, ...context] = copy.context;
  return {
    fileName: getTrendDownloadFileName(kpiName, "csv", now),
    headers: first,
    rows: [...context, [], copy.headers, ...copy.rows, ...(copy.notes.length ? [[], ...copy.notes.map((note) => [note])] : [])],
  };
};
