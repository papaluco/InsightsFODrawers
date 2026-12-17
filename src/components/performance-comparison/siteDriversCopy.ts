import { DASH, getTargetStatusDisplay } from "./comparisonDisplay";
import { getCopySideContext, type KpiTableCopy, type KpiTableCopySide } from "./comparisonKpiTableCopy";
import {
  CopyTable,
  formatMatchedTarget,
  formatSignedValue,
  formatSiteActual,
  formatSiteChange,
  formatSiteTarget,
  getMatchedStatusText,
  getSiteTableColumns,
} from "./siteDriversDisplay";
import type { MatchedSiteDriver, SiteDriverSite, SiteDriversKpi } from "./siteDriversTypes";

/**
 * Site Drivers drawer Copy (NXT-78454, story NXT-77213 / NXT-77212). Each drawer table copies
 * as displayed: same columns, same formatted text, current sort order. Copy Data and Copy Image
 * both carry a context block (KPI, generated labels, sites, timeframes) so the copy stays
 * understandable outside Insights. Copy only; there is no download from the drawer.
 */

export const SITE_DRIVERS_COPY_SUCCESS = "Copied to clipboard.";

/** Both sides in the current orientation (a swap changes the copy). */
export interface SiteDriversCopySides {
  left: KpiTableCopySide;
  right: KpiTableCopySide;
}

/** "Lunch ADP · Site Drivers": the drawer title, used by both copies. */
export const getSiteDriversCopyTitle = (kpiName: string): string => `${kpiName} · Site Drivers`;

/** Matched columns: one row per site with both sides, as in the drawer's matched table. */
export const getMatchedTableColumns = (kpi: SiteDriversKpi, sites: MatchedSiteDriver[]) =>
  getSiteTableColumns(
    kpi.isInformational,
    sites.some((s) => s.left.benchmark !== null || s.right.benchmark !== null),
  );

/** One side's columns, as in the drawer's per-side table. */
export const getSideTableColumns = (kpi: SiteDriversKpi, sites: SiteDriverSite[]) =>
  getSiteTableColumns(
    kpi.isInformational,
    sites.some((s) => s.benchmark !== null),
  );

/** Matched table (identical site sets), rows in the order given (the current sort). */
export const buildMatchedSiteTable = (
  kpi: SiteDriversKpi,
  sites: MatchedSiteDriver[],
  sideShortNames: [string, string],
): CopyTable => {
  const [leftName, rightName] = sideShortNames;
  const { isInformational, showTarget, targetHeader } = getMatchedTableColumns(kpi, sites);
  return {
    headers: [
      "Site",
      leftName,
      rightName,
      "Change",
      ...(showTarget ? [targetHeader] : []),
      ...(isInformational ? [] : [`Variance from target (${rightName})`, "Status"]),
    ],
    rows: sites.map((site) => [
      site.siteName,
      formatSiteActual(site.left, kpi.unit),
      formatSiteActual(site.right, kpi.unit),
      formatSiteChange(site, kpi.unit),
      ...(showTarget ? [formatMatchedTarget(site, kpi.unit)] : []),
      ...(isInformational
        ? []
        : [site.right.hasData ? formatSignedValue(site.right.variance, kpi.unit) : DASH, getMatchedStatusText(site)]),
    ]),
  };
};

/** One side's table (different site populations), rows in the order given (the current sort). */
export const buildSideSiteTable = (kpi: SiteDriversKpi, sites: SiteDriverSite[]): CopyTable => {
  const { isInformational, showTarget, targetHeader } = getSideTableColumns(kpi, sites);
  return {
    headers: [
      "Site",
      "Actual",
      ...(showTarget ? [targetHeader] : []),
      ...(isInformational ? [] : ["Target Status", "Variance from target"]),
    ],
    rows: sites.map((site) => [
      site.siteName,
      formatSiteActual(site, kpi.unit),
      ...(showTarget ? [formatSiteTarget(site, kpi.unit)] : []),
      ...(isInformational
        ? []
        : [getTargetStatusDisplay(site, false).text, site.hasData ? formatSignedValue(site.variance, kpi.unit) : DASH]),
    ]),
  };
};

export interface SiteDriversCopyInput {
  kpiName: string;
  sides: SiteDriversCopySides;
  /** The drawer table's own title, e.g. "High Schools · 4 sites" or a side's generated label. */
  tableTitle: string;
  /** The table's summary lines, as shown under its title. */
  summaries: string[];
  table: CopyTable;
}

/**
 * Copy Data content: context block, then the table. Same shape as the KPI Comparison copy, so
 * it is written with the same TSV writer (`toKpiTableTsv`).
 */
export const buildSiteDriversCopy = ({ kpiName, sides, tableTitle, summaries, table }: SiteDriversCopyInput): KpiTableCopy => {
  const sideRow = (side: KpiTableCopySide) => {
    const { label, sites, timeframe, dates } = getCopySideContext(side);
    return [label, sites, timeframe, dates];
  };
  return {
    context: [
      ["Performance Comparison", getSiteDriversCopyTitle(kpiName)],
      ["Comparison", "Sites", "Timeframe", "Dates"],
      sideRow(sides.left),
      sideRow(sides.right),
      ["Table", tableTitle],
      ...summaries.map((summary) => ["Summary", summary]),
    ],
    headers: table.headers,
    rows: table.rows,
  };
};
