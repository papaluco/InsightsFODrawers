import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, ChevronRight } from "lucide-react";
import { useStore } from "../../../../store/useStore";
import { NEEDS_ATTENTION_ACTIVE, getTextColor } from "../../../../utility/benchmarkStatusColor";
import { getColumnHoverClass } from "../../../SchoolPerformanceTable.helpers";
import { buildMplhSummary } from "../../../../utility/kpiSummaries";
import { formatMplhValue, formatMplhDifference, formatMplh, formatTotalMplh } from "../../../../utility/formatMplh";
import KpiOverviewPanel from "../shared/KpiOverviewPanel";
import SchoolSearchInput from "../shared/SchoolSearchInput";
import TableNoData from "../../../common/TableNoData";
import { KpiDetailsSkeleton } from "../skeleton";
import { useMplhData } from "./hooks/useMplhData";
import { useDrillDownGridState } from "../shared/useDrillDownGridState";
import MeqBreakdown from "./MeqBreakdown";
import { buildMeqBreakdown } from "./utils/mealEquivalents";
import { useDebounceSearch } from "../../../../hooks/useDebounceSearch";
import {
  IMplhDetailsProps,
  IAdultMealsTooltipProps,
  ISortableThProps,
  IMplhRowProps,
  ISiteTypeSummaryRowProps,
  IDistrictAggregateRowProps,
  MplhStyles,
  MplhDetailSite,
  MplhSiteTypeSummaryRow,
} from "./types";
import {
  PAGE_SIZE_OPTIONS,
  EMPTY_OVERVIEW_TEXT,
  includesSupperMeals,
  getSiteTypeColumns,
  getSchoolColumns,
} from "./constants";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function useMplhStyles(darkMode: boolean) {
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

const AdultMealsTooltip = React.memo<IAdultMealsTooltipProps>(({
  value, adultBreakfast, adultLunch, adultSnack, adultSupper, darkMode, isTotal, isFirstRow,
}) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const fmt = (n: number) => Number(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const adultMeals = adultBreakfast + adultLunch + adultSnack + (adultSupper ?? 0);

  const items = [
    // { label: "Adult Meals", value: adultMeals },
    { label: "Adult Breakfast", value: adultBreakfast },
    { label: "Adult Lunch", value: adultLunch },
    { label: "Adult Snack", value: adultSnack },
    ...(adultSupper !== undefined ? [{ label: "Adult Supper", value: adultSupper }] : []),
  ];

  if (isTotal) {
    return <span className={`${darkMode ? "text-gray-200" : "text-gray-800"}`}>{fmt(value)}</span>;
  }

  if (adultMeals === 0) {
    return <span className={`border-b border-dashed ${darkMode ? "border-gray-500 text-gray-200" : "border-gray-400 text-gray-800"}`}>{fmt(value)}</span>;
  }

  const tooltipPosition = isFirstRow ? "top-full mt-2" : "bottom-full mb-2";

  return (
    <div
      className="relative inline-block cursor-help"
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <span className={`border-b border-dashed ${darkMode ? "border-gray-500 text-gray-200" : "border-gray-400 text-gray-800"}`}>
        {fmt(value)}
      </span>
      {showTooltip && (
        <div
          className={`absolute z-50 right-full mr-3 ${tooltipPosition} bg-white border border-gray-200 rounded-lg shadow-lg p-4 min-w-max animate-in fade-in zoom-in-95 duration-150 pointer-events-auto`}
        >
          <div className="space-y-1.5">
            {items.map((item) => (
              <div key={item.label} className="flex justify-between text-xs leading-tight gap-x-4">
                <span className="text-gray-600">
                  {item.label}:
                </span>
                <span className="text-gray-700 text-right">
                  {fmt(item.value)}
                </span>
              </div>
            ))}
          </div>

          {/* Arrow indicator */}
          <div className="absolute top-1/2 transform -translate-y-1/2 -left-2 pointer-events-none">
            <div className="border-4 border-transparent border-r-white" />
          </div>
        </div>
      )}
    </div>
  );
});
AdultMealsTooltip.displayName = "AdultMealsTooltip";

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

interface IMplhRowProps {
  site: MplhDetailSite;
  isClickable: boolean;
  darkMode: boolean;
  styles: MplhStyles;
  onSchoolClick?: (siteId: number, siteName: string) => void;
  index?: number;
  showSupper: boolean;
}

interface ISiteTypeSummaryRowProps {
  row: MplhSiteTypeSummaryRow;
  darkMode: boolean;
  styles: MplhStyles;
  isTotal?: boolean;
  index?: number;
  showSupper: boolean;
}

const SiteTypeSummaryRow = React.memo<ISiteTypeSummaryRowProps>(({ row, darkMode, styles, isTotal, index, showSupper }) => {
  const statusColor = getTextColor(row.benchmarkStatusId ?? 0, darkMode);
  const fmtInt = (n: number | undefined) => Number(n ?? 0).toLocaleString("en-US");
  const fmtDec = (n: number | undefined) => Number(n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <tr className={isTotal ? `font-bold ${styles.aggregateRow}` : styles.rowHover}>
      <td className={`px-4 py-3 text-sm font-medium ${styles.textBody}`}>{isTotal ? "Total District" : row.siteType}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(row.breakfastMeals)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(row.lunchMeals)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(row.snackMeals)}</td>
      {showSupper && <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(row.supperMeals)}</td>}
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(row.alaCarteSaleAmount)}</td>
      <td className={`px-4 py-3 text-sm text-right ${!isTotal ? "border-b border-dashed border-gray-400 cursor-help whitespace-nowrap" : ""} ${styles.textBody}`}>
        {row.adultBreakfastMeals !== undefined ? (
          <AdultMealsTooltip
            value={row.others ?? 0}
            adultBreakfast={row.adultBreakfastMeals ?? 0}
            adultLunch={row.adultLunchMeals ?? 0}
            adultSnack={row.adultSnackMeals ?? 0}
            adultSupper={showSupper ? row.adultSupperMeals ?? 0 : undefined}
            darkMode={darkMode}
            isTotal={isTotal}
            isFirstRow={index === 0}
          />
        ) : (
          fmtInt(row.others)
        )}
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(row.totalMealEquivalent)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(row.actualHour)}</td>
      <td className={`px-4 py-3 text-sm font-medium ${statusColor} ${row.mplh === 0 ? 'text-center' : 'text-right'}`}>{isTotal ? formatTotalMplh(row.mplh) : formatMplh(row.mplh)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(row.benchmark)}</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{formatMplhDifference(row.difference)}</td>
    </tr>
  );
});
SiteTypeSummaryRow.displayName = "SiteTypeSummaryRow";

