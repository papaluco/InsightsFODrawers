import React, { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FileImage, FileSpreadsheet, X } from "lucide-react";
import { CopyMenu } from "../common/CopyMenu";
import { toast } from "../common/Toast";
import { CSVRenderer } from "../reports/CSVRenderer";
import { ExportMenuItem } from "./ComparisonExportMenuItem";
import { copyComparisonImage, downloadComparisonImage, waitForChart } from "./comparisonImageCopy";
import { COPY_FAILED_MESSAGE, getCopySideContext, type KpiTableCopySide } from "./comparisonKpiTableCopy";
import type { ComparisonRow } from "./comparisonMapper";
import type { KpiComparisonRequest } from "./comparisonTypes";
import { ComparisonLoadError, PerformanceTrendSkeleton, TrendIntervalSelectorSkeleton } from "./ComparisonSkeletons";
import { ComparisonTrendChart } from "./ComparisonTrendChart";
import {
  getNoTrendDataMessage,
  getSelectedIntervalOption,
  getTrendIntervalOptions,
  getTrendPartialNotes,
  resolveTrendPanelState,
  TREND_UNAVAILABLE_MESSAGE,
} from "./performanceTrendMapper";
import {
  buildTrendCopy,
  getTrendCopyDisabledReason,
  getTrendCopyTitle,
  getTrendDownloadFileName,
  toTrendCsvData,
  toTrendTsv,
  TREND_COPY_SUCCESS,
  TREND_DOWNLOAD_FAILED_MESSAGE,
} from "./performanceTrendCopy";
import type { PerformanceTrendResponse } from "./performanceTrendTypes";
import { TrendIntervalSelector } from "./TrendIntervalSelector";
import { useComparisonStore } from "./useComparisonStore";
import { usePerformanceTrend } from "./usePerformanceTrend";

/** Copy Image header (NXT-78455): the context a pasted image needs. Same text as the Copy Data context. */
const TrendCaptureHeader: React.FC<{
  kpiName: string;
  intervalLabel: string | null;
  left: KpiTableCopySide;
  right: KpiTableCopySide;
  darkMode: boolean;
}> = ({ kpiName, intervalLabel, left, right, darkMode }) => {
  const muted = darkMode ? "text-gray-400" : "text-gray-500";
  const strong = darkMode ? "text-gray-100" : "text-gray-900";
  return (
    <div className="mb-3 flex flex-col gap-1.5">
      <h3 className={`text-lg font-semibold ${strong}`}>
        Performance Comparison · {getTrendCopyTitle(kpiName)}
        {intervalLabel && <span className={`font-normal ${muted}`}> by {intervalLabel.toLowerCase()}</span>}
      </h3>
      {[left, right].map((side, i) => {
        const context = getCopySideContext(side);
        return (
          <p key={i} className={`text-sm ${muted}`}>
            <span className={`font-semibold ${strong}`}>{context.label}</span>
            {` — Sites: ${context.sites} · Timeframe: ${context.timeframe} (${context.dates})`}
          </p>
        );
      })}
    </div>
  );
};

interface PerformanceTrendPanelProps {
  row: ComparisonRow;
  /** The current KpiComparison request; the trend uses the same sides and scope. */
  comparisonRequest: KpiComparisonRequest | null;
  /** Sides in the current orientation; also the Copy context (NXT-78455). */
  left: KpiTableCopySide;
  right: KpiTableCopySide;
  darkMode: boolean;
  onClose: () => void;
}

/**
 * Performance Trend for the expanded KPI row (NXT-77211), shown inline under that row of the KPI
 * Comparison table. It mounts only while the row is expanded, so the trend API is called on
 * demand for that one KPI, never for every KPI on page load.
 *
 * States: loading, error, trend unavailable (no comparable intervals), no data, chart.
 * Copy Data, Copy Image, Download CSV and Download PNG (NXT-78455, per the approved UX) are
 * enabled only while the chart is shown.
 */
