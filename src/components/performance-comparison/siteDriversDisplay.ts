import type { ComparisonRow, ComparisonTargetStatus } from "./comparisonMapper";
import {
  DASH,
  formatChange,
  formatComparisonValue,
  getClassificationDisplay,
  getTargetStatusDisplay,
  NO_DATA_TEXT,
} from "./comparisonDisplay";
import type { KpiComparisonUnitText } from "./comparisonTypes";
import type { MatchedSiteDriver, SiteCounts, SiteDriverSite, SiteDriversKpi } from "./siteDriversTypes";

/**
 * Site Drivers display rules (NXT-77212, prototype ui/siteDriversView + siteDriversExport).
 * Wording, ordering and copy text only: every count, status and variance comes from the API.
 */

// ─── Site counts wording (KPI row: KpiComparison counts; drawer: SiteDrivers counts) ───

type CountsKpi = Pick<SiteDriversKpi, "isInformational" | "isLowerBetter">;

const sitesText = (n: number) => `${n} ${n === 1 ? "site" : "sites"}`;

/** "below" for higher-is-better KPIs, "above" for lower-is-better (API `isLowerBetter`). */
const outsideWord = (kpi: CountsKpi) => (kpi.isLowerBetter ? "above" : "below");

/**
 * "6 of 10", or why there is no count. Denominator = API `sitesWithBenchmark`.
 * TODO(API, NXT-77212): confirm `sitesWithBenchmark` counts only sites with data *and* a target
 * (the ticket's denominator), and that `siteCount` is the sites in scope.
 */
const meetingPart = (side: SiteCounts): string => {
  // NXT-79250: a side with no data is "No site data", never "0 of N" (the API can still send
  // site counts for it), so no-data sites never read as sites that missed their target.
  if (!side.hasData) return "No site data";
  if (side.sitesWithBenchmark > 0) return `${side.sitesMeetingTarget} of ${side.sitesWithBenchmark}`;
  return "No site targets";
};

/** One side in full: "6 of 10 sites meeting target · 4 below target", "No site targets", or "18 sites" (informational). */
export const getSideSitesText = (kpi: CountsKpi, side: SiteCounts): string => {
  if (kpi.isInformational) return sitesText(side.siteCount);
  if (!side.hasData || side.sitesWithBenchmark === 0) return meetingPart(side);
  const outside = side.sitesWithBenchmark - side.sitesMeetingTarget;
  const outsideText = outside > 0 ? ` · ${outside} ${outsideWord(kpi)} target` : "";
  return `${meetingPart(side)} sites meeting target${outsideText}`;
};

export interface SiteDriversSummary {
  /** Compact lines for the table cell; "View Sites" follows the last line. */
  lines: string[];
  /** Full wording (tooltip, copy/export). */
  title: string;
}

/**
 * KPI table Site Drivers cell; null when neither side has more than one site.
 * - One multi-site side: "6 of 10 sites meeting target · 4 below target".
 * - Both multi-site: one short line per side, named by its compact side name
 *   ("High Schools: 3 of 4 meeting"); the full wording goes in `title`. A side with no data
 *   reads "No site data", never "0 of N" (NXT-79250).
 * TODO(API, NXT-77212): matched populations ("8 of 10 → 6 of 10 sites meeting target") wait
 * for the API's matched flag; until then both-multi-site rows use the per-side lines.
 */
export const getSiteDriversSummary = (
  row: ComparisonRow,
  multiSite: [boolean, boolean],
  sideShortNames: [string, string],
): SiteDriversSummary | null => {
  const sides = (
    [
      [row.left, sideShortNames[0], multiSite[0]],
      [row.right, sideShortNames[1], multiSite[1]],
    ] as const
  ).filter(([, , isMulti]) => isMulti);
  if (sides.length === 0) return null;

  if (sides.length === 1) {
    const text = getSideSitesText(row, sides[0][0]);
    return { lines: [text], title: text };
  }

  const lines = sides.map(([side, name]) =>
    row.isInformational || !side.hasData || side.sitesWithBenchmark === 0
      ? `${name}: ${getSideSitesText(row, side)}`
      : `${name}: ${meetingPart(side)} meeting`,
  );
  const title = sides.map(([side, name]) => `${name}: ${getSideSitesText(row, side)}`).join("\n");
  return { lines, title };
};

