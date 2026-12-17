import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { ChevronDown, ChevronUp, School, X } from "lucide-react";
import { toast } from "../common/Toast";
import { CopyMenu } from "../common/CopyMenu";
import type { ComparisonRow } from "./comparisonMapper";
import { DASH, getClassificationDisplay, getTargetStatusDisplay } from "./comparisonDisplay";
import { copyComparisonImage } from "./comparisonImageCopy";
import { COPY_FAILED_MESSAGE, getCopySideContext, toKpiTableTsv } from "./comparisonKpiTableCopy";
import type { KpiComparisonRequest } from "./comparisonTypes";
import { ClassificationBadge, TargetStatusIcon } from "./ComparisonBadges";
import { ComparisonLoadError, SiteDriversSkeleton } from "./ComparisonSkeletons";
import { toneText } from "./comparisonTone";
import {
  CopyTable,
  formatMatchedTarget,
  formatSignedValue,
  formatSiteChange,
  formatSiteActual,
  formatSiteTarget,
  getSideSitesText,
  nextSiteSort,
  SiteSort,
  SiteSortKey,
  sortMatched,
  sortSides,
} from "./siteDriversDisplay";
import {
  buildMatchedSiteTable,
  buildSideSiteTable,
  buildSiteDriversCopy,
  getMatchedTableColumns,
  getSideTableColumns,
  getSiteDriversCopyTitle,
  SITE_DRIVERS_COPY_SUCCESS,
  type SiteDriversCopySides,
} from "./siteDriversCopy";
import type { MatchedSiteDriver, SiteDriverSite, SiteDriversKpi, SiteDriversModel } from "./siteDriversTypes";
import { useSiteDrivers } from "./useSiteDrivers";

/** Drawer theme: white body (MPLH Details drawer / prototype), with dark-mode equivalents. */
const theme = (darkMode: boolean) => ({
  th: `px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider align-bottom ${darkMode ? "text-gray-400" : "text-gray-500"}`,
  td: "px-3 py-2.5 align-top text-sm",
  strong: darkMode ? "text-gray-100" : "text-gray-900",
  body: darkMode ? "text-gray-300" : "text-gray-700",
  muted: darkMode ? "text-gray-400" : "text-gray-500",
  border: darkMode ? "border-gray-700" : "border-gray-200",
  divide: darkMode ? "divide-gray-700" : "divide-gray-200",
  head: darkMode ? "bg-gray-900/40" : "bg-gray-50",
  card: darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200",
});

// ─── Table pieces ──────────────────────────────────────────────────────────

interface SortHeaderProps {
  label: React.ReactNode;
  sortKey: SiteSortKey;
  sort: SiteSort;
  onSort: (key: SiteSortKey) => void;
  darkMode: boolean;
}

/** Sortable header, MPLH school table style: one chevron on the active column only. */
const SortHeader: React.FC<SortHeaderProps> = ({ label, sortKey, sort, onSort, darkMode }) => {
  const active = sort?.key === sortKey;
  return (
    <th
      className={`${theme(darkMode).th} ${darkMode ? "hover:bg-gray-800" : "hover:bg-gray-100"}`}
      aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-end gap-1 text-left uppercase tracking-wider rounded outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {label}
        {active &&
          (sort.direction === "asc" ? (
            <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ))}
      </button>
    </th>
  );
};

/** Side names are proper names, so they keep their case inside uppercase headers. */
const SideName: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="normal-case tracking-normal">{children}</span>
);

const ActualCell: React.FC<{ site: SiteDriverSite; kpi: SiteDriversKpi; darkMode: boolean }> = ({ site, kpi, darkMode }) => (
  <td className={`${theme(darkMode).td} whitespace-nowrap`}>
    <span className={site.hasData && site.actual !== null ? `font-semibold ${theme(darkMode).strong}` : `italic ${theme(darkMode).muted}`}>
      {formatSiteActual(site, kpi.unit)}
    </span>
  </td>
);

/**
 * Variance from the site's own target (API `varianceFromTarget`), coloured by the API's target
 * status: favourable when met, unfavourable when not, neutral without a target. Icon and
 * screen-reader text carry the same meaning, so colour is never alone.
 */
