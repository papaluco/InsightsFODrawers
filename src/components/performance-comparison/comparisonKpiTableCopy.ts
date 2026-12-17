import { format } from "date-fns";
import type { ComparisonKpiName } from "./comparisonKpis";
import type { ComparisonRow, ComparisonSideRow } from "./comparisonMapper";
import {
  DASH,
  formatChange,
  formatComparisonValue,
  getClassificationDisplay,
  getTargetStatusDisplay,
  NO_DATA_TEXT,
} from "./comparisonDisplay";
import { buildPerformanceDescription, type DescriptionSide } from "./comparisonDescriptions";
import { getSiteDriversSummary } from "./siteDriversDisplay";
import type { ICSVReportData } from "../../types/reports";

/**
 * KPI Comparison Copy Data (NXT-78453, story NXT-77213). Column layout ported from the prototype
 * (bolt/InsightsFODrawers src/features/performanceComparison/ui/kpiTableExport.ts). Every value
 * is the table's own formatted text; nothing is recalculated here. Rows are exactly the rows in
 * scope (authorized KPIs, KPI filter, Needs Attention), in display order and current orientation.
 */

export interface KpiTableCopySide extends DescriptionSide {
  siteLabel: string;
}

export interface KpiTableCopyInput {
  /** Rows in scope, in display order. */
  rows: ComparisonRow[];
  /** Sides in the current orientation (swap changes the copy). */
  left: KpiTableCopySide;
  right: KpiTableCopySide;
  /** Compact side names, used by the Site Drivers summary. */
  sideShortNames: [string, string];
  /** Whether each side resolves to more than one site; Site Drivers is left out when neither does. */
  multiSite: [boolean, boolean];
  /** KPI filter selection; null = All KPIs. */
  kpiFilter: readonly ComparisonKpiName[] | null;
  needsAttentionOnly: boolean;
}

export interface KpiTableCopy {
  /** Comparison context written above the table so the copy is understandable outside Insights. */
  context: string[][];
  headers: string[];
  rows: string[][];
}

/** Column headers. Site Drivers is left out when no side has more than one site. */
export const getKpiTableCopyHeaders = (leftLabel: string, rightLabel: string, includeSiteDrivers: boolean): string[] => {
  const headers = [
    "KPI",
    `${leftLabel} Actual`,
    `${leftLabel} Target`,
    `${leftLabel} Target Status`,
    `${rightLabel} Actual`,
    `${rightLabel} Target`,
    `${rightLabel} Target Status`,
    "Change",
    "Performance",
    "Needs Attention",
    "Needs Attention Reasons",
    "Description",
  ];
  return includeSiteDrivers ? [...headers, "Site Drivers"] : headers;
};

/** Actual, target and target status for one side. Missing targets are "—" and no data is "No Data", never 0. */
const sideColumns = (side: ComparisonSideRow, row: ComparisonRow): string[] => [
  side.hasData && side.actual !== null ? formatComparisonValue(side.actual, row.unit) : NO_DATA_TEXT,
  side.benchmark === null || side.benchmark === undefined ? DASH : formatComparisonValue(side.benchmark, row.unit),
  getTargetStatusDisplay(side, row.isInformational).text,
];

/**
 * Needs Attention reasons, "Declined", "Below Target" or "Declined · Below Target", only for rows
 * the API flagged. Prototype rule (NXT-77217 §5.8): Declined = the API's Declined classification;
 * Below Target = the right side has data and the API marked it Not Met.
 * TODO(API, NXT-77210): replace with the API's reasons once the response carries them.
 */
export const getNeedsAttentionReasons = (row: ComparisonRow): string => {
  if (!row.needsAttention) return "";
  const reasons: string[] = [];
  if (row.classification === "Declined") reasons.push("Declined");
  if (row.right.hasData && row.right.targetStatus === "NotMet") reasons.push("Below Target");
  return reasons.join(" · ");
};

const formatDate = (date: Date) => format(date, "MM/dd/yyyy");

/** One side's context, shared by Copy Data and the Copy Image header. */
export const getCopySideContext = (side: KpiTableCopySide) => ({
  label: side.label,
  sites: side.siteLabel,
  timeframe: side.timeframe.label,
  dates: `${formatDate(side.timeframe.start)} – ${formatDate(side.timeframe.end)}`,
});

