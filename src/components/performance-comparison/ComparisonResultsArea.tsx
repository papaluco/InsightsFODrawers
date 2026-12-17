import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FileSpreadsheet, GitCompareArrows } from "lucide-react";
import { toast } from "../common/Toast";
import { logger } from "../../lib/logger";
import { storage } from "../../lib/storage";
import { useStore } from "../../store/useStore";
import { CopyMenu } from "../common/CopyMenu";
import { CSVRenderer } from "../reports/CSVRenderer";
import { CollapsiblePanel } from "./CollapsiblePanel";
import { captureComparisonPdfImage, copyComparisonImage, waitForChart } from "./comparisonImageCopy";
import {
  chunkRows,
  type ComparisonPdfPage,
  PDF_DOWNLOAD_FAILED_MESSAGE,
  saveComparisonPdf,
} from "./comparisonPdfExport";
import { ExportMenuItem } from "./ComparisonExportMenuItem";
import { getSideShortNames } from "./comparisonDisplay";
import { ComparisonFilters } from "./ComparisonFilters";
import { MATERIALITY_NOTE } from "./comparisonKpis";
import { ComparisonKpiTable } from "./ComparisonKpiTable";
import {
  buildKpiTableCopy,
  COPY_FAILED_MESSAGE,
  getCopyFilterContext,
  getCopySideContext,
  getKpiCopySuccessMessage,
  getKpiTableDownloadSubtext,
  KPI_TABLE_DOWNLOAD_FAILED_MESSAGE,
  KpiTableCopySide,
  toKpiTableCsvData,
  toKpiTableTsv,
} from "./comparisonKpiTableCopy";
import type { ComparisonRow } from "./comparisonMapper";
import { PerformanceTrendPanel } from "./PerformanceTrendPanel";
import { SiteDriversDrawer } from "./SiteDriversDrawer";
import { ComparisonSummary } from "./ComparisonSummary";
import { ComparisonKpiTableSkeleton, ComparisonLoadError, ComparisonSummarySkeleton } from "./ComparisonSkeletons";
import { InfoTip } from "./InfoTip";
import type { ComparisonView } from "./useComparison";
import { useComparisonStore } from "./useComparisonStore";

export const EMPTY_COMPARISON_PROMPT =
  "Select sites and a timeframe for both sides to compare.";

/**
 * Copy Image header (NXT-78453): the comparison context a pasted image needs, since the setup
 * panels and tooltips aren't in it. Same text as the Copy Data context block.
 */
const KpiTableCaptureHeader: React.FC<{
  left: KpiTableCopySide;
  right: KpiTableCopySide;
  filters: ReturnType<typeof getCopyFilterContext>;
  darkMode: boolean;
  title?: string;
}> = ({ left, right, filters, darkMode, title = "Performance Comparison · KPI Comparison" }) => {
  const muted = darkMode ? "text-gray-400" : "text-gray-500";
  const strong = darkMode ? "text-gray-100" : "text-gray-900";
  return (
    <div className="mb-3 flex flex-col gap-1.5">
      <h3 className={`text-lg font-semibold ${strong}`}>{title}</h3>
      {[left, right].map((side, i) => {
        const context = getCopySideContext(side);
        return (
          <p key={i} className={`text-sm ${muted}`}>
            <span className={`font-semibold ${strong}`}>{context.label}</span>
            {` — Sites: ${context.sites} · Timeframe: ${context.timeframe} (${context.dates})`}
          </p>
        );
      })}
      <p className={`text-xs ${muted}`}>
        {`KPI Filter: ${filters.kpis} · Needs Attention Only: ${filters.needsAttentionOnly}`}
      </p>
    </div>
  );
};

/** KPI rows per PDF page; each page repeats the column headings (full descriptions make rows tall). */
const PDF_ROWS_PER_PAGE = 6;