const MplhRow = React.memo<IMplhRowProps>(({ site, isClickable, darkMode, styles, onSchoolClick, index, showSupper }) => {
  const statusColor = getTextColor(site.benchmarkStatusId, darkMode);
  const fmtInt = (n: number) => Number(n ?? 0).toLocaleString("en-US");
  const fmtDec = (n: number) => Number(n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtHours = (n: number) => Number(n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <tr
      className={`${styles.rowHover} ${isClickable ? "cursor-pointer" : ""}`}
      onClick={isClickable ? () => onSchoolClick?.(site.siteId, site.siteName) : undefined}
    >
      <td className={`px-4 py-3 text-sm font-medium ${styles.schoolName} ${isClickable ? "underline-offset-2 hover:underline" : ""}`}>
        {site.siteName}
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(site.breakfastMeals ?? 0)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(site.lunchMeals ?? 0)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(site.snackMeals ?? 0)}</td>
      {showSupper && <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(site.supperMeals ?? 0)}</td>}
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(site.alaCarteSaleAmount ?? 0)}</td>
      <td className={`px-4 py-3 text-sm text-right border-b border-dashed border-gray-400 cursor-help whitespace-nowrap ${styles.textBody}`}>
        {site.adultBreakfastMeals !== undefined ? (
          <AdultMealsTooltip
            value={site.others ?? 0}
            adultBreakfast={site.adultBreakfastMeals ?? 0}
            adultLunch={site.adultLunchMeals ?? 0}
            adultSnack={site.adultSnackMeals ?? 0}
            adultSupper={showSupper ? site.adultSupperMeals ?? 0 : undefined}
            darkMode={darkMode}
            isFirstRow={index === 0}
          />
        ) : (
          fmtInt(site.others ?? 0)
        )}
      </td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(site.totalMealEquivalent ?? 0)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtHours(site.actualHour ?? 0)}</td>
      <td className={`px-4 py-3 text-sm font-medium ${statusColor} ${site.mplh === 0 ? 'text-center' : 'text-right'}`}>{formatMplh(site.mplh)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(site.benchmark ?? 0)}</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{formatMplhDifference(site.benchmarkDifference)}</td>
    </tr>
  );
});
MplhRow.displayName = "MplhRow";