// ─── Site values ───────────────────────────────────────────────────────────

export const formatSiteActual = (site: SiteDriverSite, unit: KpiComparisonUnitText): string =>
  site.hasData && site.actual !== null ? formatComparisonValue(site.actual, unit) : NO_DATA_TEXT;

export const formatSiteTarget = (site: SiteDriverSite, unit: KpiComparisonUnitText): string =>
  site.benchmark === null ? "No target" : formatComparisonValue(site.benchmark, unit);

/** Signed value in the KPI unit: "+1.7%", "-$12.00", "+3". Percent KPIs are percentage points shown with "%". */
export const formatSignedValue = (value: number | null, unit: KpiComparisonUnitText): string => {
  if (value === null) return DASH;
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${formatComparisonValue(Math.abs(value), unit)}`;
};

/**
 * Matched site change, worded like the KPI table's Change column (API `changePercentage` and
 * `change`): "-6.8% (-$709.00)", or the relative change only for percentage KPIs. A dash when the
 * API has no change.
 */
export const formatSiteChange = (site: Pick<MatchedSiteDriver, "change" | "changePercentage">, unit: KpiComparisonUnitText): string =>
  formatChange({ change: site.change, changePercentage: site.changePercentage, unit }) ?? DASH;

/** Columns for a KPI: informational KPIs have no variance or status, and show "Context" only when a site has one (prototype). */
export const getSiteTableColumns = (isInformational: boolean, hasAnyTarget: boolean) => ({
  isInformational,
  showTarget: !isInformational || hasAnyTarget,
  targetHeader: isInformational ? "Context" : "Target",
});

/** Matched status: classification · target status (left → right, or one status when both are the same "none"). */
export const getMatchedStatusText = (site: MatchedSiteDriver): string => {
  const left = getTargetStatusDisplay(site.left, false);
  const right = getTargetStatusDisplay(site.right, false);
  const sameNone = left.tone === "none" && right.tone === "none" && left.text === right.text;
  return `${getClassificationDisplay(site).label} · ${sameNone ? right.text : `${left.text} → ${right.text}`}`;
};

/** Target cell for matched sites: one value, or "55% → 58%" when the sides' targets differ. */
export const formatMatchedTarget = (site: MatchedSiteDriver, unit: KpiComparisonUnitText): string => {
  const left = formatSiteTarget(site.left, unit);
  const right = formatSiteTarget(site.right, unit);
  return left === right ? right : `${left} → ${right}`;
};

// ─── Sorting ───────────────────────────────────────────────────────────────

export type SiteSortKey = "site" | "leftActual" | "rightActual" | "actual" | "change" | "target" | "variance" | "status";
export type SortDirection = "asc" | "desc";
/** null = the default order. */
export type SiteSort = { key: SiteSortKey; direction: SortDirection } | null;

/** Same column flips; a new column starts with the most notable first (names A–Z, status worst first, numbers largest first). */
export const nextSiteSort = (current: SiteSort, key: SiteSortKey): SiteSort => {
  if (current?.key === key) return { key, direction: current.direction === "asc" ? "desc" : "asc" };
  return { key, direction: key === "site" || key === "status" ? "asc" : "desc" };
};

/**
 * How far a site is on the unfavorable side of its own target, from the API's status and
 * variance: Not Met → +|variance|, Met → −|variance|, otherwise null. Larger = needs more attention.
 */
const unfavorableVariance = (site: SiteDriverSite): number | null => {
  if (!site.hasData || site.variance === null) return null;
  if (site.targetStatus === "NotMet") return Math.abs(site.variance);
  if (site.targetStatus === "Met") return -Math.abs(site.variance);
  return null;
};

/** Default groups: variance from target first, then data without a target, then No Data last. */
const defaultGroup = (site: SiteDriverSite) => {
  if (!site.hasData) return 2;
  return unfavorableVariance(site) === null ? 1 : 0;
};

const byName = (a: { siteName: string }, b: { siteName: string }) => a.siteName.localeCompare(b.siteName);

/** Default order: largest unfavorable variance from target first; no target next; No Data last. Ties by name. */
const compareDefault = (a: SiteDriverSite, b: SiteDriverSite): number => {
  const group = defaultGroup(a) - defaultGroup(b);
  if (group !== 0) return group;
  const va = unfavorableVariance(a);
  const vb = unfavorableVariance(b);
  if (va !== null && vb !== null && va !== vb) return vb - va;
  return byName(a, b);
};

const TARGET_STATUS_RANK: Record<ComparisonTargetStatus, number> = { NotMet: 0, Met: 1, NotAvailable: 2 };
const CLASSIFICATION_RANK: Record<string, number> = { Declined: 0, Comparable: 1, Improved: 2, Informational: 3 };

const statusValue = (site: SiteDriverSite): number | null => (site.hasData ? TARGET_STATUS_RANK[site.targetStatus] : null);

type SortValue = number | string | null;

/** Column sort; No Data (null) is always last whichever the direction. Ties by name. */
const sortByColumn = <T extends { siteName: string }>(items: T[], sort: NonNullable<SiteSort>, valueOf: (item: T) => SortValue): T[] => {
  const factor = sort.direction === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = valueOf(a);
    const vb = valueOf(b);
    if (va === null || vb === null) {
      if (va === vb) return byName(a, b);
      return va === null ? 1 : -1;
    }
    const diff = typeof va === "string" ? va.localeCompare(String(vb)) : va - Number(vb);
    return diff !== 0 ? diff * factor : byName(a, b);
  });
};

/** One side's list (different site populations). */
export const sortSides = (sites: SiteDriverSite[], sort: SiteSort): SiteDriverSite[] => {
  if (!sort) return [...sites].sort(compareDefault);
  return sortByColumn(sites, sort, (site) => {
    switch (sort.key) {
      case "site":
        return site.siteName;
      case "target":
        return site.benchmark;
      case "variance":
        return unfavorableVariance(site);
      case "status":
        return statusValue(site);
      default:
        return site.hasData ? site.actual : null;
    }
  });
};

/** Matched populations; the default order follows the right side's variance from target. */
export const sortMatched = (sites: MatchedSiteDriver[], sort: SiteSort): MatchedSiteDriver[] => {
  if (!sort) return [...sites].sort((a, b) => compareDefault(a.right, b.right));
  return sortByColumn(sites, sort, (site) => {
    switch (sort.key) {
      case "site":
        return site.siteName;
      case "leftActual":
        return site.left.hasData ? site.left.actual : null;
      case "change":
        return site.change;
      case "target":
        return site.right.benchmark;
      case "variance":
        return unfavorableVariance(site.right);
      case "status": {
        const rank = site.classification ? CLASSIFICATION_RANK[site.classification] : undefined;
        return rank === undefined ? null : rank * 10 + (statusValue(site.right) ?? 9);
      }
      default:
        return site.right.hasData ? site.right.actual : null;
    }
  });
};

// ─── Copy ──────────────────────────────────────────────────────────────────

export interface CopyTable {
  headers: string[];
  rows: string[][];
}

const cleanCell = (value: string) => value.replace(/[\t\r\n]+/g, " ").trim();

/** Tab-separated text of a table as displayed (columns and current order). */
export const toTsv = ({ headers, rows }: CopyTable): string =>
  [headers, ...rows].map((cells) => cells.map(cleanCell).join("\t")).join("\n");
