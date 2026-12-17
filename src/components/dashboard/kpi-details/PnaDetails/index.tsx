import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { useStore } from "../../../../store/useStore";
import { PnaDetailSite, PnaDetailsResponse } from "../../../../types/dashboard";
import { NEEDS_ATTENTION_ACTIVE, getTextColor } from "../../../../utility/benchmarkStatusColor";
import { getColumnHoverClass } from "../../../SchoolPerformanceTable.helpers";
import { getPnaDetail } from "../../../../lib/service/dashboard/pna";
import { storage } from "../../../../lib/storage";
import { DATE_FORMATS } from "../../../../constants";
import { buildPnaSummary } from "../../../../utility/kpiSummaries";
import { formatSignedDifference } from "../../../../utility/kpiDifference";
import KpiOverviewPanel from "../shared/KpiOverviewPanel";
import SchoolSearchInput from "../shared/SchoolSearchInput";
import TableNoData from "../../../common/TableNoData";
import { KpiDetailsSkeleton, KpiSummaryCardsSkeleton, KpiSummaryTextSkeleton } from "../skeleton";
import { useFetchedResponses } from "../shared/useFetchedResponses";
import { useDrillDownGridState } from "../shared/useDrillDownGridState";
import { useDebounceSearch } from "../../../../hooks/useDebounceSearch";
import { normalizeFilters } from "../../../../lib/payloads/KPIDetailsPayload";

// ─── Types ────────────────────────────────────────────────────────────────────

interface IPnaDetailsProps {
  dateRange: { start: Date; end: Date };
  /** siteId > 0 means single-school view; 0 means district view */
  siteId: number;
  /** Filter-selected site IDs (district view only) */
  siteIdList?: number[];
  /** Filter-selected site type IDs (district view only) */
  siteTypeIdList?: number[];
  /** Called when the back-to-district button is clicked (site view only) */
  onBack?: () => void;
  /** Called when a school row is clicked in district view to drill into that school */
  onSchoolClick?: (siteId: number, siteName: string) => void;
  /** Bubbles internal loading state up to the parent panel */
  onLoadingChange?: (isLoading: boolean) => void;
  /** Bubbles loaded PNA data up so the parent can drive export */
  onDataLoaded?: (data: PnaDetailsResponse) => void;
}

interface IFetchParams {
  dateRange: { start: Date; end: Date };
  siteId: number;
  siteIdList?: number[];
  siteTypeIdList?: number[];
  debouncedSearch: string;
  showNeedsAttentionOnly: boolean;
  pageSize: number;
  pageNumber: number;
  sortColumn: string;
  sortOrder: "asc" | "desc";
}

type PnaStyles = ReturnType<typeof usePnaStyles>;

// ─── Constants ────────────────────────────────────────────────────────────────

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