interface IDistrictAggregateRowProps {
  siteSummary?: { breakfastMeals?: number; lunchMeals?: number; snackMeals?: number; supperMeals?: number; alaCarteSaleAmount?: number; others?: number; totalMealEquivalent?: number; actualHour?: number; mplh?: number; benchmark?: number; difference?: number };
  benchmarkStatusId?: number;
  darkMode: boolean;
  styles: MplhStyles;
  showSupper: boolean;
}

const DistrictAggregateRow = React.memo<IDistrictAggregateRowProps>(({
  siteSummary, benchmarkStatusId, darkMode, styles, showSupper,
}) => {
  const fmtInt = (n: number | undefined) => Number(n ?? 0).toLocaleString("en-US");
  const fmtDec = (n: number | undefined) => Number(n ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const statusColor = getTextColor(benchmarkStatusId, darkMode);

  return (
    <tr className={`font-bold ${styles.aggregateRow}`}>
      <td className={`px-4 py-3 text-sm font-medium ${styles.textBody}`}>Total</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(siteSummary?.breakfastMeals)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(siteSummary?.lunchMeals)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(siteSummary?.snackMeals)}</td>
      {showSupper && <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(siteSummary?.supperMeals)}</td>}
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(siteSummary?.alaCarteSaleAmount)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtInt(siteSummary?.others)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(siteSummary?.totalMealEquivalent)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(siteSummary?.actualHour)}</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{formatTotalMplh(siteSummary?.mplh)}</td>
      <td className={`px-4 py-3 text-sm text-right ${styles.textBody}`}>{fmtDec(siteSummary?.benchmark)}</td>
      <td className={`px-4 py-3 text-sm text-right font-medium ${statusColor}`}>{formatMplhDifference(siteSummary?.difference)}</td>
    </tr>
  );
});
DistrictAggregateRow.displayName = "DistrictAggregateRow";

// ─── Main Component ───────────────────────────────────────────────────────────

