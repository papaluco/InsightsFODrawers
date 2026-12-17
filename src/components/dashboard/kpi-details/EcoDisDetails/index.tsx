import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { useStore } from "../../../../store/useStore";
import { EcoDisadvantage, EcoDisSchoolEligibility } from "../../../../types";
import { NEEDS_ATTENTION_ACTIVE, getTextColor } from "../../../../utility/benchmarkStatusColor";
import { BENCHMARKS_STATUS } from "../../../../constants";
import SchoolSearchInput from "../shared/SchoolSearchInput";
import EcoDisOverview from "../shared/EcoDisOverview";
import { useDebounceSearch } from "../../../../hooks/useDebounceSearch";

// ─── Types ────────────────────────────────────────────────────────────────────

interface IEcoDisDetailsProps {
  ecoDis?: EcoDisadvantage;
  ecoDisSchoolEligibility?: EcoDisSchoolEligibility[];
  isDistrictView: boolean;
  isLoading?: boolean;
  onSchoolClick?: (siteId: number, siteName: string) => void;
  onBack?: () => void;
  /** Reports the current page of the search / needs-attention / sort result upward so
   *  exports carry exactly the rows the screen shows. */
  onVisibleRowsChange?: (rows: EcoDisSchoolEligibility[]) => void;
  /** Bubbles internal loading state up to the parent panel for skeleton display */
  onLoadingChange?: (isLoading: boolean) => void;
}

interface EcoDisSchoolRow {
  /** Index of the API row this was built from — keeps exports tied to the source row. */
  sourceIndex: number;
  siteId: number;
  siteName: string;
  enrollment: number;
  paid: number;
  paidPercentage: number;
  free: number;
  freePercentage: number;
  reduced: number;
  reducedPercentage: number;
  ecoDis: number;
  ecoDisPercentage: number;
  target?: number;
  differencePercentage?: number;
  benchmarkStatusId?: number;
  isNeedsAttention: boolean;
}

type EcoDisStyles = ReturnType<typeof useEcoDisStyles>;

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