const COLUMNS: { label: string; key: string; align: "left" | "right"; width: string }[] = [
  { label: "SCHOOL",      key: "school",        align: "left",  width: "28%" },
  { label: "ENROLLED",    key: "enrolled",      align: "right", width: "12%" },
  { label: "PNA",         key: "pna",           align: "right", width: "10%" },
  { label: "PNA %",       key: "pnaPercentage", align: "right", width: "12%" },
  { label: "BENCHMARK",   key: "benchmark",     align: "right", width: "19%" },
  { label: "DIFFERENCE",  key: "difference",    align: "right", width: "19%" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function usePnaData(params: IFetchParams) {
  const [data, setData] = useState<PnaDetailsResponse | undefined>();
  const [loading, setLoading] = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const {
    dateRange, siteId, siteIdList, siteTypeIdList,
    debouncedSearch, showNeedsAttentionOnly,
    pageSize, pageNumber, sortColumn, sortOrder,
  } = params;

  const contextRef = useRef({
    dateRange,
    siteId,
    siteIdList: siteIdList?.length,
    siteTypeIdList: siteTypeIdList?.length,
  });
  const hasInitializedRef = useRef(false);

  // Everything outside the drawer that changes the result set — a change here discards
  // what's been fetched. siteId is deliberately excluded so drilling out can reuse the
  // district response instead of refetching it.
  const fetchedResponses = useFetchedResponses<PnaDetailsResponse>(
    JSON.stringify([
      format(dateRange.start, DATE_FORMATS.API),
      format(dateRange.end, DATE_FORMATS.API),
      siteIdList ?? [],
      siteTypeIdList ?? [],
    ]),
  );

  useEffect(() => {
    const regionId = Number(storage.get("regionId"));
    const userId = Number(storage.get("userId"));
    if (!regionId || !userId) return;

    const isContextChange =
      contextRef.current.dateRange !== dateRange ||
      contextRef.current.siteId !== siteId ||
      contextRef.current.siteIdList !== siteIdList?.length ||
      contextRef.current.siteTypeIdList !== siteTypeIdList?.length;

    if (!hasInitializedRef.current || isContextChange) {
      contextRef.current = {
        dateRange,
        siteId,
        siteIdList: siteIdList?.length,
        siteTypeIdList: siteTypeIdList?.length,
      };
      hasInitializedRef.current = true;
      setLoading(true);
      setIsTableLoading(false);
    } else {
      setIsTableLoading(true);
      setLoading(false);
    }

    setFetchError(null);

    const normalizedFilters = normalizeFilters({
      siteIdList: siteId > 0 ? [siteId] : (siteIdList ?? []),
      siteTypeIdList: siteId > 0 ? [] : (siteTypeIdList ?? []),
    });

    const payload = {
      startDate: format(dateRange.start, DATE_FORMATS.API),
      endDate: format(dateRange.end, DATE_FORMATS.API),
      regionId,
      userId,
      siteIdList: normalizedFilters.siteIdList,
      siteTypeIdList: normalizedFilters.siteTypeIdList,
      sortColumn,
      sortOrder,
      isNeedsAttention: showNeedsAttentionOnly,
      searchSchoolText: debouncedSearch,
      pageSize,
      pageNumber,
    };
    const requestKey = JSON.stringify(payload);

    // Already fetched this exact request in this drawer — render it without a round trip.
    const alreadyFetched = fetchedResponses.get(requestKey);
    if (alreadyFetched) {
      setData(alreadyFetched);
      setLoading(false);
      setIsTableLoading(false);
      return;
    }

    let cancelled = false;

    getPnaDetail(payload)
      .then((resp) => {
        if (cancelled) return;
        if (resp && !("exceptionMessage" in resp)) {
          setData(resp as PnaDetailsResponse);
          fetchedResponses.set(requestKey, resp as PnaDetailsResponse);
        } else {
          setData(undefined);
        }
      })
      .catch(() => {
        if (!cancelled) setFetchError("Failed to load PNA details.");
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setIsTableLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [dateRange, siteId, siteIdList, siteTypeIdList, debouncedSearch, showNeedsAttentionOnly, pageSize, pageNumber, sortColumn, sortOrder, fetchedResponses]);

  return { data, loading, isTableLoading, fetchError };
}

function usePnaStyles(darkMode: boolean) {
  return useMemo(() => ({
    border:            darkMode ? "border-gray-700"   : "border-gray-200",
    headerBg:          darkMode ? "bg-gray-800"        : "bg-gray-100",
    rowHover:          darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50",
    textMuted:         darkMode ? "text-gray-400"     : "text-gray-500",
    textBody:          darkMode ? "text-gray-200"     : "text-gray-800",
    divide:            darkMode ? "divide-gray-700"   : "divide-gray-200",
    input:             darkMode
      ? "bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400"
      : "bg-white border-gray-300 text-gray-900 placeholder-gray-400",
    sectionHeading:    darkMode ? "text-gray-200"     : "text-gray-700",
    backLink:          darkMode ? "text-indigo-400 hover:text-indigo-300" : "text-indigo-600 hover:text-indigo-700",
    schoolName:        darkMode ? "text-indigo-400"   : "text-indigo-600",
    aggregateRow:      darkMode ? "bg-gray-700/50"    : "bg-gray-50",
    error:             darkMode ? "text-red-400"      : "text-red-600",
    pageButton:        darkMode ? "hover:bg-gray-700" : "hover:bg-gray-100",
    needsAttnActive:   NEEDS_ATTENTION_ACTIVE,
    needsAttnInactive: darkMode
      ? "border-gray-500 text-gray-300 hover:bg-gray-700"
      : "border-gray-400 text-gray-600 hover:bg-gray-100",
  }), [darkMode]);
}

// ─── Sub-components ───────────────────────────────────────────────────────────

interface ISortableThProps {
  label: string;
  columnKey: string;
  align: "left" | "right";
  sortColumn: string;
  sortOrder: "asc" | "desc";
  hoveredColumn: string | null;
  darkMode: boolean;
  textMuted: string;
  sortable: boolean;
  onSort: (key: string) => void;
  onHover: (key: string | null) => void;
}

const ALIGN_CLASS: Record<"left" | "right", string> = {
  left: "text-left",
  right: "text-right",
};

const SortableTh = React.memo<ISortableThProps>(({
  label, columnKey, align, sortColumn, sortOrder, hoveredColumn, darkMode, textMuted, sortable, onSort, onHover,
}) => {
  const isActive = sortable && sortColumn === columnKey;
  return (
    <th
      onClick={sortable ? () => onSort(columnKey) : undefined}
      onMouseEnter={sortable ? () => onHover(columnKey) : undefined}
      onMouseLeave={sortable ? () => onHover(null) : undefined}
      className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap select-none ${ALIGN_CLASS[align]} ${textMuted} ${sortable ? `cursor-pointer ${getColumnHoverClass(hoveredColumn, columnKey, darkMode)}` : "cursor-default"}`}
    >
      <span className={`inline-flex items-center ${align === "right" ? "justify-end w-full" : ""}`}>
        {label}
        {isActive && (sortOrder === "asc" ? <ChevronUp className="ml-1 w-3.5 h-3.5" /> : <ChevronDown className="ml-1 w-3.5 h-3.5" />)}
      </span>
    </th>
  );
});
SortableTh.displayName = "SortableTh";

interface IPnaRowProps {
  site: PnaDetailSite;
  isClickable: boolean;
  darkMode: boolean;
  styles: PnaStyles;
  onSchoolClick?: (siteId: number, siteName: string) => void;
}

/** Two-decimal percent used across the PNA drawer: 4.32% */
const formatPnaPercent = (v: number) => `${v.toFixed(2)}%`;

const PnaRow = React.memo<IPnaRowProps>(({ site, isClickable, darkMode, styles, onSchoolClick }) => {
  const statusColor = getTextColor(site.benchmarkStatusId, darkMode);
  return (
    <tr
      className={`${styles.rowHover} ${isClickable ? "cursor-pointer" : ""}`}
      onClick={isClickable ? () => onSchoolClick?.(site.siteId, site.schoolName) : undefined}
    >
      <td className={`px-4 py-3 text-sm font-medium ${styles.schoolName} ${isClickable ? "underline-offset-2 hover:underline" : ""}`}>
        {site.schoolName}
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
        {(site.enrolled ?? 0).toLocaleString()}
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
        {(site.pnaCount ?? 0).toLocaleString()}
      </td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>
        {(site.pnaPercentage ?? 0).toFixed(2)}%
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>
        {(site.benchmarkPercentage ?? 0).toFixed(2)}%
      </td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>
        {formatSignedDifference(site.differencePercentage, formatPnaPercent)}
      </td>
    </tr>
  );
});
PnaRow.displayName = "PnaRow";

interface IDistrictAggregateRowProps {
  totalStudent?: number;
  pnaStudent?: number;
  actualPNA: number;
  benchmark: number;
  difference: number;
  benchmarkStatusId?: number;
  darkMode: boolean;
  styles: PnaStyles;
}

const DistrictAggregateRow = React.memo<IDistrictAggregateRowProps>(({
  totalStudent, pnaStudent, actualPNA, benchmark, difference, benchmarkStatusId, darkMode, styles,
}) => {
  const statusColor = getTextColor(benchmarkStatusId, darkMode);
  const enrolledDisplay = typeof totalStudent === "number" ? (totalStudent).toLocaleString() : "—";
  const pnaDisplay = typeof pnaStudent === "number" ? (pnaStudent).toLocaleString() : "—";
  return (
    <tr className={`font-bold ${styles.aggregateRow}`}>
      <td className={`px-4 py-3 text-sm ${styles.textBody}`}>Total District</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{enrolledDisplay}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{pnaDisplay}</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{actualPNA.toFixed(2)}%</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{benchmark.toFixed(2)}%</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{formatSignedDifference(difference, formatPnaPercent)}</td>
    </tr>
  );
});
DistrictAggregateRow.displayName = "DistrictAggregateRow";

interface IPnaPaginationProps {
  pageNumber: number;
  totalPages: number;
  pageSize: number;
  totalRecords: number;
  startIdx: number;
  styles: PnaStyles;
  onPageChange: (page: number) => void;
  onPageSizeChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}

const PnaPagination = React.memo<IPnaPaginationProps>(({
  pageNumber, totalPages, pageSize, totalRecords, startIdx, styles, onPageChange, onPageSizeChange,
}) => (
  <div className={`flex items-center justify-between text-sm ${styles.textMuted}`}>
    <div className="flex items-center gap-2">
      <span>
        Showing {totalRecords === 0 ? 0 : startIdx + 1}–{Math.min(startIdx + pageSize, totalRecords)} of {totalRecords}
      </span>
      <select value={pageSize} onChange={onPageSizeChange} className={`px-2 py-1 rounded border text-xs ${styles.input}`}>
        {PAGE_SIZE_OPTIONS.map((s) => (
          <option key={s} value={s}>Show {s}</option>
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
      <span>Page {pageNumber} of {totalPages}</span>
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
));
PnaPagination.displayName = "PnaPagination";

// ─── Main Component ───────────────────────────────────────────────────────────

/**
 * @Component PnaDetails
 * @parent KPIDetailsPanel
 *
 * Renders the full PNA detail panel for both district (all schools) and
 * single-site views. Fetches data from POST api/PNA/Detail with server-side
 * pagination, search, filtering and sorting.
 */
const PnaDetails: React.FC<IPnaDetailsProps> = ({
  dateRange, siteId, siteIdList, siteTypeIdList, onBack, onSchoolClick, onLoadingChange, onDataLoaded,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const styles = usePnaStyles(darkMode);

  const {
    value: searchTerm,
    setValue: setSearchTerm,
    debouncedValue: debouncedSearch,
    setDebouncedValue: setDebouncedSearch,
  } = useDebounceSearch("");
  const [showNeedsAttentionOnly, setShowNeedsAttentionOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const [pageNumber, setPageNumber] = useState(1);
  const [sortColumn, setSortColumn] = useState("school");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);

  const isDistrictView = siteId === 0;

  const { data: pnaDetails, loading, isTableLoading, fetchError } = usePnaData({
    dateRange, siteId, siteIdList, siteTypeIdList,
    debouncedSearch, showNeedsAttentionOnly,
    pageSize, pageNumber, sortColumn, sortOrder,
  });

  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  useEffect(() => {
    if (pnaDetails) onDataLoaded?.(pnaDetails);
  }, [pnaDetails, onDataLoaded]);

  // Page 2 of a single-school response renders empty, so the district grid state is
  // cleared on drill-in and put back on drill-out. Both halves of the debounced search
  // are set together so the restored view doesn't refetch when the debounce catches up.
  useDrillDownGridState({
    siteId,
    capture: () => ({ pageNumber, pageSize, searchTerm, debouncedSearch, showNeedsAttentionOnly }),
    reset: () => {
      setPageNumber(1);
      setSearchTerm("");
      setDebouncedSearch("");
      setShowNeedsAttentionOnly(false);
    },
    restore: (saved) => {
      setPageNumber(saved.pageNumber);
      setPageSize(saved.pageSize);
      setSearchTerm(saved.searchTerm);
      setDebouncedSearch(saved.debouncedSearch);
      setShowNeedsAttentionOnly(saved.showNeedsAttentionOnly);
    },
  });


  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(e.target.value));
    setPageNumber(1);
  };

  const handleNeedsAttentionToggle = () => {
    setShowNeedsAttentionOnly((prev) => !prev);
    setPageNumber(1);
  };

  const handleSort = useCallback((key: string) => {
    if (sortColumn === key) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(key);
      setSortOrder("asc");
    }
  }, [sortColumn]);

  const totalRecords = pnaDetails?.totalRecords ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const startIdx = (pageNumber - 1) * pageSize;
  const sites = pnaDetails?.sitePage?.sites ?? [];

  const actualPNA = pnaDetails?.actualPNAPercentage ?? 0;
  const benchmark = pnaDetails?.benchmarkPercentage ?? 0;
  const difference = pnaDetails?.differencePercentage ?? 0;


  // Wording is shared with PnaExportAdapter; KpiOverviewPanel renders the parts.
  const overviewSummaryParts = useMemo(() => buildPnaSummary({
    actual: actualPNA,
    benchmark,
    difference,
    isDistrictView,
    format: (v) => `${v.toFixed(2)}%`,
  }), [actualPNA, benchmark, difference, isDistrictView]);

  const isClickable = isDistrictView && !!onSchoolClick;

  // Show skeleton during loading
  if (loading) {
    return <KpiDetailsSkeleton variant="pna" sectionTitles={["Details by School"]} />;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${styles.sectionHeading}`}
        >
          PNA Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? "rotate-90" : ""}`} />
        </button>
        {isOverviewExpanded && (
          pnaDetails ? (
            <KpiOverviewPanel
              actualLabel="ACTUAL PNA"
              actualValue={`${actualPNA.toFixed(2)}%`}
              benchmarkValue={`${benchmark.toFixed(2)}%`}
              differenceValue={formatSignedDifference(difference, formatPnaPercent)}
              benchmarkStatusId={pnaDetails.benchmarkStatusId}
              summaryParts={overviewSummaryParts}
              darkMode={darkMode}
            />
          ) : (
            <div className="space-y-3">
              <KpiSummaryCardsSkeleton cardCount={3} />
              <KpiSummaryTextSkeleton lines={2} />
            </div>
          )
        )}
      </div>

      <hr className={darkMode ? "border-gray-700" : "border-gray-200"} />

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDetailsExpanded((prev) => !prev)}
            className={`flex items-center gap-2 text-base font-semibold text-left ${styles.sectionHeading}`}
          >
            Details by School
            <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isDetailsExpanded ? "rotate-90" : ""}`} />
          </button>
          {isDistrictView && isDetailsExpanded && (
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleNeedsAttentionToggle}
                className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
                  showNeedsAttentionOnly ? styles.needsAttnActive : styles.needsAttnInactive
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
                <table className="min-w-full" style={{ tableLayout: "fixed" }}>
                  <colgroup>
                    {COLUMNS.map(({ key, width }) => (
                      <col key={key} style={{ width }} />
                    ))}
                  </colgroup>
                  <thead className={styles.headerBg}>
                    <tr>
                      {COLUMNS.map(({ label, key, align }) => (
                        <SortableTh
                          key={key}
                          label={label}
                          columnKey={key}
                          align={align}
                          sortColumn={sortColumn}
                          sortOrder={sortOrder}
                          hoveredColumn={hoveredColumn}
                          darkMode={darkMode}
                          textMuted={styles.textMuted}
                          sortable={isDistrictView && sites.length > 0}
                          onSort={handleSort}
                          onHover={setHoveredColumn}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${styles.divide}`}>
                    {isTableLoading ? (
                      Array.from({ length: 10 }).map((_, idx) => (
                        <tr key={`skeleton-${idx}`} className={styles.rowHover}>
                          {COLUMNS.map(({ key }) => (
                            <td key={key} className={`px-4 py-3 text-sm h-10 ${styles.textBody}`}>
                              <div className={`h-4 rounded animate-pulse ${darkMode ? "bg-gray-700" : "bg-gray-200"}`} />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : fetchError ? (
                      <TableNoData
                        darkMode={darkMode}
                        colSpan={COLUMNS.length}
                        message={fetchError}
                        tone="error"
                      />
                    ) : sites.length === 0 ? (
                      <TableNoData darkMode={darkMode} colSpan={COLUMNS.length} />
                    ) : (
                      sites.map((site) => (
                        <PnaRow
                          key={site.siteId}
                          site={site}
                          isClickable={isClickable}
                          darkMode={darkMode}
                          styles={styles}
                          onSchoolClick={onSchoolClick}
                        />
                      ))
                    )}

                    {isDistrictView && !isTableLoading && sites.length > 0 && (
                      <DistrictAggregateRow
                        totalStudent={pnaDetails?.sitePage?.siteSummary?.totalStudent}
                        pnaStudent={pnaDetails?.sitePage?.siteSummary?.pnaStudent}
                        actualPNA={pnaDetails?.sitePage?.siteSummary?.pnaPercentage ?? 0}
                        benchmark={pnaDetails?.sitePage?.siteSummary?.benchmarkPercentage ?? 0}
                        difference={pnaDetails?.sitePage?.siteSummary?.differencePercentage ?? 0}
                        benchmarkStatusId={pnaDetails?.benchmarkStatusId}
                        darkMode={darkMode}
                        styles={styles}
                      />
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {isDistrictView && (
              <PnaPagination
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

PnaDetails.displayName = "PnaDetails";

export default React.memo(PnaDetails);