const VarianceCell: React.FC<{ site: SiteDriverSite; kpi: SiteDriversKpi; darkMode: boolean }> = ({ site, kpi, darkMode }) => {
  const t = theme(darkMode);
  if (site.variance === null || !site.hasData) return <td className={`${t.td} whitespace-nowrap ${t.muted}`}>{DASH}</td>;
  const display = getTargetStatusDisplay(site, false);
  const tone =
    display.tone === "met" ? toneText("favorable", darkMode) : display.tone === "notMet" ? toneText("unfavorable", darkMode) : t.body;
  return (
    <td className={`${t.td} whitespace-nowrap`}>
      <span className={`inline-flex items-center gap-1.5 font-semibold ${tone}`}>
        <TargetStatusIcon tone={display.tone} darkMode={darkMode} />
        {formatSignedValue(site.variance, kpi.unit)}
        <span className="sr-only">({display.text})</span>
      </span>
    </td>
  );
};

/** Icon plus status text ("Met", "Not Met", "No target", "No Data"), never split. */
const StatusText: React.FC<{ site: SiteDriverSite; darkMode: boolean }> = ({ site, darkMode }) => {
  const display = getTargetStatusDisplay(site, false);
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
      <TargetStatusIcon tone={display.tone} darkMode={darkMode} />
      <span className={display.tone === "none" ? theme(darkMode).muted : `font-semibold ${theme(darkMode).strong}`}>{display.text}</span>
    </span>
  );
};

/** Copy context for the drawer's tables: the KPI and both sides in the current orientation. */
interface DrawerCopyContext {
  kpiName: string;
  sides: SiteDriversCopySides;
}

/**
 * Copy Image header (NXT-78454): the context a pasted image needs, since the drawer title and
 * subtitle aren't in it. Same text as the Copy Data context block.
 */
const SiteDriversCaptureHeader: React.FC<{ copy: DrawerCopyContext; darkMode: boolean }> = ({ copy, darkMode }) => {
  const t = theme(darkMode);
  return (
    <div className="mb-3 flex flex-col gap-1.5">
      <h3 className={`text-lg font-semibold ${t.strong}`}>Performance Comparison · {getSiteDriversCopyTitle(copy.kpiName)}</h3>
      {[copy.sides.left, copy.sides.right].map((side, i) => {
        const context = getCopySideContext(side);
        return (
          <p key={i} className={`text-sm ${t.muted}`}>
            <span className={`font-semibold ${t.strong}`}>{context.label}</span>
            {` — Sites: ${context.sites} · Timeframe: ${context.timeframe} (${context.dates})`}
          </p>
        );
      })}
    </div>
  );
};

interface SectionProps {
  title: string;
  /** Summary lines under the title; the same text goes into the copies. */
  summaries: string[];
  sort: SiteSort;
  onResetSort: () => void;
  /** The table as displayed (columns, text, current sort order). */
  getTable: () => CopyTable;
  /** Null until both sides' context is known; Copy is disabled meanwhile. */
  copy: DrawerCopyContext | null;
  darkMode: boolean;
  children: React.ReactNode;
}

/**
 * A drawer table: title, per-side summary, "Default order" once a column is sorted, and the
 * shared Dashboard CopyMenu (Copy Data + Copy Image, NXT-78454). Copy only; no download.
 */