const COLUMNS: { label: string; key: string; align: "left" | "right"; sortable: boolean }[] = [
  { label: "SCHOOL", key: "school", align: "left", sortable: true },
  { label: "ENROLLMENT", key: "enrollment", align: "right", sortable: true },
  { label: "FREE", key: "free", align: "right", sortable: true },
  { label: "REDUCED", key: "reduced", align: "right", sortable: true },
  { label: "PAID", key: "paid", align: "right", sortable: true },
  { label: "ECO DIS", key: "ecoDis", align: "right", sortable: true },
  { label: "TARGET", key: "target", align: "right", sortable: true },
  { label: "DIFF", key: "diff", align: "right", sortable: true },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatPercentage(value: number | undefined, decimals = 2): string {
  if (value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(decimals)}%`;
}

function transformSchoolRows(
  schools: EcoDisSchoolEligibility[]
): EcoDisSchoolRow[] {
  const parsePercent = (value?: number | string | null): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseFloat(value.replace(/[^0-9.-]/g, ''));
      return isFinite(parsed) ? parsed : 0;
    }
    return 0;
  };

  return schools.map((s, sourceIndex) => {
    const enrollment = Number(s.totalEnrollment) || 0;
    const paid = Number(s.paid) || 0;
    const free = Number(s.freeEligible) || 0;
    const reduced = Number(s.reducedEligible) || 0;
    const ecoDis = Number(s.totalFreeReduced) || 0;

    const paidPercentage = s.paidPercentage !== undefined
      ? parsePercent(s.paidPercentage)
      : (enrollment > 0 ? (paid / enrollment) * 100 : 0);
    const freePercentage = s.freeEligiblePercentage !== undefined
      ? parsePercent(s.freeEligiblePercentage)
      : (enrollment > 0 ? (free / enrollment) * 100 : 0);
    const reducedPercentage = s.reducedEligiblePercentage !== undefined
      ? parsePercent(s.reducedEligiblePercentage)
      : (enrollment > 0 ? (reduced / enrollment) * 100 : 0);
    const ecoDisPercentage = s.ecoDisPercentage !== undefined
      ? parsePercent(s.ecoDisPercentage)
      : (enrollment > 0 ? (ecoDis / enrollment) * 100 : 0);

    return {
      sourceIndex,
      siteId: s.siteId,
      siteName: s.siteName,
      enrollment,
      paid,
      paidPercentage,
      free,
      freePercentage,
      reduced,
      reducedPercentage,
      ecoDis,
      ecoDisPercentage,
      target: s.benchmark,
      differencePercentage: s.differencePercentage,
      benchmarkStatusId: s.benchmarkStatusId,
      isNeedsAttention: s.isNeedsAttention ?? false,
    };
  });
}

function useEcoDisStyles(darkMode: boolean) {
  return useMemo(
    () => ({
      border: darkMode ? "border-gray-700" : "border-gray-200",
      headerBg: darkMode ? "bg-gray-800" : "bg-gray-100",
      rowHover: darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50",
      textMuted: darkMode ? "text-gray-400" : "text-gray-500",
      textBody: darkMode ? "text-gray-200" : "text-gray-800",
      divide: darkMode ? "divide-gray-700" : "divide-gray-200",
      input: darkMode
        ? "bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400"
        : "bg-white border-gray-300 text-gray-900 placeholder-gray-400",
      sectionHeading: darkMode ? "text-gray-200" : "text-gray-700",
      // Paid/Free/Reduced percentages carry no status of their own and were always green; use
      // the favorable token so they follow the saved color (default = same green-600/green-400).
      subValueColor: getTextColor(BENCHMARKS_STATUS.ACHIEVED, darkMode),
      needsAttnActive: NEEDS_ATTENTION_ACTIVE,
      needsAttnInactive: darkMode
        ? "border-gray-500 text-gray-300 hover:bg-gray-700"
        : "border-gray-400 text-gray-600 hover:bg-gray-100",
      pageButton: darkMode ? "hover:bg-gray-700" : "hover:bg-gray-100",
      cardBg: darkMode ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-300",
      labelColor: darkMode ? "text-gray-400" : "text-gray-500",
      separatorColor: darkMode ? "text-gray-500" : "text-gray-400",
    }),
    [darkMode]
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface ISortableThProps {
  label: string;
  columnKey: string;
  align: "left" | "right";
  sortColumn: string;
  sortOrder: "asc" | "desc";
  hoveredColumn: string | null;
  textMuted: string;
  sortable: boolean;
  darkMode: boolean;
  onSort: (key: string) => void;
  onHover: (key: string | null) => void;
}

const ALIGN_CLASS: Record<"left" | "right", string> = {
  left: "text-left",
  right: "text-right",
};

const SortableTh = React.memo<ISortableThProps>(
  ({
    label,
    columnKey,
    align,
    sortColumn,
    sortOrder,
    hoveredColumn,
    textMuted,
    sortable,
    darkMode,
    onSort,
    onHover,
  }) => {
    const isActive = sortable && sortColumn === columnKey;
    return (
      <th
        onClick={sortable ? () => onSort(columnKey) : undefined}
        onMouseEnter={sortable ? () => onHover(columnKey) : undefined}
        onMouseLeave={sortable ? () => onHover(null) : undefined}
        className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap select-none transition-colors ${ALIGN_CLASS[align]} ${textMuted} ${
          sortable
            ? `cursor-pointer ${
                hoveredColumn === columnKey
                  ? (darkMode ? "bg-gray-600/40" : "bg-sky-100")
                  : ""
              }`
            : "cursor-default"
        }`}
      >
        <span
          className={`inline-flex items-center ${
            align === "right" ? "justify-end w-full" : ""
          }`}
        >
          {label}
          {isActive &&
            (sortOrder === "asc" ? (
              <ChevronUp className="ml-1 w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="ml-1 w-3.5 h-3.5" />
            ))}
        </span>
      </th>
    );
  }
);
SortableTh.displayName = "SortableTh";

interface IEcoDisRowProps {
  row: EcoDisSchoolRow;
  isClickable: boolean;
  darkMode: boolean;
  styles: EcoDisStyles;
  onSchoolClick?: (siteId: number, siteName: string) => void;
}

