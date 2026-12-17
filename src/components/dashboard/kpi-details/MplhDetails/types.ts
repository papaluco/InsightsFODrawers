import { MplhDetailSite, MplhDetailsResponse, MplhSiteTypeSummaryRow } from "../../../../types/dashboard";

export interface IMplhDetailsProps {
  dateRange: { start: Date; end: Date };
  siteId: number;
  siteIdList?: number[];
  siteTypeIdList?: number[];
  onBack?: () => void;
  onSchoolClick?: (siteId: number, siteName: string) => void;
  onLoadingChange?: (isLoading: boolean) => void;
  onDataLoaded?: (data?: MplhDetailsResponse) => void;
}

export interface IAdultMealsTooltipProps {
  value: number;
  adultBreakfast: number;
  adultLunch: number;
  adultSnack: number;
  /** PrimeroEdge only — omitted for SchoolCafe so the tooltip keeps its three adult rows */
  adultSupper?: number;
  darkMode: boolean;
  isTotal?: boolean;
  isFirstRow?: boolean;
}

export interface IFetchParams {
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

export interface ISortableThProps {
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

export interface IMplhRowProps {
  site: MplhDetailSite;
  isClickable: boolean;
  darkMode: boolean;
  styles: MplhStyles;
  onSchoolClick?: (siteId: number, siteName: string) => void;
  index?: number;
  showSupper: boolean;
}

export interface ISiteTypeSummaryRowProps {
  row: MplhSiteTypeSummaryRow;
  darkMode: boolean;
  styles: MplhStyles;
  isTotal?: boolean;
  index?: number;
  showSupper: boolean;
}

export interface IDistrictAggregateRowProps {
  siteSummary?: {
    breakfastMeals?: number;
    lunchMeals?: number;
    snackMeals?: number;
    supperMeals?: number;
    alaCarteSaleAmount?: number;
    others?: number;
    totalMealEquivalent?: number;
    actualHour?: number;
    mplh?: number;
    benchmark?: number;
    difference?: number;
  };
  benchmarkStatusId?: number;
  darkMode: boolean;
  styles: MplhStyles;
  showSupper: boolean;
}

export type MplhStyles = {
  border: string;
  headerBg: string;
  rowHover: string;
  textMuted: string;
  textBody: string;
  divide: string;
  input: string;
  sectionHeading: string;
  backLink: string;
  schoolName: string;
  aggregateRow: string;
  error: string;
  pageButton: string;
  needsAttnActive: string;
  needsAttnInactive: string;
};

// Re-export for convenience
export type { MplhDetailSite, MplhDetailsResponse, MplhSiteTypeSummaryRow };