const Section: React.FC<SectionProps> = ({ title, summaries, sort, onResetSort, getTable, copy, darkMode, children }) => {
  const t = theme(darkMode);
  const captureRef = useRef<HTMLDivElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const titleBlock = (
    <>
      <h3 className={`text-sm font-semibold ${t.strong}`}>{title}</h3>
      <div className={`mt-0.5 text-xs ${t.muted}`}>
        {summaries.map((summary, i) => (
          <div key={i}>{summary}</div>
        ))}
      </div>
    </>
  );

  const copyData = async () => {
    if (!copy) return;
    const content = buildSiteDriversCopy({ ...copy, tableTitle: title, summaries, table: getTable() });
    try {
      await navigator.clipboard.writeText(toKpiTableTsv(content));
      toast.success(SITE_DRIVERS_COPY_SUCCESS);
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    }
  };

  // Same flow as the KPI Comparison Copy Image: render a capture layer (context header + this
  // table, in its current sort), capture it, then remove it. The live table is untouched.
  const copyImage = async () => {
    try {
      flushSync(() => setIsCapturing(true));
      await new Promise((r) => requestAnimationFrame(r));
      if (!captureRef.current) throw new Error("capture layer not rendered");
      const success = await copyComparisonImage(captureRef.current, darkMode);
      if (!success) throw new Error("copy failed");
      toast.success(SITE_DRIVERS_COPY_SUCCESS);
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    } finally {
      setIsCapturing(false);
    }
  };

  return (
    <section className={`relative rounded-lg border shadow-sm ${t.card}`}>
      {/* Capture layer (Copy Image): opacity-0 keeps it invisible but the browser fully paints it. */}
      {isCapturing && copy && (
        <div
          ref={captureRef}
          aria-hidden="true"
          style={{ opacity: 0, pointerEvents: "none", position: "absolute", top: 0, left: 0, width: "100%", zIndex: 1 }}
          className={`${darkMode ? "bg-gray-900" : "bg-white"} rounded-lg p-4`}
        >
          <SiteDriversCaptureHeader copy={copy} darkMode={darkMode} />
          <div className={`rounded-lg border ${t.card}`}>
            <div className={`px-4 py-3 border-b ${t.border}`}>{titleBlock}</div>
            <div className="overflow-x-auto">{children}</div>
          </div>
        </div>
      )}
      <div className={`px-4 py-3 border-b ${t.border} flex flex-wrap items-start justify-between gap-x-4 gap-y-1`}>
        <div className="min-w-0">{titleBlock}</div>
        <div className="flex items-center gap-2">
          {sort && (
            <button
              type="button"
              onClick={onResetSort}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline"
            >
              Default order
            </button>
          )}
          <CopyMenu onCopyData={copyData} onCopyImage={copyImage} disabled={!copy} closeOnEscape />
        </div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
};

const useSiteSort = () => {
  const [sort, setSort] = useState<SiteSort>(null);
  return {
    sort,
    onSort: (key: SiteSortKey) => setSort((current) => nextSiteSort(current, key)),
    resetSort: () => setSort(null),
  };
};

// ─── Matched populations ───────────────────────────────────────────────────

interface MatchedTableProps {
  model: SiteDriversModel;
  sites: MatchedSiteDriver[];
  sideShortNames: [string, string];
  /** The shared site scope, e.g. "High Schools". */
  siteLabel: string;
  copy: DrawerCopyContext | null;
  darkMode: boolean;
}

/** Identical site sets: one row per site with both sides side by side (prototype MatchedSitesTable). */
const MatchedTable: React.FC<MatchedTableProps> = ({ model, sites: unsorted, sideShortNames, siteLabel, copy, darkMode }) => {
  const t = theme(darkMode);
  const { kpi } = model;
  const { sort, onSort, resetSort } = useSiteSort();
  const sites = sortMatched(unsorted, sort);
  const [leftName, rightName] = sideShortNames;
  const { isInformational, showTarget, targetHeader } = getMatchedTableColumns(kpi, sites);
  const header = (label: React.ReactNode, key: SiteSortKey) => (
    <SortHeader label={label} sortKey={key} sort={sort} onSort={onSort} darkMode={darkMode} />
  );

  return (
    <Section
      title={`${siteLabel} · ${sites.length} ${sites.length === 1 ? "site" : "sites"}`}
      summaries={[`${leftName}: ${getSideSitesText(kpi, model.left)}`, `${rightName}: ${getSideSitesText(kpi, model.right)}`]}
      sort={sort}
      onResetSort={resetSort}
      getTable={() => buildMatchedSiteTable(kpi, sites, sideShortNames)}
      copy={copy}
      darkMode={darkMode}
    >
      <table className={`min-w-[720px] w-full divide-y ${t.divide}`}>
        <thead className={t.head}>
          <tr>
            {header("Site", "site")}
            {header(<SideName>{leftName}</SideName>, "leftActual")}
            {header(<SideName>{rightName}</SideName>, "rightActual")}
            {header("Change", "change")}
            {showTarget && header(targetHeader, "target")}
            {!isInformational &&
              header(
                <span>
                  Variance from target
                  <span className="block normal-case tracking-normal font-normal">{rightName}</span>
                </span>,
                "variance",
              )}
            {!isInformational && header("Status", "status")}
          </tr>
        </thead>
        <tbody className={`divide-y ${t.divide}`}>
          {sites.length === 0 && (
            <tr>
              <td colSpan={4 + (showTarget ? 1 : 0) + (isInformational ? 0 : 2)} className={`px-4 py-6 text-center text-sm ${t.muted}`}>
                No sites to show.
              </td>
            </tr>
          )}
          {sites.map((site) => {
            const leftStatus = getTargetStatusDisplay(site.left, false);
            const rightStatus = getTargetStatusDisplay(site.right, false);
            const sameNone = leftStatus.tone === "none" && rightStatus.tone === "none" && leftStatus.text === rightStatus.text;
            return (
              <tr key={site.siteId}>
                <td className={`${t.td} whitespace-nowrap font-medium ${t.strong}`}>{site.siteName}</td>
                <ActualCell site={site.left} kpi={kpi} darkMode={darkMode} />
                <ActualCell site={site.right} kpi={kpi} darkMode={darkMode} />
                <td className={`${t.td} whitespace-nowrap ${t.body}`}>{formatSiteChange(site, kpi.unit)}</td>
                {showTarget && (
                  <td
                    className={`${t.td} whitespace-nowrap ${t.body}`}
                    title={`${leftName}: ${formatSiteTarget(site.left, kpi.unit)} · ${rightName}: ${formatSiteTarget(site.right, kpi.unit)}`}
                  >
                    {formatMatchedTarget(site, kpi.unit)}
                  </td>
                )}
                {!isInformational && <VarianceCell site={site.right} kpi={kpi} darkMode={darkMode} />}
                {!isInformational && (
                  <td className={t.td}>
                    <div className="flex flex-col items-start gap-1">
                      <ClassificationBadge display={getClassificationDisplay(site)} darkMode={darkMode} />
                      <span className="inline-flex items-center gap-x-1.5">
                        {sameNone ? (
                          <StatusText site={site.right} darkMode={darkMode} />
                        ) : (
                          <>
                            <StatusText site={site.left} darkMode={darkMode} />
                            <span className={t.muted} aria-label="then">
                              →
                            </span>
                            <StatusText site={site.right} darkMode={darkMode} />
                          </>
                        )}
                      </span>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
};

// ─── Different site populations ────────────────────────────────────────────

interface SideTableProps {
  model: SiteDriversModel;
  side: "left" | "right";
  /** The side's generated label. */
  label: string;
  copy: DrawerCopyContext | null;
  darkMode: boolean;
}

/** One side's sites, listed independently and headed by its generated label. No artificial pairing. */
const SideTable: React.FC<SideTableProps> = ({ model, side, label, copy, darkMode }) => {
  const t = theme(darkMode);
  const { kpi } = model;
  const { sort, onSort, resetSort } = useSiteSort();
  const sites = sortSides(model[side].sites, sort);
  const { isInformational, showTarget, targetHeader } = getSideTableColumns(kpi, sites);
  const columnCount = 2 + (showTarget ? 1 : 0) + (isInformational ? 0 : 2);
  const header = (text: string, key: SiteSortKey) => (
    <SortHeader label={text} sortKey={key} sort={sort} onSort={onSort} darkMode={darkMode} />
  );

  return (
    <Section
      title={label}
      summaries={[getSideSitesText(kpi, model[side])]}
      sort={sort}
      onResetSort={resetSort}
      getTable={() => buildSideSiteTable(kpi, sites)}
      copy={copy}
      darkMode={darkMode}
    >
      <table className={`min-w-[560px] w-full divide-y ${t.divide}`}>
        <thead className={t.head}>
          <tr>
            {header("Site", "site")}
            {header("Actual", "actual")}
            {showTarget && header(targetHeader, "target")}
            {!isInformational && header("Target Status", "status")}
            {!isInformational && header("Variance from target", "variance")}
          </tr>
        </thead>
        <tbody className={`divide-y ${t.divide}`}>
          {sites.length === 0 ? (
            <tr>
              <td colSpan={columnCount} className={`px-4 py-6 text-center text-sm ${t.muted}`}>
                No sites to show.
              </td>
            </tr>
          ) : (
            sites.map((site) => (
              <tr key={site.siteId}>
                <td className={`${t.td} whitespace-nowrap font-medium ${t.strong}`}>{site.siteName}</td>
                <ActualCell site={site} kpi={kpi} darkMode={darkMode} />
                {showTarget && <td className={`${t.td} whitespace-nowrap ${t.body}`}>{formatSiteTarget(site, kpi.unit)}</td>}
                {!isInformational && (
                  <td className={t.td}>
                    <StatusText site={site} darkMode={darkMode} />
                  </td>
                )}
                {!isInformational && <VarianceCell site={site} kpi={kpi} darkMode={darkMode} />}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </Section>
  );
};

// ─── Drawer ────────────────────────────────────────────────────────────────

interface SiteDriversDrawerProps {
  /** KPI whose sites are shown; null = closed. */
  row: ComparisonRow | null;
  /** The current KpiComparison request: Site Drivers uses the same sides, scope and timeframes. */
  comparisonRequest: KpiComparisonRequest | null;
  leftLabel: string;
  rightLabel: string;
  /** Both sides' context (label, sites, timeframe) for the table copies; null until both are set. */
  copySides: SiteDriversCopySides | null;
  sideShortNames: [string, string];
  /** Shared site scope for matched populations, e.g. "High Schools". */
  siteLabel: string;
  darkMode: boolean;
  onClose: () => void;
}

/**
 * Site Drivers drawer (NXT-77212, prototype SiteDriversDrawer): KPI drawer pattern (max-w-5xl),
 * portaled at z-[55] above the comparison overlay (z-50). Closes with its close button, a click
 * outside, or Escape (capture phase, so it never also closes the overlay). Keyed by the
 * comparison request, so it refreshes in place when either side changes or the sides are swapped.
 *
 * TODO(NXT-77214): sit beside the Schoolie panel once Schoolie is added to Performance Comparison.
 */
export const SiteDriversDrawer: React.FC<SiteDriversDrawerProps> = ({
  row,
  comparisonRequest,
  leftLabel,
  rightLabel,
  copySides,
  sideShortNames,
  siteLabel,
  darkMode,
  onClose,
}) => {
  const isOpen = row !== null;
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const t = theme(darkMode);

  // Keep showing the last KPI's name while the drawer slides out.
  const [shownRow, setShownRow] = useState<ComparisonRow | null>(row);
  useEffect(() => {
    if (row) setShownRow(row);
  }, [row]);
  const displayRow = row ?? shownRow;

  const { model, isLoading, error, retry } = useSiteDrivers(
    isOpen ? comparisonRequest : null,
    row?.benchmarkId ?? null,
    row ? { left: !row.left.hasData, right: !row.right.hasData } : undefined,
  );

  useEffect(() => {
    if (!isOpen) return;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      // An open table Copy menu closes first (its own Escape handler); the drawer stays open.
      if (dialogRef.current?.querySelector('[aria-haspopup="menu"][aria-expanded="true"]')) return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose]);

  const renderBody = () => {
    if (!displayRow || !isOpen) return null;
    // Opening, another KPI, or a comparison change: the request key changes, so the skeleton shows.
    if (isLoading) return <SiteDriversSkeleton darkMode={darkMode} />;
    if (error || !model) {
      return (
        <ComparisonLoadError
          message="Site results are currently unavailable for this comparison."
          onRetry={retry}
          darkMode={darkMode}
        />
      );
    }
    const showMatched = model.matched && model.matchedSites !== null;
    const copy = copySides ? { kpiName: model.kpi.name, sides: copySides } : null;
    return (
      // Keyed by KPI so column sorting starts from the default order for each KPI.
      <div key={model.benchmarkId} className="flex flex-col gap-5">
        {showMatched && model.matchedSites ? (
          <MatchedTable
            model={model}
            sites={model.matchedSites}
            sideShortNames={sideShortNames}
            siteLabel={siteLabel}
            copy={copy}
            darkMode={darkMode}
          />
        ) : (
          <>
            <SideTable model={model} side="left" label={leftLabel} copy={copy} darkMode={darkMode} />
            <SideTable model={model} side="right" label={rightLabel} copy={copy} darkMode={darkMode} />
          </>
        )}
        <p className={`text-xs italic ${t.muted}`}>
          {model.kpi.isInformational
            ? "Inventory KPIs are informational, so sites are not evaluated against a target."
            : `Each site is measured against its own target. Sites furthest outside their target are listed first${
                showMatched ? ` (based on ${sideShortNames[1]})` : ""
              }, then sites with no target, then sites with No Data. Select a column header to sort.`}
        </p>
      </div>
    );
  };

  const title = (isOpen && model?.kpi.name) || displayRow?.name || "";

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-[55] bg-black/30 transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 right-0 z-[55] w-full max-w-5xl shadow-2xl flex flex-col transition-[transform,visibility] duration-300 ease-in-out ${
          darkMode ? "bg-gray-900" : "bg-white"
        } ${isOpen ? "translate-x-0 visible" : "translate-x-full invisible"}`}
      >
        <div className={`px-4 sm:px-6 py-4 border-b ${t.border} flex items-start justify-between gap-3 shrink-0`}>
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl hidden sm:flex items-center justify-center shrink-0 ${
                darkMode ? "bg-indigo-900/40" : "bg-indigo-50"
              }`}
            >
              <School className={`w-5 h-5 ${darkMode ? "text-indigo-300" : "text-indigo-600"}`} />
            </div>
            <div className="min-w-0">
              <h2 id={titleId} className={`text-lg font-semibold ${t.strong}`}>
                {title} <span className={`font-normal ${t.muted}`}>· Site Drivers</span>
              </h2>
              <p className={`text-sm ${t.body}`}>
                {leftLabel} <span className={t.muted}>vs</span> {rightLabel}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              title="Close"
              aria-label="Close Site Drivers"
              className={`p-2 rounded-full transition-colors ${
                darkMode ? "text-gray-400 hover:bg-gray-800 hover:text-gray-200" : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">{renderBody()}</div>
      </div>
    </>,
    document.body,
  );
};