const EcoDisRow = React.memo<IEcoDisRowProps>(
  ({ row, isClickable, darkMode, styles, onSchoolClick }) => {
    const statusColor = getTextColor(row.benchmarkStatusId, darkMode);
    const diffSign = row.differencePercentage !== undefined && row.differencePercentage >= 0 ? "+" : "";
    return (
      <tr className={styles.rowHover}>
        <td
          className={`px-4 py-3 text-sm font-medium ${
            darkMode ? "text-indigo-400" : "text-indigo-600"
          } ${isClickable ? "cursor-pointer underline-offset-2 hover:underline" : ""}`}
          onClick={
            isClickable
              ? () => onSchoolClick?.(row.siteId, row.siteName)
              : undefined
          }
        >
          {row.siteName}
        </td>
        <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
          {row.enrollment.toLocaleString()}
        </td>
        <td className="px-4 py-3 text-sm text-right">
          <div className={`font-medium ${styles.textBody}`}>
            {row.free.toLocaleString()}
          </div>
          <div className={`text-xs ${styles.subValueColor}`}>
            {formatPercentage(row.freePercentage)}
          </div>
        </td>
        <td className="px-4 py-3 text-sm text-right">
          <div className={`font-medium ${styles.textBody}`}>
            {row.reduced.toLocaleString()}
          </div>
          <div className={`text-xs ${styles.subValueColor}`}>
            {formatPercentage(row.reducedPercentage)}
          </div>
        </td>
        <td className="px-4 py-3 text-sm text-right">
          <div className={`font-medium ${styles.textBody}`}>
            {row.paid.toLocaleString()}
          </div>
          <div className={`text-xs ${styles.subValueColor}`}>
            {formatPercentage(row.paidPercentage)}
          </div>
        </td>
        <td className="px-4 py-3 text-sm text-right">
          <div className={`font-medium ${statusColor}`}>
            {row.ecoDis.toLocaleString()}
          </div>
          <div className={`text-xs ${statusColor}`}>
            {formatPercentage(row.ecoDisPercentage)}
          </div>
        </td>
        <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
          {row.target !== undefined ? formatPercentage(row.target) : "—"}
        </td>
        <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>
          {row.differencePercentage !== undefined
            ? `${diffSign}${formatPercentage(row.differencePercentage)}`
            : "—"}
        </td>
      </tr>
    );
  }
);
EcoDisRow.displayName = "EcoDisRow";

interface IEcoDisPaginationProps {
  pageNumber: number;
  totalPages: number;
  pageSize: number;
  totalRecords: number;
  startIdx: number;
  styles: EcoDisStyles;
  onPageChange: (page: number) => void;
  onPageSizeChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

const EcoDisPagination = React.memo<IEcoDisPaginationProps>(
  ({
    pageNumber,
    totalPages,
    pageSize,
    totalRecords,
    startIdx,
    styles,
    onPageChange,
    onPageSizeChange,
  }) => (
    <div className={`flex items-center justify-between text-sm ${styles.textMuted}`}>
      <div className="flex items-center gap-2">
        <span>
          Showing {totalRecords === 0 ? 0 : startIdx + 1}–
          {Math.min(startIdx + pageSize, totalRecords)} of {totalRecords}
        </span>
        <select
          value={pageSize}
          onChange={onPageSizeChange}
          className={`px-2 py-1 rounded border text-xs ${styles.input}`}
        >
          {PAGE_SIZE_OPTIONS.map((s) => (
            <option key={s} value={s}>
              Show {s}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, pageNumber - 1))}
          disabled={pageNumber === 1}
          className={`p-1 rounded disabled:opacity-40 ${styles.pageButton}`}
          aria-label="Previous page"
        >
          <ChevronUp className="w-4 h-4 -rotate-90" />
        </button>
        <span>
          Page {pageNumber} of {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, pageNumber + 1))}
          disabled={pageNumber >= totalPages}
          className={`p-1 rounded disabled:opacity-40 ${styles.pageButton}`}
          aria-label="Next page"
        >
          <ChevronDown className="w-4 h-4 -rotate-90" />
        </button>
      </div>
    </div>
  )
);
EcoDisPagination.displayName = "EcoDisPagination";

/** Empty state for a section whose data the API did not return — same wording and
 *  styling as the school table's "No data available" row. */
