import React from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { LoadingSkeleton } from "../common/LoadingStates";
import { ComparisonSummaryColumns, ComparisonSummaryHeading } from "./ComparisonSummary";

/**
 * Content-aware loading placeholders for Performance Comparison. They mirror the loaded layouts
 * (same containers, paddings, headers and column widths) so content replaces them without a
 * layout shift. Bars use the shared LoadingSkeleton (Insights pulse, off under reduced motion).
 * Display only: they never trigger a request; the hooks' loading state decides when they show.
 */

const Bar: React.FC<{ className: string }> = ({ className }) => <LoadingSkeleton className={className} />;

/** Screen readers hear one "Loading …" message instead of the placeholder shapes. */
const LoadingRegion: React.FC<{ label: string; className?: string; children: React.ReactNode }> = ({
  label,
  className,
  children,
}) => (
  <div role="status" aria-busy="true" aria-live="polite">
    <span className="sr-only">{label}</span>
    {/* Layout classes go on the placeholders' direct parent, so grids and gaps apply to them. */}
    <div aria-hidden="true" className={className}>
      {children}
    </div>
  </div>
);

// ─── Comparison Setup ──────────────────────────────────────────────────────

/** One side panel (Sites + Timeframe selectors, generated label) while site / timeframe options load. */
export const ComparisonSidePanelSkeleton: React.FC<{ darkMode: boolean }> = ({ darkMode }) => (
  <LoadingRegion
    label="Loading comparison options…"
    className={`min-w-0 rounded-lg border p-4 ${darkMode ? "bg-gray-900/40 border-gray-700" : "bg-gray-50 border-gray-200"}`}
  >
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        {["w-44", "w-40"].map((width) => (
          <div key={width} className="flex flex-col gap-1.5">
            <Bar className="h-2.5 w-12" />
            <Bar className={`h-9 ${width} rounded-lg`} />
          </div>
        ))}
      </div>
      <div className={`min-h-[3rem] border-t pt-3 ${darkMode ? "border-gray-700" : "border-gray-200"}`}>
        <Bar className="h-5 w-56 max-w-full" />
      </div>
    </div>
  </LoadingRegion>
);

// ─── Comparison Summary ────────────────────────────────────────────────────

/**
 * Performance change (left) and Target attainment (right), in the Summary's own two-column
 * layout, with the real headings and side names and placeholders for the counts.
 */
export const ComparisonSummarySkeleton: React.FC<{ sideShortNames: [string, string]; darkMode: boolean }> = ({
  sideShortNames,
  darkMode,
}) => {
  const strong = darkMode ? "text-gray-100" : "text-gray-900";
  const faint = darkMode ? "text-gray-500" : "text-gray-400";
  return (
    <LoadingRegion label="Loading comparison summary…">
      <ComparisonSummaryColumns
        darkMode={darkMode}
        left={
          <>
            <ComparisonSummaryHeading section="performance" showInfo={false} darkMode={darkMode} />
            {/* "N KPIs compared" */}
            <Bar className="h-4 w-28" />
            {/* "4 Improved, 10 Comparable, 1 Declined." */}
            <div className="flex flex-wrap items-center gap-2">
              {["w-24", "w-28", "w-24"].map((width, i) => (
                <Bar key={i} className={`h-4 ${width}`} />
              ))}
            </div>
          </>
        }
        right={
          <>
            <ComparisonSummaryHeading section="attainment" showInfo={false} darkMode={darkMode} />
            {/* "<side> — 8 of 13 KPIs meeting target · 62%" per side */}
            <ul className="flex flex-col gap-1.5">
              {sideShortNames.map((name, i) => (
                <li key={i} className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                  {name ? <span className={`font-semibold ${strong}`}>{name}</span> : <Bar className="h-4 w-24" />}
                  <span className={faint}>—</span>
                  <Bar className="h-4 w-40" />
                  <span className={faint}>·</span>
                  <Bar className="h-4 w-10" />
                </li>
              ))}
            </ul>
          </>
        }
      />
    </LoadingRegion>
  );
};

// ─── KPI Comparison table ──────────────────────────────────────────────────

interface ComparisonKpiTableSkeletonProps {
  leftLabel: string;
  rightLabel: string;
  /** Same rule as the loaded table: the Site Drivers column shows when either side is multi-site. */
  showSiteDrivers: boolean;
  /** Placeholder rows; the caller passes the KPIs in scope so the height is close to the result. */
  rows: number;
  darkMode: boolean;
}