const MplhDetails: React.FC<IMplhDetailsProps> = ({
  dateRange, siteId, siteIdList, siteTypeIdList,
  onBack, onSchoolClick, onLoadingChange, onDataLoaded,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const {
    value: searchTerm,
    setValue: setSearchTerm,
    debouncedValue: throttledSearchTerm,
    setDebouncedValue: setThrottledSearchTerm,
  } = useDebounceSearch("");
  const { value: siteTypeSearchTerm, setValue: setSiteTypeSearchTerm, debouncedValue: throttledSiteTypeSearchTerm } = useDebounceSearch("");
  const [showNeedsAttentionOnly, setShowNeedsAttentionOnly] = useState(false);
  const [pageSize, setPageSize] = useState<number>(10);
  const [pageNumber, setPageNumber] = useState(1);
  const [sortColumn, setSortColumn] = useState("school");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [isSiteTypeSummaryExpanded, setIsSiteTypeSummaryExpanded] = useState(true);
  const [showNeedsAttentionSiteType, setShowNeedsAttentionSiteType] = useState(false);
  const [siteTypeSortColumn, setSiteTypeSortColumn] = useState("siteType");
  const [siteTypeSortOrder, setSiteTypeSortOrder] = useState<"asc" | "desc">("asc");
  const [siteTypeHoveredColumn, setSiteTypeHoveredColumn] = useState<string | null>(null);
  const [isDetailsExpanded, setIsDetailsExpanded] = useState(true);
  const [isMeqBreakdownExpanded, setIsMeqBreakdownExpanded] = useState(true);

  const styles = useMplhStyles(darkMode);
  const isDistrictView = siteId === 0;

  // Supper columns and the Adult Supper tooltip row are PrimeroEdge-only
  const showSupper = includesSupperMeals();
  const siteTypeColumns = useMemo(() => getSiteTypeColumns(showSupper), [showSupper]);
  const schoolColumns = useMemo(() => getSchoolColumns(showSupper), [showSupper]);


  // Fetch MPLH data
  const { data, loading, isTableLoading, fetchError } = useMplhData({
    dateRange, siteId, siteIdList, siteTypeIdList,
    debouncedSearch: throttledSearchTerm, showNeedsAttentionOnly,
    pageSize, pageNumber, sortColumn, sortOrder,
  });

  // Bubble loading state to parent
  useEffect(() => {
    onLoadingChange?.(loading);
  }, [loading, onLoadingChange]);

  // The school rows page client-side, so page 2 of a single-school response renders
  // empty — the district grid state is cleared on drill-in and put back on drill-out.
  // Both halves of the debounced search are set together so the restored view doesn't
  // refetch when the debounce catches up.
  useDrillDownGridState({
    siteId,
    capture: () => ({ pageNumber, pageSize, searchTerm, throttledSearchTerm, showNeedsAttentionOnly }),
    reset: () => {
      setPageNumber(1);
      setSearchTerm("");
      setThrottledSearchTerm("");
      setShowNeedsAttentionOnly(false);
    },
    restore: (saved) => {
      setPageNumber(saved.pageNumber);
      setPageSize(saved.pageSize);
      setSearchTerm(saved.searchTerm);
      setThrottledSearchTerm(saved.throttledSearchTerm);
      setShowNeedsAttentionOnly(saved.showNeedsAttentionOnly);
    },
  });


  const handlePageSizeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setPageSize(Number(e.target.value));
    setPageNumber(1);
  };

  const handleSort = useCallback((key: string) => {
    if (sortColumn === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(key);
      setSortOrder("asc");
    }
  }, [sortColumn, sortOrder]);

  const handleSiteTypeSort = useCallback((key: string) => {
    if (siteTypeSortColumn === key) {
      setSiteTypeSortOrder(siteTypeSortOrder === "asc" ? "desc" : "asc");
    } else {
      setSiteTypeSortColumn(key);
      setSiteTypeSortOrder("asc");
    }
  }, [siteTypeSortColumn, siteTypeSortOrder]);

  // Filter and sort site type summary (must be before early return for hook consistency)
  const filteredSiteTypeSummary = useMemo(() => {
    if (!data?.siteTypeSummaryList) return [];

    const filtered = data.siteTypeSummaryList.filter((row) => {
      const matchesSearch = row.siteType.toLowerCase().includes(throttledSiteTypeSearchTerm.toLowerCase());
      const matchesNeedsAttention = !showNeedsAttentionSiteType || row.benchmarkStatusId === 2; // 2 = NOT_ACHIEVED
      return matchesSearch && matchesNeedsAttention;
    });

    // Sort
    const getSortValue = (row: MplhSiteTypeSummaryRow, column: string): number | string => {
      const map: { [key: string]: number | string } = {
        siteType: row.siteType,
        totalMealEquivalent: row.totalMealEquivalent ?? 0,
        actualHour: row.actualHour ?? 0,
        mplh: row.mplh,
        benchmark: row.benchmark,
        difference: row.difference,
      };
      return map[column] ?? 0;
    };

    filtered.sort((a, b) => {
      const aVal = getSortValue(a, siteTypeSortColumn);
      const bVal = getSortValue(b, siteTypeSortColumn);

      if (typeof aVal === "string" && typeof bVal === "string") {
        return siteTypeSortOrder === "asc"
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      const aNum = Number(aVal);
      const bNum = Number(bVal);
      return siteTypeSortOrder === "asc" ? aNum - bNum : bNum - aNum;
    });

    return filtered;
  }, [data?.siteTypeSummaryList, throttledSiteTypeSearchTerm, showNeedsAttentionSiteType, siteTypeSortColumn, siteTypeSortOrder]);

  // Sort sites for Details by School (must be before early return for hook consistency)
  const sortedSites = useMemo(() => {
    const sites = data?.sitePage?.sites ?? [];
    if (sites.length === 0) return [];

    const sorted = [...sites].sort((a, b) => {
      let aVal: number | string = 0;
      let bVal: number | string = 0;

      switch (sortColumn) {
        case "school":
          aVal = a.siteName || "";
          bVal = b.siteName || "";
          return sortOrder === "asc"
            ? (aVal as string).localeCompare(bVal as string)
            : (bVal as string).localeCompare(aVal as string);

        
       
        case "meqs":
          aVal = Number(a.totalMealEquivalent ?? 0);
          bVal = Number(b.totalMealEquivalent ?? 0);
          break;
        case "hours":
          aVal = Number(a.actualHour ?? 0);
          bVal = Number(b.actualHour ?? 0);
          break;
        case "mplh":
          aVal = Number(a.mplh ?? 0);
          bVal = Number(b.mplh ?? 0);
          break;
        case "benchmark":
          aVal = Number(a.benchmark ?? 0);
          bVal = Number(b.benchmark ?? 0);
          break;
        case "difference":
          aVal = Number(a.benchmarkDifference ?? 0);
          bVal = Number(b.benchmarkDifference ?? 0);
          break;
        default:
          return 0;
      }

      // Number comparison
      const aNum = Number(aVal);
      const bNum = Number(bVal);
      return sortOrder === "asc" ? aNum - bNum : bNum - aNum;
    });

    return sorted;
  }, [data?.sitePage?.sites, sortColumn, sortOrder]);


  // School view explains the MPLH numerator the way the MEQs drawer does — counts from
  // the site row, conversion factors from the details response.
  const meqBreakdown = useMemo(() => {
    if (isDistrictView) return [];
    return buildMeqBreakdown(data?.sitePage?.sites?.[0], data?.mealEquivalentFactors);
  }, [isDistrictView, data?.sitePage?.sites, data?.mealEquivalentFactors]);

  useEffect(() => {
    onDataLoaded?.(
      data
        ? {
            ...data,
            siteTypeSummaryList: filteredSiteTypeSummary,
            sitePage: { ...data.sitePage, sites: sortedSites },
          }
        : undefined,
    );
  }, [data, filteredSiteTypeSummary, sortedSites, onDataLoaded]);

  // Show skeleton during loading
  if (loading) {
    return <KpiDetailsSkeleton variant="multi-table" sectionTitles={["Summary by Site Type", "Details by School"]} />;
  }

  if (!data) {
    return null;
  }

  const actualMplh = data.mplh ?? 0;
  const benchmarkVal = data.benchmark ?? 0;
  const differenceVal = data.difference ?? 0;
  const benchmarkStatusId = data.benchmarkStatusId ?? 0;

  // School view reads its MEQs and hours off the single site row the API returns.
  const siteRow = data.sitePage?.sites?.[0];
  const siteTotalMeq = siteRow?.totalMealEquivalent ?? 0;
  const siteActualHour = siteRow?.actualHour ?? 0;

  // A period with no meals served still returns a well-formed payload of zeros, so the
  // rows — not the MPLH figure — decide whether there is anything to describe.
  const hasOverviewData = isDistrictView
    ? (data.sitePage?.sites?.length ?? 0) > 0 || (data.siteTypeSummaryList?.length ?? 0) > 0
    : Boolean(siteRow);

  // Wording is shared with MplhExportAdapter; KpiOverviewPanel renders the parts.
  const overviewSummaryParts = hasOverviewData
    ? buildMplhSummary({
        actual: actualMplh,
        benchmark: benchmarkVal,
        difference: differenceVal,
        isDistrictView,
        format: (v) => v.toFixed(2),
      })
    : null;


  const pagedSites = sortedSites;
  const totalRecords = data.totalRecords ?? 0;
  const totalPages = Math.ceil(totalRecords / pageSize);

  return (
    <div className="space-y-6">
      {/* MPLH Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((p) => !p)}
          className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
        >
          MPLH Overview
          <ChevronRight
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? "rotate-90" : ""}`}
          />
        </button>
        {isOverviewExpanded && (
          isDistrictView ? (
            <KpiOverviewPanel
              actualLabel="ACTUAL MPLH"
              actualValue={formatMplhValue(actualMplh)}
              benchmarkValue={benchmarkVal.toFixed(2)}
              differenceValue={formatMplhDifference(differenceVal)}
              benchmarkStatusId={benchmarkStatusId}
              summaryParts={overviewSummaryParts}
              description={EMPTY_OVERVIEW_TEXT}
              darkMode={darkMode}
            />
          ) : (
            // School view shows the MPLH formula itself: MEQs ÷ labor hours = MPLH
            <KpiOverviewPanel
              actualLabel="TOTAL MEQs"
              actualValue={Math.round(siteTotalMeq).toLocaleString()}
              colorActualValue={false}
              firstSeparator="÷"
              benchmarkLabel="LABOR HOURS"
              benchmarkValue={siteActualHour.toFixed(2)}
              differenceLabel="Resulting MPLH"
              differenceValue={formatMplhValue(actualMplh)}
              benchmarkStatusId={benchmarkStatusId}
              summaryParts={overviewSummaryParts}
              description={EMPTY_OVERVIEW_TEXT}
              darkMode={darkMode}
            />
          )
        )}
      </div>

      {/* Meal Equivalents (school view) */}
      {!isDistrictView && meqBreakdown.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setIsMeqBreakdownExpanded((p) => !p)}
            className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
          >
            Meal Equivalents (MEQ)
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isMeqBreakdownExpanded ? "rotate-90" : ""}`}
            />
          </button>
          {isMeqBreakdownExpanded && (
            <MeqBreakdown
              rows={meqBreakdown}
              totalMeq={data.sitePage?.sites?.[0]?.totalMealEquivalent ?? 0}
              darkMode={darkMode}
              styles={styles}
            />
          )}
        </div>
      )}

      {/* Summary by Site Type */}
      {isDistrictView && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSiteTypeSummaryExpanded((p) => !p)}
              className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
            >
              Summary by Site Type
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isSiteTypeSummaryExpanded ? "rotate-90" : ""}`}
              />
            </button>
            {isSiteTypeSummaryExpanded && (
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => {
                    setShowNeedsAttentionSiteType((p) => !p);
                  }}
                  className={`px-3 py-1 text-xs font-semibold rounded-full border transition-colors ${
                    showNeedsAttentionSiteType
                      ? styles.needsAttnActive
                      : styles.needsAttnInactive
                  }`}
                >
                  NEEDS ATTENTION
                </button>
                <SchoolSearchInput
                  value={siteTypeSearchTerm}
                  onChange={(val) => setSiteTypeSearchTerm(val)}
                  darkMode={darkMode}
                  placeholder="Search site type..."
                />
              </div>
            )}
          </div>

          {isSiteTypeSummaryExpanded && (
            <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className={styles.headerBg}>
                    <tr>
                      {siteTypeColumns.map((col) => (
                        <SortableTh
                          key={col.key}
                          label={col.label}
                          columnKey={col.key}
                          align={col.align}
                          sortColumn={siteTypeSortColumn}
                          sortOrder={siteTypeSortOrder}
                          hoveredColumn={siteTypeHoveredColumn}
                          darkMode={darkMode}
                          textMuted={styles.textMuted}
                          sortable={["actualHour", "totalMealEquivalent", "siteType", "mplh", "benchmark", "difference"].includes(col.key) && filteredSiteTypeSummary.length > 0}
                          onSort={handleSiteTypeSort}
                          onHover={setSiteTypeHoveredColumn}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${styles.divide}`}>
                    {isTableLoading ? (
                      Array.from({ length: Math.min(5, 3) }).map((_, idx) => (
                        <tr key={`skeleton-${idx}`} className={styles.rowHover}>
                          {siteTypeColumns.map(({ key }) => (
                            <td key={key} className={`px-4 py-3 text-sm h-10 ${styles.textBody}`}>
                              <div className={`h-4 rounded animate-pulse ${darkMode ? "bg-gray-700" : "bg-gray-200"}`} />
                            </td>
                          ))}
                        </tr>
                      ))
                    ) : filteredSiteTypeSummary.length === 0 ? (
                      <TableNoData darkMode={darkMode} colSpan={siteTypeColumns.length} />
                    ) : (
                      <>
                        {filteredSiteTypeSummary.map((row, idx) => (
                          <SiteTypeSummaryRow
                            key={`${row.siteType}-${idx}`}
                            row={row}
                            darkMode={darkMode}
                            styles={styles}
                            index={idx}
                            showSupper={showSupper}
                          />
                        ))}
                        {data.siteTypeSummaryTotal && (
                          <SiteTypeSummaryRow
                            row={data.siteTypeSummaryTotal}
                            darkMode={darkMode}
                            styles={styles}
                            isTotal={true}
                            showSupper={showSupper}
                          />
                        )}
                      </>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Details by School */}
      {isDistrictView && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDetailsExpanded((p) => !p)}
              className={`flex items-center gap-2 text-base font-semibold ${styles.sectionHeading} hover:opacity-80 transition-opacity`}
            >
              Details by School
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isDetailsExpanded ? "rotate-90" : ""}`}
              />
            </button>
            {isDetailsExpanded && (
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
                  placeholder="Search school..."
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
                        {schoolColumns.map((col) => (
                          <SortableTh
                            key={col.key}
                            label={col.label}
                            columnKey={col.key}
                            align={col.align}
                            sortColumn={sortColumn}
                            sortOrder={sortOrder}
                            hoveredColumn={hoveredColumn}
                            darkMode={darkMode}
                            textMuted={styles.textMuted}
                            sortable={["school", "meqs", "hours", "mplh", "benchmark", "difference"].includes(col.key) && pagedSites.length > 0}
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
                            {schoolColumns.map(({ key }) => (
                              <td key={key} className={`px-4 py-3 text-sm h-10 ${styles.textBody}`}>
                                <div className={`h-4 rounded animate-pulse ${darkMode ? "bg-gray-700" : "bg-gray-200"}`} />
                              </td>
                            ))}
                          </tr>
                        ))
                      ) : pagedSites.length === 0 ? (
                        <TableNoData darkMode={darkMode} colSpan={schoolColumns.length} />
                      ) : (
                        <>
                          {pagedSites.map((site, idx) => (
                            <MplhRow
                              key={site.siteId}
                              site={site}
                              isClickable={true}
                              darkMode={darkMode}
                              styles={styles}
                              onSchoolClick={onSchoolClick}
                              index={idx}
                              showSupper={showSupper}
                            />
                          ))}
                          <DistrictAggregateRow
                            siteSummary={data.sitePage?.siteSummary}
                            benchmarkStatusId={benchmarkStatusId}
                            darkMode={darkMode}
                            styles={styles}
                            showSupper={showSupper}
                          />
                        </>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination */}
              <div className={`flex items-center justify-between text-sm ${styles.textMuted}`}>
                <div className="flex items-center gap-2">
                  <span>
                    Showing {totalRecords === 0 ? 0 : (pageNumber - 1) * pageSize + 1}–{Math.min(pageNumber * pageSize, totalRecords)} of {totalRecords}
                  </span>
                  <select
                    value={pageSize}
                    onChange={handlePageSizeChange}
                    className={`px-2 py-1 rounded border text-xs ${styles.input}`}
                  >
                    {PAGE_SIZE_OPTIONS.map((s) => (
                      <option key={s} value={s}>Show {s}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                    disabled={pageNumber === 1}
                    className={`p-1 rounded disabled:opacity-40 ${styles.pageButton}`}
                    aria-label="Previous page"
                  >
                    <ChevronUp className="w-4 h-4 -rotate-90" />
                  </button>
                  <span>Page {pageNumber} of {Math.max(1, totalPages)}</span>
                  <button
                    type="button"
                    onClick={() => setPageNumber((p) => Math.min(totalPages, p + 1))}
                    disabled={pageNumber >= totalPages}
                    className={`p-1 rounded disabled:opacity-40 ${styles.pageButton}`}
                    aria-label="Next page"
                  >
                    <ChevronDown className="w-4 h-4 -rotate-90" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Error state */}
      {fetchError && (
        <div className={`rounded-lg border ${styles.border} p-4`}>
          <p className={`text-sm ${styles.error}`}>{fetchError}</p>
        </div>
      )}
    </div>
  );
};

MplhDetails.displayName = "MplhDetails";

export default React.memo(MplhDetails);