export const PerformanceTrendPanel: React.FC<PerformanceTrendPanelProps> = ({
  row,
  comparisonRequest,
  left,
  right,
  darkMode,
  onClose,
}) => {
  const trendIntervalId = useComparisonStore((s) => s.trendIntervalId);
  const setTrendIntervalId = useComparisonStore((s) => s.setTrendIntervalId);
  const isPdfExporting = useComparisonStore((s) => s.isPdfExporting);
  const trend = usePerformanceTrend(comparisonRequest, row.benchmarkId, trendIntervalId);

  // Keep the last settled response for this KPI so the interval selector stays in place while a
  // new interval loads (the panel remounts for another KPI, which clears it).
  const lastDataRef = useRef<PerformanceTrendResponse | null>(null);
  if (trend.data) lastDataRef.current = trend.data;
  if (trend.error) lastDataRef.current = null;
  const selectorData = trend.data ?? lastDataRef.current;

  const intervalOptions = useMemo(() => getTrendIntervalOptions(selectorData?.intervalList ?? null), [selectorData]);
  const selectedOption = getSelectedIntervalOption(intervalOptions, selectorData?.selectedIntervalId ?? null);
  // While a new interval loads, show the one the user just picked.
  const shownIntervalId = trend.isLoading && trendIntervalId !== null ? trendIntervalId : selectorData?.selectedIntervalId ?? null;

  const showTargets = !row.isInformational;
  const view = useMemo(
    () => resolveTrendPanelState({ isLoading: trend.isLoading, error: trend.error, data: trend.data }, showTargets),
    [trend.isLoading, trend.error, trend.data, showTargets],
  );
  const partialNotes = useMemo(
    () => getTrendPartialNotes({ label: left.label, timeframe: left.timeframe }, { label: right.label, timeframe: right.timeframe }),
    [left, right],
  );

  const captureRef = useRef<HTMLDivElement>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const copyDisabledReason = getTrendCopyDisabledReason(view.kind);
  const intervalLabel = selectedOption?.label ?? null;
  const unit = trend.data?.unitText ?? row.unit;

  // The trend currently displayed (the chart's rows), shared by Copy Data and Download CSV; never a new request.
  const buildContent = () =>
    view.kind === "chart"
      ? buildTrendCopy({ kpiName: row.name, intervalLabel, left, right, chart: view.chart, unit, showTargets, partialNotes })
      : null;

  const copyData = async () => {
    const content = buildContent();
    if (!content) return;
    try {
      await navigator.clipboard.writeText(toTrendTsv(content));
      toast.success(TREND_COPY_SUCCESS);
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    }
  };

  // Built on click, so the file name has the date of the download.
  const downloadCsv = () => {
    const content = buildContent();
    if (!content) return;
    try {
      CSVRenderer(toTrendCsvData(content, row.name));
    } catch {
      toast.error(TREND_DOWNLOAD_FAILED_MESSAGE);
    }
  };

  // Same flow as the KPI Comparison and Site Drivers Copy Image: render a capture layer (context
  // header, the chart and its partial notes), capture it, then remove it. The live chart is untouched.
  // Copy Image and Download PNG share it.
  const withCaptureLayer = async (capture: (el: HTMLElement) => Promise<void>) => {
    if (view.kind !== "chart") return;
    try {
      flushSync(() => setIsCapturing(true));
      if (!captureRef.current) throw new Error("capture layer not rendered");
      await waitForChart(captureRef.current);
      await capture(captureRef.current);
    } finally {
      setIsCapturing(false);
    }
  };

  const copyImage = async () => {
    try {
      await withCaptureLayer(async (el) => {
        if (!(await copyComparisonImage(el, darkMode))) throw new Error("copy failed");
        toast.success(TREND_COPY_SUCCESS);
      });
    } catch {
      toast.error(COPY_FAILED_MESSAGE);
    }
  };

  const downloadPng = async () => {
    try {
      await withCaptureLayer((el) => downloadComparisonImage(el, darkMode, getTrendDownloadFileName(row.name, "png")));
    } catch {
      toast.error(TREND_DOWNLOAD_FAILED_MESSAGE);
    }
  };

  const muted = darkMode ? "text-gray-400" : "text-gray-500";
  const message = (content: React.ReactNode, tone: "muted" | "error" = "muted") => (
    <div
      className={`rounded-lg border border-dashed px-4 py-6 text-center text-sm flex items-center justify-center gap-2 ${
        darkMode ? "border-gray-600 bg-gray-900/30" : "border-gray-200 bg-gray-50"
      } ${tone === "error" ? (darkMode ? "text-red-400" : "text-red-600") : muted}`}
    >
      {content}
    </div>
  );

  // The chart and its partial notes; also rendered in the light theme for the page PDF (NXT-78456).
  const renderChart = (chart: Extract<typeof view, { kind: "chart" }>["chart"], isDark: boolean) => (
    <div className="flex flex-col gap-3">
      <ComparisonTrendChart
        data={chart}
        unit={unit}
        leftLabel={left.label}
        rightLabel={right.label}
        xAxisTitle={trend.data?.xAxis ?? ""}
        showTargets={showTargets}
        darkMode={isDark}
      />
      {/* At most one note per side, left then right; keyed by position since two labels can match. */}
      {partialNotes.map((note, index) => (
        <p key={index} className={`text-xs italic ${isDark ? "text-gray-400" : "text-gray-500"}`}>
          {note}
        </p>
      ))}
    </div>
  );

  let body: React.ReactNode;
  if (view.kind === "loading") {
    // Opening the trend, another interval, or a comparison change: chart-shaped skeleton.
    body = <PerformanceTrendSkeleton showTargets={showTargets} darkMode={darkMode} />;
  } else if (view.kind === "error") {
    body = message(
      <ComparisonLoadError
        message={`The trend is currently unavailable for ${row.name}.`}
        onRetry={trend.retry}
        darkMode={darkMode}
      />,
    );
  } else if (view.kind === "unavailable") {
    body = message(TREND_UNAVAILABLE_MESSAGE);
  } else if (view.kind === "noData") {
    body = message(getNoTrendDataMessage(row.name));
  } else {
    body = renderChart(view.chart, darkMode);
  }

  return (
    <div
      className={`relative rounded-lg border p-4 shadow-sm ${
        darkMode ? "border-indigo-900/60 bg-gray-800" : "border-indigo-100 bg-white"
      }`}
    >
      {/* Capture layer (Copy Image): opacity-0 keeps it invisible but the browser fully paints it. */}
      {isCapturing && view.kind === "chart" && (
        <div
          ref={captureRef}
          aria-hidden="true"
          style={{ opacity: 0, pointerEvents: "none", position: "absolute", top: 0, left: 0, width: "100%", zIndex: 1 }}
          className={`${darkMode ? "bg-gray-800" : "bg-white"} rounded-lg p-4`}
        >
          <TrendCaptureHeader kpiName={row.name} intervalLabel={intervalLabel} left={left} right={right} darkMode={darkMode} />
          {body}
        </div>
      )}
      {/* Page PDF section (NXT-78456): the trend as displayed (chart, interval, partial notes) in the
          light theme, rendered only while the PDF is made and only when the chart is shown. */}
      {isPdfExporting && view.kind === "chart" && (
        <div
          data-comparison-pdf="trend"
          data-comparison-pdf-note={row.name}
          aria-hidden="true"
          style={{ opacity: 0, pointerEvents: "none", position: "absolute", top: 0, left: 0, width: "100%", zIndex: 1 }}
          className="bg-white rounded-lg p-4"
        >
          <TrendCaptureHeader kpiName={row.name} intervalLabel={intervalLabel} left={left} right={right} darkMode={false} />
          {renderChart(view.chart, false)}
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className={`text-sm font-semibold ${darkMode ? "text-gray-100" : "text-gray-900"}`}>
          {row.name} trend
          {selectedOption && !trend.isLoading && (
            <span className={`font-normal ${muted}`}> by {selectedOption.label.toLowerCase()}</span>
          )}
        </p>
        <div className="flex items-center gap-2">
          {/* First load has no interval list yet: a selector-shaped placeholder holds its place. */}
          {!selectorData && trend.isLoading && <TrendIntervalSelectorSkeleton />}
          {selectorData && (
            <TrendIntervalSelector
              options={intervalOptions}
              selectedIntervalId={shownIntervalId}
              onChange={setTrendIntervalId}
              disabled={trend.isLoading}
              darkMode={darkMode}
            />
          )}
          <CopyMenu
            onCopyData={copyData}
            onCopyImage={copyImage}
            disabled={copyDisabledReason !== null}
            disabledReason={copyDisabledReason ?? undefined}
            closeOnEscape
          >
            <ExportMenuItem
              icon={<FileSpreadsheet aria-hidden="true" size={18} className="text-emerald-600 group-hover:text-emerald-700 dark:text-emerald-400" />}
              title="Download CSV"
              subtext="Trend data for this KPI"
              onSelect={downloadCsv}
            />
            <ExportMenuItem
              icon={<FileImage aria-hidden="true" size={18} className="text-indigo-500 dark:text-indigo-300" />}
              title="Download PNG"
              subtext="Image of the trend chart"
              onSelect={downloadPng}
            />
          </CopyMenu>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Hide ${row.name} trend`}
            title="Hide trend (Esc)"
            className={`rounded-full p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              darkMode ? "text-gray-400 hover:bg-gray-700 hover:text-gray-200" : "text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            }`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      {body}
    </div>
  );
};
