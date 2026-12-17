import React, { useState, useEffect, useRef } from "react";
import { ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { useStore } from "../../../../store/useStore";
import {
  EnpDetailsResponse,
  EnpMealTypeRow,
} from "../../../../types/dashboard";
import { NEEDS_ATTENTION_ACTIVE, getTextColor } from "../../../../utility/benchmarkStatusColor";
import { BENCHMARKS_STATUS } from "../../../../constants";
import { buildEnpSummary } from "../../../../utility/kpiSummaries";
import KpiOverviewPanel from "../shared/KpiOverviewPanel";
import SchoolSearchInput from "../shared/SchoolSearchInput";
import TableNoData from "../../../common/TableNoData";
import { getEnpDetail } from "../../../../lib/service/dashboard/enp";
import { storage } from "../../../../lib/storage";
import { format } from "date-fns";
import { DATE_FORMATS } from "../../../../constants";
import { sortMealTypeRows, type MealTypeSort } from "./mealTypeSort";
import { KpiDetailsSkeleton } from "../skeleton";
import { useDebounceSearch } from "../../../../hooks/useDebounceSearch";
import { useFetchedResponses } from "../shared/useFetchedResponses";
import { useDrillDownGridState } from "../shared/useDrillDownGridState";
import { normalizeFilters } from "../../../../lib/payloads/KPIDetailsPayload";

interface IEnpDetailsProps {
  enpDetails: EnpDetailsResponse;
  /** siteId > 0 means single-school view; 0 means district view */
  siteId: number;
  /** Called when a school row is clicked in district view to drill into that school */
  onSchoolClick?: (siteId: number, siteName: string) => void;
  dateRange?: { start: Date; end: Date };
  siteIdList?: number[];
  siteTypeIdList?: number[];
  onLoadingChange?: (loading: boolean) => void;
  onDataLoaded?: (data: EnpDetailsResponse) => void;
  /** Reports the meal-type table's client-side sort so exports can mirror the on-screen order */
  onMealTypeSortChange?: (sort: MealTypeSort) => void;
}

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

const fmt = (n: number | undefined, decimals = 2) => {
  if (n === undefined || n === null) return "0";
  return n.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

/**
 * @Component EnpDetails
 * @parent KPIDetailsPanel
 *
 * Renders the full ENP detail panel.
 * District view: overview + ENP by Meal Type table + Details by School table.
 * Site view: overview + ENP by Meal Type table for that site.
 */
const EnpDetails: React.FC<IEnpDetailsProps> = ({
  enpDetails,
  siteId,
  onSchoolClick,
  dateRange,
  siteIdList,
  siteTypeIdList,
  onLoadingChange,
  onDataLoaded,
  onMealTypeSortChange,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const { value: searchTerm, setValue: setSearchTerm, debouncedValue: throttledSearchTerm } = useDebounceSearch("");
  const [showNeedsAttentionOnly, setShowNeedsAttentionOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const [pageNumber, setPageNumber] = useState(1);
  const [mealTypePage, setMealTypePage] = useState(1);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);
  const [isMealTypeExpanded, setIsMealTypeExpanded] = useState(true);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [currentEnpDetails, setCurrentEnpDetails] = useState(enpDetails);
  const [loading, setLoading] = useState(true);
  const [isTableLoading, setIsTableLoading] = useState(false);
  const [sortColumn, setSortColumn] = useState<string>("school");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
  const [mealTypeSortColumn, setMealTypeSortColumn] = useState<string | null>(null);
  const [mealTypeSortOrder, setMealTypeSortOrder] = useState<"asc" | "desc">("asc");
  const [mealTypeHoveredColumn, setMealTypeHoveredColumn] = useState<string | null>(null);
  const mealTypePageSize = 5;
  const contextRef = useRef({
    dateRange,
    siteId,
    siteIdList: siteIdList?.length,
    siteTypeIdList: siteTypeIdList?.length,
  });
  const hasInitializedRef = useRef(false);
  // True once a response has been stored, so a re-run that isn't a context change
  // can't drop the skeleton while the first fetch is still in flight.
  const hasDataRef = useRef(Boolean(enpDetails));
  const [hasFetched, setHasFetched] = useState(Boolean(enpDetails));

  // Everything outside the drawer that changes the result set — a change here discards
  // what's been fetched. siteId is deliberately excluded so drilling out can reuse the
  // district response instead of refetching it.
  const fetchedResponses = useFetchedResponses<EnpDetailsResponse>(
    JSON.stringify([
      dateRange ? format(dateRange.start, DATE_FORMATS.API) : "",
      dateRange ? format(dateRange.end, DATE_FORMATS.API) : "",
      siteIdList ?? [],
      siteTypeIdList ?? [],
    ]),
  );

  const isDistrictView = siteId === 0;

  // Page 2 of a single-school response renders empty, so the district paging is
  // cleared on drill-in and put back on drill-out.
  useDrillDownGridState({
    siteId,
    capture: () => ({ pageNumber, pageSize }),
    reset: () => setPageNumber(1),
    restore: (saved) => {
      setPageNumber(saved.pageNumber);
      setPageSize(saved.pageSize);
    },
  });

  const handleSortChange = (column: string) => {
    if (sortColumn === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortOrder("asc");
    }
  };

  const handleMealTypeSortChange = (column: string) => {
    const next: MealTypeSort =
      mealTypeSortColumn === column
        ? { column, order: mealTypeSortOrder === "asc" ? "desc" : "asc" }
        : { column, order: "asc" };
    setMealTypeSortColumn(next.column);
    setMealTypeSortOrder(next.order);
    setMealTypePage(1);
    // Keep the export path in sync — this sort is client-side only, so the parent
    // has no other way to know the on-screen row order.
    onMealTypeSortChange?.(next);
  };


  useEffect(() => {
    if (enpDetails) hasDataRef.current = true;
    setCurrentEnpDetails(enpDetails);
  }, [enpDetails]);

  useEffect(() => {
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
    } else if (hasDataRef.current) {
      setIsTableLoading(true);
      setLoading(false);
    } else {
      // Nothing rendered yet — keep the skeleton rather than flashing zeroed cards.
      setLoading(true);
      setIsTableLoading(false);
    }

    let cancelled = false;

    const applyData = (resp: EnpDetailsResponse) => {
      hasDataRef.current = true;
      setCurrentEnpDetails(resp);
      onDataLoaded?.(resp);
    };

    const refetchData = async () => {
      if (!dateRange) return;
      // Only require siteIdList in district view; site view uses siteId
      if (siteId === 0 && !siteIdList) return;

      const userId = Number(storage.get("userId"));
      const regionId = Number(storage.get("regionId"));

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
        sortColumn: isDistrictView ? sortColumn : "school",
        sortOrder: isDistrictView ? sortOrder : "asc",
        isNeedsAttention: showNeedsAttentionOnly,
        searchSchoolText: throttledSearchTerm,
        pageSize,
        pageNumber,
      };
      const requestKey = JSON.stringify(payload);

      // Already fetched this exact request in this drawer — render it without a round trip.
      const alreadyFetched = fetchedResponses.get(requestKey);
      if (alreadyFetched) {
        applyData(alreadyFetched);
        setHasFetched(true);
        setLoading(false);
        setIsTableLoading(false);
        onLoadingChange?.(false);
        return;
      }

      try {
        onLoadingChange?.(isContextChange || !hasDataRef.current);

        const resp = await getEnpDetail(payload);
        if (cancelled) return;

        if (resp && !("ReferenceId" in resp)) {
          applyData(resp as EnpDetailsResponse);
          fetchedResponses.set(requestKey, resp as EnpDetailsResponse);
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Error fetching ENP details:", error);
      } finally {
        if (!cancelled) {
          setHasFetched(true);
          setLoading(false);
          setIsTableLoading(false);
          onLoadingChange?.(false);
        }
      }
    };

    refetchData();
    // A newer request (or an unmount) must win — without this, drilling in fast enough
    // lets a late district response overwrite the school data.
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sortColumn,
    sortOrder,
    throttledSearchTerm,
    showNeedsAttentionOnly,
    pageSize,
    pageNumber,
    dateRange,
    siteIdList,
    siteTypeIdList,
    siteId,
  ]);

  const avgEnrollment = currentEnpDetails?.avgEnrollment ?? 0;
  const avgFreeReducedEnrollment = currentEnpDetails?.avgFreeReducedEnrollment ?? 0;
  const enpCount = currentEnpDetails?.enpCount ?? 0;
  const servingDays = currentEnpDetails?.servingDays ?? 0;
  const actualENPPercentage = currentEnpDetails?.actualENPPercentage ?? 0;
  const benchmarkPercentage = currentEnpDetails?.benchmarkPercentage ?? 0;
  const differencePercentage =
    currentEnpDetails?.differencePercentage ??
    benchmarkPercentage - actualENPPercentage;
  const sign = differencePercentage >= 0 ? "+" : "";

  // Wording is shared with EnpExportAdapter; KpiOverviewPanel renders the parts.
  const overviewSummaryParts = buildEnpSummary({
    actual: actualENPPercentage,
    benchmark: benchmarkPercentage,
    difference: differencePercentage,
    avgEnrollment,
    avgFreeReducedEnrollment,
    enpCount,
    servingDays,
    isDistrictView,
    format: (v) => `${fmt(v)}%`,
  });

  /* ── Meal Type table pagination ── */
  const mealTypeRows: EnpMealTypeRow[] =
    currentEnpDetails?.mealTypeDetails ?? [];

  const sortedMealTypeRows = sortMealTypeRows(mealTypeRows, {
    column: mealTypeSortColumn,
    order: mealTypeSortOrder,
  });

  const pagedMealTypes = sortedMealTypeRows.slice(
    (mealTypePage - 1) * mealTypePageSize,
    mealTypePage * mealTypePageSize,
  );

  /* ── Details by School ── */
  const sites = currentEnpDetails?.sitePage?.sites ?? [];
  const totalSiteRecords = currentEnpDetails?.totalRecords ?? sites.length;
  const totalSitePages = Math.ceil(totalSiteRecords / pageSize);
  const siteStartIdx = (pageNumber - 1) * pageSize;
  const pagedSites = sites;

  /* ── Styles ── */
  const borderColor = darkMode ? "border-gray-700" : "border-gray-200";
  const headerBg = darkMode ? "bg-gray-800" : "bg-gray-100";
  const rowHover = darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50";
  const textMuted = darkMode ? "text-gray-400" : "text-gray-500";
  const textBody = darkMode ? "text-gray-200" : "text-gray-800";
  const divideColor = darkMode ? "divide-gray-700" : "divide-gray-200";
  const inputBg = darkMode
    ? "bg-gray-700 border-gray-600 text-gray-200 placeholder-gray-400"
    : "bg-white border-gray-300 text-gray-900 placeholder-gray-400";
  const sectionHeadingColor = darkMode ? "text-gray-200" : "text-gray-700";
  // Meal Type percentages carry no status of their own and were always green; use the
  // favorable token so they follow the saved color (default = same green-600/green-400).
  const subValueColor = getTextColor(BENCHMARKS_STATUS.ACHIEVED, darkMode);

  // `hasFetched` lets a failed request fall through to the empty state instead of
  // leaving the skeleton up forever.
  if (loading || (!currentEnpDetails && !hasFetched)) {
    return <KpiDetailsSkeleton variant="multi-table" />;
  }

  return (
    <div className="space-y-6">
      {/* ENP Overview (site view only – district view shows summary text inline) */}
      {!isDistrictView && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setIsOverviewExpanded((p) => !p)}
            className={`flex items-center gap-2 text-base font-semibold ${sectionHeadingColor} hover:opacity-80 transition-opacity`}
          >
            ENP Overview
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? "rotate-90" : ""}`}
            />
          </button>
          {isOverviewExpanded && (
            <KpiOverviewPanel
              actualLabel="ACTUAL ENP"
              actualValue={`${fmt(actualENPPercentage)}%`}
              benchmarkValue={`${fmt(benchmarkPercentage)}%`}
              differenceValue={`${sign}${fmt(differencePercentage)}%`}
              benchmarkStatusId={currentEnpDetails?.benchmarkStatusId ?? 3}
              summaryParts={overviewSummaryParts}
              darkMode={darkMode}
            />
          )}
        </div>
      )}

      {/* District-level ENP Overview */}
      {isDistrictView && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setIsOverviewExpanded((p) => !p)}
            className={`flex items-center gap-2 text-base font-semibold ${sectionHeadingColor} hover:opacity-80 transition-opacity`}
          >
            ENP Overview
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? "rotate-90" : ""}`}
            />
          </button>
          {isOverviewExpanded && (
            <KpiOverviewPanel
              actualLabel="ACTUAL ENP"
              actualValue={`${fmt(actualENPPercentage)}%`}
              benchmarkValue={`${fmt(benchmarkPercentage)}%`}
              differenceValue={`${sign}${fmt(differencePercentage)}%`}
              benchmarkStatusId={currentEnpDetails?.benchmarkStatusId ?? 3}
              summaryParts={overviewSummaryParts}
              darkMode={darkMode}
            />
          )}
        </div>
      )}

      {/* ENP by Meal Type */}
      {mealTypeRows.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setIsMealTypeExpanded((p) => !p)}
            className={`flex items-center gap-2 text-base font-semibold ${sectionHeadingColor} hover:opacity-80 transition-opacity`}
          >
            ENP by Meal Type
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isMealTypeExpanded ? "rotate-90" : ""}`}
            />
          </button>
          {isMealTypeExpanded && (
            <>
              <div
                className={`rounded-lg overflow-hidden border ${borderColor}`}
              >
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className={headerBg}>
                      <tr>
                        <th
                          className={`px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-left ${textMuted} border-r border-white`}
                        >
                          MEAL TYPE
                        </th>
                        {[
                          { label: "FREE ELIGIBLE", tooltip: "Free Eligible" },
                          { label: "REDUCED ELIGIBLE", tooltip: "Reduced Eligible" },
                          { label: "TOTAL ELIGIBLE", tooltip: "Total Eligible" },
                          { label: "FREE PART.", tooltip: "Free Participation" },
                          { label: "REDUCED PART.", tooltip: "Reduced Participation" },
                          { label: "TOTAL PART.", tooltip: "Total Eligible Participation" },
                          { label: "FREE NP", tooltip: "Free Not Participating" },
                          { label: "REDUCED NP", tooltip: "Reduced Not Participating" },
                          { label: "TOTAL ENP", tooltip: "Total Eligible Not Participating" },
                        ].map(({ label, tooltip }) => {
                          const isActive = mealTypeSortColumn === label;
                          const isGroupSeparator = label === "TOTAL ELIGIBLE";
                          return (
                            <th
                              key={label}
                              onClick={() => handleMealTypeSortChange(label)}
                              onMouseEnter={() => setMealTypeHoveredColumn(label)}
                              onMouseLeave={() => setMealTypeHoveredColumn(null)}
                              title={tooltip}
                              className={`h-12 px-4 py-2.5 text-xs font-medium uppercase tracking-wider text-right ${textMuted} select-none cursor-pointer ${mealTypeHoveredColumn === label ? (darkMode ? "bg-gray-600/40" : "bg-sky-100") : ""} ${isGroupSeparator ? "border-r border-white" : ""} transition-colors`}
                            >
                              <span className="inline-flex items-center justify-end w-full gap-1">
                                {label}
                                {isActive && (mealTypeSortOrder === "asc" ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />)}
                              </span>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${divideColor}`}>
                      {pagedMealTypes.map((row) => (
                        <tr key={row.mealTypeId} className={rowHover}>
                          <td
                            className={`px-4 py-3 text-sm font-medium ${textBody}`}
                          >
                            {row.mealType}
                          </td>
                          {/* Eligible */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.freeEligibleCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.freeEligiblePercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.reducedEligibleCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.reducedEligiblePercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.totalEligibleCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.totalEligiblePercentage)}%
                            </div>
                          </td>
                          {/* Participation */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.freeParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.freeParticipationPercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.reducedParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.reducedParticipationPercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.totalParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.totalParticipationPercentage)}%
                            </div>
                          </td>
                          {/* Non-Participation (ENP) */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.freeNonParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.freeNonParticipationPercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.reducedNonParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.reducedNonParticipationPercentage)}%
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={`font-medium ${textBody}`}>
                              {row.totalNonParticipationCount.toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(row.totalNonParticipationPercentage)}%
                            </div>
                          </td>
                        </tr>
                      ))}

                      {/* Grand Total row */}
                      {currentEnpDetails?.mealTypeTotal && (
                        <tr
                          className={`font-bold ${darkMode ? "bg-gray-700/50" : "bg-gray-50"}`}
                        >
                          <td className={`px-4 py-3 text-sm ${textBody}`}>
                            Grand Total
                          </td>
                          {/* Eligible */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .freeEligibleCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .freeEligiblePercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .reducedEligibleCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .reducedEligiblePercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .totalEligibleCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .totalEligiblePercentage,
                              )}
                              %
                            </div>
                          </td>
                          {/* Participation */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .freeParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .freeParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .reducedParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .reducedParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .totalParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .totalParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                          {/* Non-Participation (ENP) */}
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .freeNonParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .freeNonParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .reducedNonParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .reducedNonParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-right">
                            <div className={textBody}>
                              {(
                                currentEnpDetails.mealTypeTotal
                                  .totalNonParticipationCount ?? 0
                              ).toLocaleString()}
                            </div>
                            <div className={`text-xs ${subValueColor}`}>
                              {fmt(
                                currentEnpDetails.mealTypeTotal
                                  .totalNonParticipationPercentage,
                              )}
                              %
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Details by School */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDetailsExpanded((p) => !p)}
            className={`flex items-center gap-2 text-base font-semibold ${sectionHeadingColor} hover:opacity-80 transition-opacity`}
          >
            Details by School
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isDetailsExpanded ? "rotate-90" : ""}`}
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
                    ? NEEDS_ATTENTION_ACTIVE
                    : darkMode
                      ? "border-gray-500 text-gray-300 hover:bg-gray-700"
                      : "border-gray-400 text-gray-600 hover:bg-gray-100"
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
            <div className={`rounded-lg overflow-hidden border ${borderColor}`}>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className={headerBg}>
                    <tr>
                      {[
                        { label: "SCHOOL", key: "school", align: "left" as const, sortable: true },
                        { label: "ENROLLMENT", key: "enrollment", align: "right" as const, sortable: true },
                        { label: "F/R ELIGIBLE", key: "frEligible", align: "right" as const, sortable: true },
                        { label: "SERVING DAYS", key: "servingDays", align: "right" as const, sortable: true },
                        { label: "ENP", key: "enp", align: "right" as const, sortable: true },
                        { label: "ENP %", key: "enpPercentage", align: "right" as const, sortable: true },
                        { label: "ENP TARGET", key: "benchmark", align: "right" as const, sortable: true },
                        { label: "DIFF", key: "difference", align: "right" as const, sortable: true },
                      ].map(({ label, key, align, sortable }) => {
                        const isActive = sortColumn === key && pagedSites.length > 0;
                        const isSortable = isDistrictView && sortable && pagedSites.length > 0;
                        return (
                          <th
                            key={key}
                            onClick={() => isSortable && handleSortChange(key)}
                            onMouseEnter={() => isSortable && setHoveredColumn(key)}
                            onMouseLeave={() => isSortable && setHoveredColumn(null)}
                            className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap select-none ${isSortable ? "cursor-pointer" : ""} ${align === "left" ? "text-left" : "text-right"} ${textMuted} ${isSortable && hoveredColumn === key ? (darkMode ? "bg-gray-600/40" : "bg-sky-100") : ""} transition-colors`}
                          >
                            <span className={`inline-flex items-center ${align === "right" ? "justify-end w-full" : ""}`}>
                              {label}
                              {isSortable && isActive && (sortOrder === "asc" ? <ChevronUp className="ml-1 w-3.5 h-3.5" /> : <ChevronDown className="ml-1 w-3.5 h-3.5" />)}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${divideColor}`}>
                    {isTableLoading ? (
                      Array.from({ length: 10 }).map((_, idx) => (
                        <tr key={`skeleton-${idx}`} className={rowHover}>
                          {Array.from({ length: 8 }).map((_, colIdx) => (
                            <td key={colIdx} className={`px-4 py-3 text-sm h-10 ${textBody}`}>
                              <div className={`h-4 rounded animate-pulse ${darkMode ? "bg-gray-700" : "bg-gray-200"}`} />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : !loading && pagedSites.length === 0 ? (
                      <TableNoData darkMode={darkMode} colSpan={8} />
                    ) : (
                      pagedSites.map((site) => {
                        const diffSign =
                          (site?.differencePercentage ?? 0) >= 0 ? "+" : "";
                        const valueColor = getTextColor(
                          site?.benchmarkStatusId ?? 3,
                          darkMode,
                        );
                        const isClickable = isDistrictView && onSchoolClick;
                        return (
                          <tr key={site?.siteId} className={rowHover}>
                            <td
                              onClick={isClickable ? () => onSchoolClick?.(site?.siteId ?? 0, site?.schoolName ?? "Unknown") : undefined}
                              className={`px-4 py-3 text-sm font-medium ${darkMode ? "text-indigo-400" : "text-indigo-600"} ${isClickable ? "cursor-pointer underline-offset-2 hover:underline" : ""}`}
                            >
                              {site?.schoolName ?? "Unknown"}
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${textBody}`}>
                                {(site?.avgEnrollment ?? site?.enrollment ?? 0).toLocaleString()}
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium text-right ${textBody}`}>
                                {(site?.freeReducedEnrollment ?? 0).toLocaleString()}
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${textBody}`}>
                                {(site?.servingDays ?? 0).toLocaleString()}
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${textBody}`}>
                                {(site?.enpCount ?? 0).toLocaleString()}
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${valueColor}`}>
                                {fmt(site?.enpPercentage)}%
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${textBody}`}>
                                {fmt(site?.benchmarkPercentage)}%
                              </div>
                              <div className="h-3" />
                            </td>
                            <td className="px-4 py-3 text-sm text-right">
                              <div className={`font-medium ${valueColor}`}>
                                {`${diffSign}${fmt(site?.differencePercentage)}%`}
                              </div>
                              <div className="h-3" />
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            <div
              className={`flex items-center justify-between text-sm ${textMuted}`}
            >
              <div className="flex items-center gap-2">
                <span>
                  Showing {totalSiteRecords === 0 ? 0 : siteStartIdx + 1}–
                  {Math.min(siteStartIdx + pageSize, totalSiteRecords)} of{" "}
                  {totalSiteRecords}
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPageNumber(1);
                  }}
                  className={`px-2 py-1 rounded border text-xs ${inputBg}`}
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
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  disabled={pageNumber === 1}
                  className={`p-1 rounded disabled:opacity-40 ${darkMode ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}
                  aria-label="Previous page"
                >
                  <ChevronUp className="w-4 h-4 -rotate-90" />
                </button>
                <span>
                  Page {pageNumber} of {Math.max(1, totalSitePages)}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPageNumber((p) => Math.min(totalSitePages, p + 1))
                  }
                  disabled={pageNumber >= totalSitePages}
                  className={`p-1 rounded disabled:opacity-40 ${darkMode ? "hover:bg-gray-700" : "hover:bg-gray-100"}`}
                  aria-label="Next page"
                >
                  <ChevronDown className="w-4 h-4 -rotate-90" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

EnpDetails.displayName = "EnpDetails";

export default React.memo(EnpDetails);