/** PDF page order and headings for the capture sections (data-comparison-pdf). */
const PDF_SECTION_ORDER = ["summary", "kpi-table", "trend"] as const;
type PdfSectionKind = (typeof PDF_SECTION_ORDER)[number];
const PDF_SECTION_HEADINGS: Record<PdfSectionKind, string> = {
  summary: "COMPARISON SUMMARY",
  "kpi-table": "KPI COMPARISON",
  trend: "PERFORMANCE TREND",
};
const isPdfSectionKind = (value: string | undefined): value is PdfSectionKind =>
  (PDF_SECTION_ORDER as readonly string[]).includes(value ?? "");

/** A capture section: in the layout, invisible (opacity 0 still paints it), never interactive. */
const PDF_SECTION_STYLE: React.CSSProperties = { opacity: 0, pointerEvents: "none" };

interface ComparisonResultsAreaProps {
  comparison: ComparisonView;
  darkMode: boolean;
}

/**
 * Below Comparison Setup: Comparison Summary (NXT-77208) → KPI Comparison (NXT-77210, with the
 * analysis filters and materiality note in its title row). The Performance Trend (NXT-77211)
 * opens inline under the focused KPI's row, so there is no separate trend panel.
 */
export const ComparisonResultsArea: React.FC<ComparisonResultsAreaProps> = ({
  comparison,
  darkMode,
}) => {
  const expandedSections = useComparisonStore((s) => s.expandedSections);
  const toggleSection = useComparisonStore((s) => s.toggleSection);
  const focusedKpi = useComparisonStore((s) => s.focusedKpi);
  const setFocusedKpi = useComparisonStore((s) => s.setFocusedKpi);
  const needsAttentionOnly = useComparisonStore((s) => s.needsAttentionOnly);
  const kpiFilter = useComparisonStore((s) => s.kpiFilter);
  const captureRef = useRef<HTMLDivElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const isPdfExporting = useComparisonStore((s) => s.isPdfExporting);
  const finishPdfExport = useComparisonStore((s) => s.finishPdfExport);
  const setPdfUnavailableReason = useComparisonStore((s) => s.setPdfUnavailableReason);
  const userName = useStore((s) => s.cachedProfile?.name);
  const districtName = useStore((s) => s.user?.district_name);

  const leftContext = comparison.left.context;
  const rightContext = comparison.right.context;
  const sideShortNames = useMemo<[string, string]>(
    () =>
      leftContext && rightContext
        ? getSideShortNames(
            {
              label: leftContext.label,
              siteLabel: leftContext.siteLabel,
              timeframeLabel: leftContext.timeframe.label,
            },
            {
              label: rightContext.label,
              siteLabel: rightContext.siteLabel,
              timeframeLabel: rightContext.timeframe.label,
            },
          )
        : ["", ""],
    [leftContext, rightContext],
  );

  // ─── Site Drivers (NXT-77212) ───
  // Applies when at least one side resolves to more than one (authorized) site.
  const multiSite = useMemo<[boolean, boolean]>(
    () => [(leftContext?.siteIds.length ?? 0) > 1, (rightContext?.siteIds.length ?? 0) > 1],
    [leftContext, rightContext],
  );
  const siteDriversApply = comparison.bothSidesSet && (multiSite[0] || multiSite[1]);
  const [siteDriversKpiId, setSiteDriversKpiId] = useState<number | null>(null);
  const closeSiteDrivers = useCallback(() => setSiteDriversKpiId(null), []);
  const currentRow = siteDriversKpiId === null ? null : comparison.rows.find((r) => r.benchmarkId === siteDriversKpiId) ?? null;
  // While the comparison reloads (rows are empty), keep the drawer on its KPI; it refreshes in place.
  const lastRowRef = useRef<ComparisonRow | null>(null);
  if (currentRow) lastRowRef.current = currentRow;
  const drawerRow = siteDriversKpiId === null ? null : currentRow ?? (comparison.isLoading ? lastRowRef.current : null);

  // Close the drawer when Site Drivers no longer applies or its KPI left the current scope.
  useEffect(() => {
    if (siteDriversKpiId === null) return;
    if (!siteDriversApply || (!comparison.isLoading && !currentRow)) setSiteDriversKpiId(null);
  }, [siteDriversKpiId, siteDriversApply, comparison.isLoading, currentRow]);

  // ─── KPI Comparison Copy (NXT-78453) ───
  // Same CopyMenu as the Dashboard's School Performance grid. Both copies are exactly the rows in
  // scope (authorized KPIs, KPI filter, Needs Attention) in the current orientation.
  // Copy Data and Download CSV (NXT-78456) share one builder, so they always hold the same content.
  const buildKpiTable = useCallback(
    () =>
      leftContext && rightContext
        ? buildKpiTableCopy({
            rows: comparison.rows,
            left: leftContext,
            right: rightContext,
            sideShortNames,
            multiSite,
            kpiFilter,
            needsAttentionOnly,
          })
        : null,
    [comparison.rows, leftContext, rightContext, sideShortNames, multiSite, kpiFilter, needsAttentionOnly],
  );

  const copyKpiTableData = useCallback(async () => {
    const table = buildKpiTable();
    if (!table) return;
    try {
      await navigator.clipboard.writeText(toKpiTableTsv(table));
      toast.success(getKpiCopySuccessMessage(table.rows.length));
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    }
  }, [buildKpiTable]);

  // Download CSV (NXT-78456): built on click, so the file name has the date of the download.
  const downloadKpiTableCsv = useCallback(() => {
    const table = buildKpiTable();
    if (!table) return;
    try {
      CSVRenderer(toKpiTableCsvData(table));
    } catch {
      toast.error(KPI_TABLE_DOWNLOAD_FAILED_MESSAGE);
    }
  }, [buildKpiTable]);

  // Same flow as the Dashboard's School Performance Copy Image: render a capture layer (context
  // header + the table with full descriptions), capture it, then remove it. The live table is untouched.
  const copyKpiTableImage = useCallback(async () => {
    try {
      flushSync(() => setIsCapturing(true));
      await new Promise((r) => requestAnimationFrame(r));
      if (!captureRef.current) throw new Error("capture layer not rendered");
      const el = captureRef.current;
      const success = await copyComparisonImage(el, darkMode);
      if (!success) throw new Error("copy failed");
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    } finally {
      setIsCapturing(false);
    }
  }, [darkMode]);

  // ─── Page PDF (NXT-78456) ───
  // The header Download is enabled only once there is a result to download (both sides set is
  // checked by the header itself).
  const pdfUnavailableReason = comparison.isLoading
    ? "Wait for the comparison to finish loading to download it"
    : comparison.result.error || !comparison.model
      ? "Data is unavailable for this comparison"
      : null;
  useEffect(() => {
    setPdfUnavailableReason(pdfUnavailableReason);
  }, [pdfUnavailableReason, setPdfUnavailableReason]);

  // Requested from the header: the capture sections render in this pass (and the open trend
  // renders its own), then each is captured in the light theme, one PDF page per section.
  useEffect(() => {
    if (!isPdfExporting) return;
    const run = async () => {
      try {
        if (!leftContext || !rightContext) throw new Error("comparison not ready");
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-comparison-pdf]"))
          .flatMap((el) => {
            const kind = el.dataset.comparisonPdf;
            return isPdfSectionKind(kind) ? [{ el, kind }] : [];
          })
          .sort((a, b) => PDF_SECTION_ORDER.indexOf(a.kind) - PDF_SECTION_ORDER.indexOf(b.kind));
        const pages: ComparisonPdfPage[] = [];
        for (const { el, kind } of sections) {
          if (kind === "trend") await waitForChart(el);
          pages.push({
            heading: PDF_SECTION_HEADINGS[kind],
            headingNote: el.dataset.comparisonPdfNote,
            image: await captureComparisonPdfImage(el),
          });
        }
        saveComparisonPdf({
          subtitle: `${leftContext.label} vs ${rightContext.label}`,
          districtName: (storage.get("regionName") as string | null) || districtName,
          userName,
          pages,
        });
      } catch (error) {
        logger.warn("Performance Comparison PDF failed", { message: error instanceof Error ? error.message : String(error) });
        toast.error(PDF_DOWNLOAD_FAILED_MESSAGE);
      } finally {
        finishPdfExport();
      }
    };
    void run();
    // Runs once per request; the sections rendered for it hold the state being downloaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPdfExporting]);

  if (!comparison.bothSidesSet) {
    return (
      <div
        className={`rounded-xl border border-dashed p-10 flex flex-col items-center gap-3 text-center ${
          darkMode
            ? "border-gray-700 bg-gray-800/50"
            : "border-gray-300 bg-white"
        }`}
      >
        <GitCompareArrows
          className={`w-8 h-8 ${darkMode ? "text-gray-500" : "text-gray-400"}`}
        />
        <p
          className={`text-sm font-medium ${darkMode ? "text-gray-300" : "text-gray-600"}`}
        >
          {EMPTY_COMPARISON_PROMPT}
        </p>
      </div>
    );
  }

  const { model, isLoading } = comparison;
  const hasError = Boolean(comparison.result.error);

  /**
   * Loading / error / content for a section, so both sections behave the same way. Each section
   * shows its own content-shaped skeleton while the comparison loads. A new selection never keeps
   * the previous selection's results on screen (see useKpiComparison), so a refresh shows the
   * skeleton too.
   */
  const sectionBody = (
    skeleton: React.ReactNode,
    content: (loaded: NonNullable<typeof model>) => React.ReactNode,
  ) => {
    if (isLoading) return skeleton;
    if (hasError || !model) {
      return (
        <ComparisonLoadError
          message="Data is currently unavailable for this comparison."
          onRetry={comparison.result.retry}
          darkMode={darkMode}
        />
      );
    }
    return content(model);
  };
  // Placeholder rows ≈ the rows to come (KPI filter), within a sensible range.
  const skeletonRows = Math.min(Math.max(comparison.kpisInScope.length, 3), 8);

  return (
    <>
      <CollapsiblePanel
        title="Comparison Summary"
        isExpanded={expandedSections.summary}
        onToggle={() => toggleSection("summary")}
        darkMode={darkMode}
      >
        {sectionBody(<ComparisonSummarySkeleton sideShortNames={sideShortNames} darkMode={darkMode} />, () => (
          <ComparisonSummary
            summary={comparison.summary}
            sideShortNames={sideShortNames}
            darkMode={darkMode}
          />
        ))}
      </CollapsiblePanel>

      <CollapsiblePanel
        title="KPI Comparison"
        isExpanded={expandedSections.kpiComparison}
        onToggle={() => toggleSection("kpiComparison")}
        darkMode={darkMode}
        titleAddon={
          <InfoTip label="How changes are classified" text={MATERIALITY_NOTE} />
        }
        actions={
          <>
            <ComparisonFilters
              availableKpis={comparison.availableKpis}
              darkMode={darkMode}
            />
            <CopyMenu
              onCopyData={copyKpiTableData}
              onCopyImage={copyKpiTableImage}
              disabled={isLoading || hasError || !model || comparison.rows.length === 0}
              closeOnEscape
            >
              <ExportMenuItem
                icon={<FileSpreadsheet aria-hidden="true" size={18} className="text-emerald-600 group-hover:text-emerald-700 dark:text-emerald-400" />}
                title="Download CSV"
                subtext={getKpiTableDownloadSubtext(comparison.rows.length)}
                onSelect={downloadKpiTableCsv}
              />
            </CopyMenu>
          </>
        }
      >
        {sectionBody(
          <ComparisonKpiTableSkeleton
            leftLabel={leftContext?.label ?? ""}
            rightLabel={rightContext?.label ?? ""}
            showSiteDrivers={siteDriversApply}
            rows={skeletonRows}
            darkMode={darkMode}
          />,
          () =>
            leftContext && rightContext ? (
              <div className="relative">
                {/* Capture layer (Copy Image): opacity-0 keeps it invisible but the browser fully paints it. */}
                {isCapturing && (
                  <div
                    ref={captureRef}
                    aria-hidden="true"
                    style={{ opacity: 0, pointerEvents: "none", position: "absolute", top: 0, left: 0, width: "100%", zIndex: 1 }}
                    className={`${darkMode ? "bg-gray-800" : "bg-white"} rounded-lg p-4`}
                  >
                    <KpiTableCaptureHeader
                      left={leftContext}
                      right={rightContext}
                      filters={getCopyFilterContext(kpiFilter, needsAttentionOnly)}
                      darkMode={darkMode}
                    />
                    <ComparisonKpiTable
                      rows={comparison.rows}
                      leftSide={leftContext}
                      rightSide={rightContext}
                      sideShortNames={sideShortNames}
                      focusedKpi={null}
                      onFocusKpi={() => {}}
                      needsAttentionOnly={needsAttentionOnly}
                      darkMode={darkMode}
                      siteDrivers={{ multiSite, onViewSites: () => {} }}
                      expandDescriptions
                    />
                  </div>
                )}
                <ComparisonKpiTable
                  rows={comparison.rows}
                  leftSide={leftContext}
                  rightSide={rightContext}
                  sideShortNames={sideShortNames}
                  focusedKpi={focusedKpi}
                  onFocusKpi={setFocusedKpi}
                  needsAttentionOnly={needsAttentionOnly}
                  darkMode={darkMode}
                  // NXT-77211: the trend opens under the focused row; the panel loads its KPI on demand.
                  renderExpanded={(row) => (
                    <PerformanceTrendPanel
                      row={row}
                      comparisonRequest={comparison.result.request}
                      left={leftContext}
                      right={rightContext}
                      darkMode={darkMode}
                      onClose={() => setFocusedKpi(null)}
                    />
                  )}
                  siteDrivers={{ multiSite, onViewSites: (row) => setSiteDriversKpiId(row.benchmarkId) }}
                />
              </div>
            ) : null,
        )}
      </CollapsiblePanel>

      {/* Page PDF capture sections (NXT-78456): the current analysis without controls, in the light
          theme, rendered only while the PDF is made. The open trend adds its own section. */}
      {isPdfExporting && model && leftContext && rightContext && (
        <div aria-hidden="true" style={{ position: "fixed", top: 0, left: 0, width: 1280, pointerEvents: "none", zIndex: -1 }}>
          <div data-comparison-pdf="summary" style={PDF_SECTION_STYLE} className="bg-white p-4">
            <KpiTableCaptureHeader
              title="Performance Comparison"
              left={leftContext}
              right={rightContext}
              filters={getCopyFilterContext(kpiFilter, needsAttentionOnly)}
              darkMode={false}
            />
            <ComparisonSummary summary={comparison.summary} sideShortNames={sideShortNames} darkMode={false} />
          </div>
          {(comparison.rows.length ? chunkRows(comparison.rows, PDF_ROWS_PER_PAGE) : [[]]).map((rows, index, pages) => {
            const first = index * PDF_ROWS_PER_PAGE + 1;
            return (
              <div
                key={index}
                data-comparison-pdf="kpi-table"
                data-comparison-pdf-note={
                  pages.length > 1 ? `KPIs ${first}–${first + rows.length - 1} of ${comparison.rows.length}` : undefined
                }
                style={PDF_SECTION_STYLE}
                className="bg-white p-4"
              >
                <ComparisonKpiTable
                  rows={rows}
                  leftSide={leftContext}
                  rightSide={rightContext}
                  sideShortNames={sideShortNames}
                  focusedKpi={null}
                  onFocusKpi={() => {}}
                  needsAttentionOnly={needsAttentionOnly}
                  darkMode={false}
                  siteDrivers={{ multiSite, onViewSites: () => {} }}
                  expandDescriptions
                />
              </div>
            );
          })}
        </div>
      )}

      <SiteDriversDrawer
        row={drawerRow}
        comparisonRequest={comparison.result.request}
        leftLabel={leftContext?.label ?? ""}
        rightLabel={rightContext?.label ?? ""}
        copySides={leftContext && rightContext ? { left: leftContext, right: rightContext } : null}
        sideShortNames={sideShortNames}
        siteLabel={rightContext?.siteLabel ?? "Sites"}
        darkMode={darkMode}
        onClose={closeSiteDrivers}
      />
    </>
  );
};