/** The analysis filters, shared by Copy Data and the Copy Image header. */
export const getCopyFilterContext = (kpiFilter: readonly ComparisonKpiName[] | null, needsAttentionOnly: boolean) => ({
  kpis: kpiFilter === null ? "All KPIs" : kpiFilter.length ? kpiFilter.join(", ") : "No KPIs selected",
  needsAttentionOnly: needsAttentionOnly ? "Yes" : "No",
});

const sideContextRow = (side: KpiTableCopySide): string[] => {
  const { label, sites, timeframe, dates } = getCopySideContext(side);
  return [label, sites, timeframe, dates];
};

export const buildKpiTableCopy = ({
  rows,
  left,
  right,
  sideShortNames,
  multiSite,
  kpiFilter,
  needsAttentionOnly,
}: KpiTableCopyInput): KpiTableCopy => {
  const includeSiteDrivers = multiSite[0] || multiSite[1];

  const tableRows = rows.map((row) => {
    const classification = getClassificationDisplay(row).label;
    const cells = [
      row.name,
      ...sideColumns(row.left, row),
      ...sideColumns(row.right, row),
      formatChange(row) ?? DASH,
      classification,
      row.needsAttention ? "Yes" : "No",
      getNeedsAttentionReasons(row),
      // The full description with its classification (the table shows the classification as a badge).
      `${classification} — ${buildPerformanceDescription(row, left, right)}`,
    ];
    if (!includeSiteDrivers) return cells;
    // Full wording (the cell's tooltip), one side per line in the UI, "; " here.
    const siteDrivers = getSiteDriversSummary(row, multiSite, sideShortNames);
    return [...cells, siteDrivers ? siteDrivers.title.split("\n").join("; ") : DASH];
  });

  const filters = getCopyFilterContext(kpiFilter, needsAttentionOnly);
  const context = [
    ["Performance Comparison", "KPI Comparison"],
    ["Comparison", "Sites", "Timeframe", "Dates"],
    sideContextRow(left),
    sideContextRow(right),
    ["KPI Filter", filters.kpis],
    ["Needs Attention Only", filters.needsAttentionOnly],
  ];

  return { context, headers: getKpiTableCopyHeaders(left.label, right.label, includeSiteDrivers), rows: tableRows };
};

const cleanCell = (value: string) => value.replace(/[\t\r\n]+/g, " ").trim();
const toLines = (cells: string[][]) => cells.map((row) => row.map(cleanCell).join("\t"));

/** Tab-separated text for the clipboard (Excel friendly): context, a blank line, then the table. */
export const toKpiTableTsv = ({ context, headers, rows }: KpiTableCopy): string =>
  [...toLines(context), "", ...toLines([headers, ...rows])].join("\n");

/** "Copied 14 KPIs to the clipboard.", "Copied 1 KPI to the clipboard." */
export const getKpiCopySuccessMessage = (count: number): string =>
  `Copied ${count} ${count === 1 ? "KPI" : "KPIs"} to the clipboard.`;

export const COPY_FAILED_MESSAGE = "Could not copy to the clipboard.";

// ─── Download CSV (NXT-78456) ───────────────────────────────────────────────

/** "Performance_Comparison_KPIs_2026-12-04.csv": the local date of the download. */
export const getKpiTableDownloadFileName = (now: Date = new Date()): string =>
  `Performance_Comparison_KPIs_${format(now, "yyyy-MM-dd")}.csv`;

/**
 * Download CSV: the same content as Copy Data (context, a blank line, then the table, with the
 * same columns, rows and text), in the shared CSVRenderer shape, whose first line is `headers`.
 * CSVRenderer writes UTF-8 with a BOM so "—" and "−" display correctly in Excel.
 */
export const toKpiTableCsvData = ({ context, headers, rows }: KpiTableCopy, now: Date = new Date()): ICSVReportData => {
  const [first, ...rest] = context;
  return { fileName: getKpiTableDownloadFileName(now), headers: first, rows: [...rest, [], headers, ...rows] };
};

/** "KPI table as shown (14 KPIs)": the download item's subtext. */
export const getKpiTableDownloadSubtext = (count: number): string =>
  `KPI table as shown (${count} ${count === 1 ? "KPI" : "KPIs"})`;

export const KPI_TABLE_DOWNLOAD_FAILED_MESSAGE = "Could not download the KPI table.";