/** The KPI Comparison table with its real header (same widths) and placeholder rows. */
export const ComparisonKpiTableSkeleton: React.FC<ComparisonKpiTableSkeletonProps> = ({
  leftLabel,
  rightLabel,
  showSiteDrivers,
  rows,
  darkMode,
}) => {
  const th = `px-3 py-3 text-left text-xs font-medium uppercase tracking-wider align-bottom ${
    darkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const sideHeading = `block normal-case tracking-normal text-sm font-semibold ${darkMode ? "text-gray-100" : "text-gray-800"}`;
  const divide = darkMode ? "divide-gray-700" : "divide-gray-200";
  const valueCell = (
    <td className="px-3 py-3 align-top">
      <div className="flex flex-col gap-1.5">
        <Bar className="h-4 w-20" />
        <Bar className="h-3 w-16" />
      </div>
    </td>
  );

  return (
    <LoadingRegion
      label="Loading KPI comparison…"
      className={`rounded-lg border shadow-sm ${darkMode ? "border-gray-700 bg-gray-800" : "border-gray-200 bg-white"}`}
    >
      <div className="overflow-x-auto">
        <table className={`${showSiteDrivers ? "min-w-[1250px]" : "min-w-[1070px]"} w-full divide-y ${divide}`}>
          <thead className={darkMode ? "bg-gray-900/40" : "bg-gray-50"}>
            <tr>
              <th className={`${th} w-48`}>KPI</th>
              <th className={`${th} min-w-[140px]`}>
                <span className={sideHeading}>{leftLabel}</span>
                Actual · Target
              </th>
              <th className={`${th} min-w-[140px]`}>
                <span className={sideHeading}>{rightLabel}</span>
                Actual · Target
              </th>
              <th className={`${th} w-[150px]`}>Change</th>
              <th className={`${th} min-w-[160px]`}>Target Status</th>
              <th className={`${th} min-w-[380px]`}>Performance</th>
              {showSiteDrivers && <th className={`${th} min-w-[180px]`}>Site Drivers</th>}
            </tr>
          </thead>
          <tbody className={`divide-y ${divide}`}>
            {Array.from({ length: rows }).map((_, i) => (
              <tr key={i}>
                <td className="px-3 py-3 align-top">
                  <Bar className={`h-4 ${i % 2 ? "w-24" : "w-32"}`} />
                </td>
                {valueCell}
                {valueCell}
                <td className="px-3 py-3 align-top">
                  <Bar className="h-4 w-20" />
                </td>
                <td className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-1.5">
                    {[0, 1].map((line) => (
                      <div key={line} className="flex items-center gap-1.5">
                        <Bar className="h-3.5 w-3.5 rounded-full" />
                        <Bar className="h-3 w-24" />
                      </div>
                    ))}
                  </div>
                </td>
                <td className="px-3 py-3 align-top">
                  <div className="flex flex-col gap-2">
                    <Bar className="h-5 w-24 rounded-full" />
                    <Bar className="h-3 w-full" />
                    <Bar className="h-3 w-2/3" />
                  </div>
                </td>
                {showSiteDrivers && (
                  <td className="px-3 py-3 align-top">
                    <div className="flex flex-col gap-1.5">
                      <Bar className="h-3 w-28" />
                      <Bar className="h-3 w-20" />
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </LoadingRegion>
  );
};

// ─── Site Drivers drawer ───────────────────────────────────────────────────

const SITE_DRIVERS_SKELETON_ROWS = 6;

/**
 * A Site Drivers table card (title, per-side summary, Copy) with Site / Actual / Target /
 * Target Status / Variance columns. Matched vs separate tables is only known once loaded, so one
 * card stands in for either.
 */
export const SiteDriversSkeleton: React.FC<{ darkMode: boolean }> = ({ darkMode }) => {
  const border = darkMode ? "border-gray-700" : "border-gray-200";
  const divide = darkMode ? "divide-gray-700" : "divide-gray-200";
  const th = `px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider align-bottom ${
    darkMode ? "text-gray-400" : "text-gray-500"
  }`;
  const td = "px-3 py-2.5 align-top";
  return (
    <LoadingRegion label="Loading site results…" className="flex flex-col gap-5">
      <section className={`rounded-lg border shadow-sm ${darkMode ? "bg-gray-800 border-gray-700" : "bg-white border-gray-200"}`}>
        <div className={`px-4 py-3 border-b ${border} flex items-start justify-between gap-4`}>
          <div className="flex flex-col gap-1.5 min-w-0">
            <Bar className="h-4 w-40" />
            <Bar className="h-3 w-64 max-w-full" />
          </div>
          <Bar className="h-8 w-8 rounded-lg" />
        </div>
        <div className="overflow-x-auto">
          <table className={`min-w-[560px] w-full divide-y ${divide}`}>
            <thead className={darkMode ? "bg-gray-900/40" : "bg-gray-50"}>
              <tr>
                <th className={th}>Site</th>
                <th className={th}>Actual</th>
                <th className={th}>Target</th>
                <th className={th}>Target Status</th>
                <th className={th}>Variance from target</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${divide}`}>
              {Array.from({ length: SITE_DRIVERS_SKELETON_ROWS }).map((_, i) => (
                <tr key={i}>
                  <td className={td}>
                    <Bar className={`h-4 ${i % 3 === 0 ? "w-44" : i % 3 === 1 ? "w-36" : "w-40"}`} />
                  </td>
                  <td className={td}>
                    <Bar className="h-4 w-16" />
                  </td>
                  <td className={td}>
                    <Bar className="h-4 w-14" />
                  </td>
                  <td className={td}>
                    <div className="flex items-center gap-1.5">
                      <Bar className="h-3.5 w-3.5 rounded-full" />
                      <Bar className="h-3 w-12" />
                    </div>
                  </td>
                  <td className={td}>
                    <Bar className="h-4 w-20" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <Bar className="h-3 w-3/4" />
    </LoadingRegion>
  );
};

// ─── Performance Trend ─────────────────────────────────────────────────────

/**
 * Placeholder bar pairs (left, right) for a gentle, obviously fake trend. Static class names so
 * Tailwind generates them; the plot is about 280px tall.
 */
const TREND_SKELETON_BARS: ReadonlyArray<[string, string]> = [
  ["h-[120px]", "h-[150px]"],
  ["h-[165px]", "h-[140px]"],
  ["h-[135px]", "h-[180px]"],
  ["h-[190px]", "h-[170px]"],
  ["h-[160px]", "h-[205px]"],
  ["h-[180px]", "h-[165px]"],
  ["h-[145px]", "h-[195px]"],
  ["h-[205px]", "h-[185px]"],
];

/** The interval selector (segmented control) before the first response lists the intervals. */
export const TrendIntervalSelectorSkeleton: React.FC = () => <Bar className="h-7 w-44 rounded-lg" />;

/**
 * Performance Trend chart: legend (two sides, plus target when shown), Y-axis labels, gridlines,
 * grouped bar pairs and X-axis labels, at the loaded chart's 340px plot height.
 */
export const PerformanceTrendSkeleton: React.FC<{ showTargets: boolean; darkMode: boolean }> = ({ showTargets, darkMode }) => {
  const grid = darkMode ? "border-gray-700" : "border-gray-200";
  return (
    <LoadingRegion label="Loading trend…" className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-5 gap-y-1.5">
        {(showTargets ? ["w-28", "w-28", "w-24"] : ["w-28", "w-28"]).map((width, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <Bar className="h-3 w-[22px]" />
            <Bar className={`h-3 ${width}`} />
          </div>
        ))}
      </div>
      <div className="h-[340px] w-full flex pt-2.5 pb-1">
        {/* Y axis (80px, as in the chart) */}
        <div className="w-[80px] shrink-0 flex flex-col justify-between items-end pr-3 pb-10">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bar key={i} className="h-2.5 w-10" />
          ))}
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Plot: dashed gridlines with grouped bar pairs */}
          <div className="relative flex-1">
            <div className="absolute inset-0 flex flex-col justify-between">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className={`border-t border-dashed ${grid}`} />
              ))}
            </div>
            <div className="absolute inset-0 flex items-end justify-around px-2">
              {TREND_SKELETON_BARS.map(([left, right], i) => (
                // Fewer bars on narrow screens, as the real chart thins its ticks.
                <div key={i} className={`items-end gap-0.5 ${i >= 5 ? "hidden sm:flex" : "flex"}`}>
                  <Bar className={`${left} w-4 sm:w-6 rounded-b-none`} />
                  <Bar className={`${right} w-4 sm:w-6 rounded-b-none opacity-60`} />
                </div>
              ))}
            </div>
          </div>
          {/* X axis labels */}
          <div className="h-10 flex items-center justify-around px-2">
            {TREND_SKELETON_BARS.map((_, i) => (
              <div key={i} className={i >= 5 ? "hidden sm:block" : ""}>
                <Bar className="h-2.5 w-10" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
};

// ─── Error state ───────────────────────────────────────────────────────────

interface LoadErrorProps {
  message: string;
  /** Sends the same request again. */
  onRetry: () => void;
  darkMode: boolean;
}

/** Error message with Retry, for sections whose request failed. */
export const ComparisonLoadError: React.FC<LoadErrorProps> = ({ message, onRetry, darkMode }) => (
  <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2">
    <p className={`flex items-center gap-2 text-sm ${darkMode ? "text-red-400" : "text-red-600"}`}>
      <AlertCircle className="w-4 h-4 shrink-0" />
      {message}
    </p>
    <button
      type="button"
      onClick={onRetry}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
        darkMode
          ? "border-gray-600 text-gray-200 hover:border-indigo-400 hover:text-indigo-300"
          : "border-gray-300 text-gray-700 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50"
      }`}
    >
      <RotateCcw className="w-3.5 h-3.5" />
      Retry
    </button>
  </div>
);