const EcoDisSectionEmpty: React.FC<{ styles: EcoDisStyles }> = ({ styles }) => (
  <div
    className={`rounded-lg border ${styles.border} px-4 py-6 text-center text-sm ${styles.textMuted}`}
  >
    No data available
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

/**
 * @Component EcoDisDetails
 * @parent KPIDetailsPanel
 *
 * Renders the Eco Dis Details drawer with overview, eligibility summary, and
 * school-level eligibility breakdown. Follows PNA Details architecture.
 */
const EcoDisDetails: React.FC<IEcoDisDetailsProps> = ({
  ecoDis,
  ecoDisSchoolEligibility = [],
  isDistrictView,
  isLoading = false,
  onSchoolClick,
  onVisibleRowsChange,
  onLoadingChange,
  // TODO: onBack will be used when school-level drill-through API support is available
  // onBack,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const styles = useEcoDisStyles(darkMode);

  const { value: searchTerm, setValue: setSearchTerm, debouncedValue } = useDebounceSearch("");
  const [showNeedsAttentionOnly, setShowNeedsAttentionOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const [pageNumber, setPageNumber] = useState(1);
  const [sortColumn, setSortColumn] = useState("school");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [isSummaryExpanded, setIsSummaryExpanded] = useState(true);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);

  // Report loading state changes to parent for skeleton display
  useEffect(() => {
    onLoadingChange?.(isLoading);
  }, [isLoading, onLoadingChange]);

  const isClickable = isDistrictView && !!onSchoolClick;

  // Transform and filter school rows
  const transformedRows = useMemo(
    () => transformSchoolRows(ecoDisSchoolEligibility),
    [ecoDisSchoolEligibility]
  );

  const filteredRows = useMemo(() => {
    let rows = transformedRows;

    if (showNeedsAttentionOnly) {
      rows = rows.filter((row) => row.isNeedsAttention === true);
    }

    if (!debouncedValue) return rows;
    const lowerTerm = debouncedValue.toLowerCase();
    return rows.filter((row) =>
      row.siteName.toLowerCase().includes(lowerTerm)
    );
  }, [transformedRows, debouncedValue, showNeedsAttentionOnly]);

  const sortedRows = useMemo(() => {
    const sorted = [...filteredRows];
    sorted.sort((a, b) => {
      let aVal: string | number = 0;
      let bVal: string | number = 0;

      switch (sortColumn) {
        case "school":
          aVal = a.siteName.toLowerCase();
          bVal = b.siteName.toLowerCase();
          break;
        case "enrollment":
          aVal = a.enrollment;
          bVal = b.enrollment;
          break;
        case "paid":
          aVal = a.paid;
          bVal = b.paid;
          break;
        case "free":
          aVal = a.free;
          bVal = b.free;
          break;
        case "reduced":
          aVal = a.reduced;
          bVal = b.reduced;
          break;
        case "ecoDis":
          aVal = a.ecoDis;
          bVal = b.ecoDis;
          break;
        case "target":
          aVal = a.target ?? 0;
          bVal = b.target ?? 0;
          break;
        case "diff":
          aVal = a.differencePercentage ?? 0;
          bVal = b.differencePercentage ?? 0;
          break;
        default:
          return 0;
      }

      if (aVal < bVal) return sortOrder === "asc" ? -1 : 1;
      if (aVal > bVal) return sortOrder === "asc" ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredRows, sortColumn, sortOrder]);

  const totalRecords = sortedRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIdx = (pageNumber - 1) * pageSize;
  const pagedRows = useMemo(
    () => sortedRows.slice(startIdx, startIdx + pageSize),
    [sortedRows, startIdx, pageSize]
  );

  // Hand the parent exactly the rows on screen — the current page of the search /
  // needs-attention / sort result — in the raw API shape the export adapter reads.
  useEffect(() => {
    if (!onVisibleRowsChange) return;
    // sourceIndex, not siteId: sites can repeat or arrive without an id, and a keyed
    // lookup would then silently drop or duplicate rows out of the sorted order.
    onVisibleRowsChange(
      pagedRows
        .map((r) => ecoDisSchoolEligibility[r.sourceIndex])
        .filter((s): s is EcoDisSchoolEligibility => s !== undefined)
    );
  }, [pagedRows, ecoDisSchoolEligibility, onVisibleRowsChange]);

  const handleSort = (key: string) => {
    if (sortColumn === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(key);
      setSortOrder("asc");
    }
  };

  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(e.target.value));
    setPageNumber(1);
  };

  return (
    <div className="space-y-6">
      {/* Eco Dis Overview — always shown; its cards render only for a real summary */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
        >
          Eco Dis Overview
          <ChevronRight
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
              isOverviewExpanded ? "rotate-90" : ""
            }`}
          />
        </button>
        {isOverviewExpanded &&
          (ecoDis ? (
            <EcoDisOverview ecoDis={ecoDis} darkMode={darkMode} />
          ) : (
            <EcoDisSectionEmpty styles={styles} />
          ))}
      </div>

      {/* Eligibility Summary */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsSummaryExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
        >
          Eligibility Summary
          <ChevronRight
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
              isSummaryExpanded ? "rotate-90" : ""
            }`}
          />
        </button>

        {isSummaryExpanded && !ecoDis && (
          <EcoDisSectionEmpty styles={styles} />
        )}

        {isSummaryExpanded && ecoDis && (
          <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className={styles.headerBg}>
                  <tr>
                    <th className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap text-left ${styles.textMuted}`}>
                      CATEGORY
                    </th>
                    <th className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap text-right ${styles.textMuted}`}>
                      STUDENTS
                    </th>
                    <th className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap text-right ${styles.textMuted}`}>
                      PERCENTAGE
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${styles.divide}`}>
                  {/* Free Eligible */}
                  <tr className={styles.rowHover}>
                    <td className={`px-4 py-3 text-sm ${styles.textBody}`}>
                      Free Eligible
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.freeEligible.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.freeEligiblePercentage}%
                    </td>
                  </tr>

                  {/* Reduced Eligible */}
                  <tr className={styles.rowHover}>
                    <td className={`px-4 py-3 text-sm ${styles.textBody}`}>
                      Reduced Eligible
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.reducedEligible.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.reducedEligiblePercentage}%
                    </td>
                  </tr>

                  {/* Paid */}
                  <tr className={styles.rowHover}>
                    <td className={`px-4 py-3 text-sm ${styles.textBody}`}>
                      Paid
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.paid.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
                      {ecoDis.paidPercentage}%
                    </td>
                  </tr>

                  {/* Total Free/Reduced */}
                  <tr className={`${darkMode ? "bg-gray-700/30" : "bg-gray-100/50"}`}>
                    <td className={`px-4 py-3 text-sm font-semibold ${styles.textBody}`}>
                      Total Free/Reduced
                    </td>
                    <td className={`px-4 py-3 text-sm text-right font-semibold ${styles.textBody}`}>
                      {(ecoDis.freeEligible + ecoDis.reducedEligible).toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right font-semibold ${styles.textBody}`}>
                      {ecoDis.totalEnrollment > 0
                        ? (((ecoDis.freeEligible + ecoDis.reducedEligible) / ecoDis.totalEnrollment) * 100).toFixed(1)
                        : 0}
                      %
                    </td>
                  </tr>

                  {/* Total Enrollment */}
                  <tr className={`${darkMode ? "bg-gray-700/30" : "bg-gray-100/50"}`}>
                    <td className={`px-4 py-3 text-sm font-semibold ${styles.textBody}`}>
                      Total Enrollment
                    </td>
                    <td className={`px-4 py-3 text-sm text-right font-semibold ${styles.textBody}`}>
                      {ecoDis.totalEnrollment.toLocaleString()}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right font-semibold ${styles.textBody}`}>
                      100%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Eligibility by School */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDetailsExpanded((prev) => !prev)}
            className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
          >
            Eligibility by School
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                isDetailsExpanded ? "rotate-90" : ""
              }`}
            />
          </button>
          {isDistrictView && isDetailsExpanded && (
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => {
                  setShowNeedsAttentionOnly((p) => !p);
                  setPageNumber(1);
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
                  showNeedsAttentionOnly
                    ? styles.needsAttnActive
                    : styles.needsAttnInactive
                }`}
              >
                NEEDS ATTENTION
              </button>
              <SchoolSearchInput
                value={searchTerm}
                onChange={(val) => {
                  setSearchTerm(val);
                  setPageNumber(1);
                }}
                darkMode={darkMode}
              />
            </div>
          )}
        </div>

        {isDetailsExpanded && (
          <>
            <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className={styles.headerBg}>
                    <tr>
                      {COLUMNS.map(({ label, key, align, sortable }) => (
                        <SortableTh
                          key={key}
                          label={label}
                          columnKey={key}
                          align={align}
                          sortColumn={sortColumn}
                          sortOrder={sortOrder}
                          hoveredColumn={hoveredColumn}
                          textMuted={styles.textMuted}
                          sortable={sortable}
                          darkMode={darkMode}
                          onSort={handleSort}
                          onHover={setHoveredColumn}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${styles.divide}`}>
                    {isLoading ? (
                      Array.from({ length: 10 }).map((_, idx) => (
                        <tr key={`skeleton-${idx}`} className={styles.rowHover}>
                          {COLUMNS.map(({ key }) => (
                            <td key={key} className={`px-4 py-3 text-sm h-10 ${styles.textBody}`}>
                              <div className={`h-4 rounded animate-pulse ${darkMode ? "bg-gray-700" : "bg-gray-200"}`} />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : pagedRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={8}
                          className={`px-4 py-6 text-center text-sm ${styles.textMuted}`}
                        >
                          No data available
                        </td>
                      </tr>
                    ) : (
                      pagedRows.map((row) => (
                        <EcoDisRow
                          key={row.siteId}
                          row={row}
                          isClickable={isClickable}
                          darkMode={darkMode}
                          styles={styles}
                          onSchoolClick={onSchoolClick}
                        />
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {isDistrictView && (
              <EcoDisPagination
                pageNumber={pageNumber}
                totalPages={totalPages}
                pageSize={pageSize}
                totalRecords={totalRecords}
                startIdx={startIdx}
                styles={styles}
                onPageChange={setPageNumber}
                onPageSizeChange={handlePageSizeChange}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

EcoDisDetails.displayName = "EcoDisDetails";

export default React.memo(EcoDisDetails);
