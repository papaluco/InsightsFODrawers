import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  AcademicYear,
  AuthorizedSite,
  AuthorizedSiteState,
  BenchmarkResponse,
  DateFilterData,
  EcoDisadvantage,
  ExceptionDetails,
  Filters,
  BenchMarkHistoryEntry,
  WasteDisplayUnit,
  GlobalFeature,
  InventoryValuePayload,
  KPI,
  KPIValue,
  MealEquivalentResponse,
  MealsADP,
  MenuItemcategories,
  RegionSites,
  RevenuePayload,
  School,
  SiteType,
  User,
  WasteMetrics,
  InventoryRateOverviewResponse,
  ItemFilters,
  PhysicalInventoryDiscrepancyResponse,
  MplhRegionResponse,
  MplhSiteResponse,
  PnaRegionResponse,
  EnpRegionResponse
} from "../types";
import type {
  AlaCarteRegionResponse,
  ReimbursablesRegionResponse
} from "../types/dashboard";
import { TODAY } from "../components/dashboard/constants";
import { MealsEligibility } from "../components/distribution/order-details/types";
import { getRecipes, getRecipeConfigData } from "../lib/api";
import type {
  MeasureApiType,
  SecondaryMeasureApiType,
} from "../pages/RecipeAI/data/constants";
import type { IUser } from "../types";

interface CachedProfile {
  email: string;
  name: string;
  avatar_url?: string;
}

interface CustomDateRange {
  start: Date;
  end: Date;
  id: string | number | null;
}

// Define minimal types for OnBoardAIData
interface HACCPOption {
  name: string;
  id: number;
}

// Define tag type for recipe config data
interface TagOption {
  tagId?: string;
  text?: string;
  name?: string;
  tagName?: string;
  label?: string;
  value?: string;
  description?: string;
  id?: string;
  regionId?: number;
}

interface OnBoardAIDataState {
  onBoardAIData: unknown | null;
  allRecipeNames: string[];
  haccpOptions: HACCPOption[];
  units: unknown[];
  allergens: unknown[];
  loadingOnBoardAIData: boolean;
  fetchOnBoardAIData: (districtId: string, userId: string) => Promise<void>;
  // Recipe config data
  recipeConfigData: unknown | null;
  availableTags: TagOption[];
  loadingRecipeConfigData: boolean;
  fetchRecipeConfigData: (districtId: string, userId: string) => Promise<void>;
}

// Define Recipe type for recipeDetails
export interface Recipe {
  id: string;
  name: string;
  category: string;
  tags: string[];
  haccpProcess: string;
  haccpProcessId: string | null;
  prepTime: string | null;
  cookTime: string | null;
  servings: {
    noOfServings: string;
    amount: string;
    measure: string;
    strictBatching: boolean;
  };
  steps: Array<{
    description: string | null;
    stepNumber: number;
    ingredients: Array<{
      name: string;
      description: string;
      quantity: string;
      scMenuItem: string;
      scAmount: string;
      scDescription: string;
      stepNumber: number;
      primaryUnit: string;
      primaryMeasure: string;
      measureOptions: MeasureApiType[];
      selectedMeasure: MeasureApiType | null;
      secondaryMeasures: SecondaryMeasureApiType[];
      selectedSecondaryMeasure: SecondaryMeasureApiType | null;
      selectedSecondaryUnit: string;
    }>;
  }>;
  noAllergenIndicated: boolean;
  allergens: Array<{
    name: string;
    id: string | null;
    indicatorId: string | null;
  }>;
  statusId: number;
  updatedDate: string | null;
  updatedBy: number | null;
  documentType: string;
  documentId: string;
}

interface State {
  user: User | null;
  authorizedSites: AuthorizedSiteState;
  sites: RegionSites | null;
  schools: School[];
  isLoadingSiteTypes: boolean;
  setIsLoadingSiteTypes: (isLoading: boolean) => void;
  isLoadingAcademicYears: boolean;
  isHistoryLoading: boolean;
  isBenchmarkValuesUpdated: boolean;
  isInventoryValueEnabled: boolean;
  setInventoryValueEnabled: (isInventoryValueEnabled: boolean) => void;
  wasteDisplayUnit: WasteDisplayUnit;
  setWasteDisplayUnit: (wasteDisplayUnit: WasteDisplayUnit) => void;
  setIsHistoryLoading: (isHistoryLoading: boolean) => void;
  setIsLoadingAcademicYears: (isLoading: boolean) => void;
  setIsBenchmarkValuesUpdated: (isBenchmarkValuesUpdated: boolean) => void;
  siteTypes: SiteType[];
  setSiteTypes: (siteTypes: SiteType[]) => void;
  academicYears: AcademicYear[];
  setAcademicYears: (academicYears: AcademicYear[]) => void;
  benchmarks: BenchmarkResponse | null;
  setBenchmarks: (benchmarks: BenchmarkResponse | null) => void;
  benchmarkOriginalData: BenchmarkResponse | null;
  setBenchmarkOriginalData: (
    benchmarkOriginalData: BenchmarkResponse | null,
  ) => void;
  selectedYear: number | null;
  setSelectedYear: (year: number) => void;
  filters: Filters;
  menuItemCategories: MenuItemcategories[];
  kpis: KPI[];
  historyEntry: BenchMarkHistoryEntry[] | null;
  schoolPerformanceLoading: boolean;
  schoolPerformanceTrendsLoading: boolean;
  kpiValues: KPIValue[];
  selectedTimeframe: number;
  isNavCollapsed: boolean;
  trendingItems: [];
  itemFilters: ItemFilters | null;
  totalSiteCount: number;
  customDateRange: CustomDateRange | null;
  darkMode: boolean;
  ecoDis: EcoDisadvantage | ExceptionDetails | null;
  revenueDetails: RevenuePayload | ExceptionDetails | null;
  meqs: MealEquivalentResponse | ExceptionDetails | null;
  wasteInfo: WasteMetrics | ExceptionDetails | null;
  inventoryInfo: InventoryValuePayload | ExceptionDetails | null;
  mealRegionDetails: MealsEligibility | ExceptionDetails | null;
  mealsADP: MealsADP | ExceptionDetails | null;
  selectedSchoolId: number;
  dateFilterOptions: DateFilterData | null;
  menuDateFilterOptions: DateFilterData | null;
  dashboardLoading: boolean;
  kpiErrors: Record<string, string>;
  setKpiError: (key: string, message: string) => void;
  clearKpiErrors: () => void;
  inventoryTurnOverInfo: InventoryRateOverviewResponse | null;
  physicalInventoryDiscrepancyInfo: PhysicalInventoryDiscrepancyResponse | null;
  mplhInfo: MplhRegionResponse | MplhSiteResponse | null;
  pnaInfo: PnaRegionResponse | null;
  enpInfo: EnpRegionResponse | null;
  alacartInfo: AlaCarteRegionResponse | null;
  reimbursablesInfo: ReimbursablesRegionResponse | null;
  globalFeatures: GlobalFeature[];
  setGlobalFeatures: (features: GlobalFeature[]) => void;
  insightsUserProfile: IUser | null;
  setInsightsUserProfile: (profile: IUser | null) => void;
  setAuthorizedSites: (sites: AuthorizedSite[]) => void;
  setAuthorizedSitesLoading: (isLoading: boolean) => void;
  setAuthorizedSitesLoaded: (isLoaded: boolean) => void;
  setAuthorizedSitesAuthorization: (hasAuthorization: boolean) => void;
  setIsNavCollapsed: (isNavCollapsed: boolean) => void;
  setDateFilterOptions: (dateFilterOptions: DateFilterData) => void;
  setMenuDateFilterOptions: (menuDateFilterOptions: DateFilterData) => void;
  cachedProfile: CachedProfile | null;
  setUser: (user: User | null) => void;
  setSelectedSchool: (selectedSchoolId: number) => void;
  setSites: (sites: RegionSites | null) => void;
  setSchools: (schools: School[]) => void;
  setFilters: (filters: Filters) => void;
  setMenuItemCategory: (MenuItemcategories: []) => void;
  setKpis: (kpis: KPI[]) => void;
  setHistoryEntry: (historyEntry: BenchMarkHistoryEntry[] | null) => void;
  setEcoDis: (ecoDis: EcoDisadvantage) => void;
  setMealsADP: (mealsADP: MealsADP) => void;
  setMealRegionDetails: (mealRegionDetails: MealsEligibility) => void;
  setRevenueDetails: (revenueDetails: RevenuePayload) => void;
  setMeqs: (meqs: MealEquivalentResponse | ExceptionDetails) => void;
  setWasteInfo: (wasteInfo: WasteMetrics | ExceptionDetails) => void;
  setInventoryInfo: (
    inventoryInfo: InventoryValuePayload | ExceptionDetails | null,
  ) => void;
  setKPIValues: (values: KPIValue[]) => void;
  setSelectedTimeframe: (timeframe: number) => void;
  setCustomDateRange: (range: CustomDateRange | null) => void;
  toggleDarkMode: () => void;
  setCachedProfile: (profile: CachedProfile | null) => void;
  recipeDetails: Recipe[];
  setRecipeDetails: (details: Recipe[]) => void;
  setTotalSiteCount: (totalSiteCount: number) => void;
  setTrendingItems: (trendingItems: []) => void;
  setItemFilters: (itemFilters: ItemFilters | null) => void;
  isFromMenuPlanner: boolean;
  setIsFromMenuPlanner: (isFromMenuPlanner: boolean) => void;
  setInventoryRateOverview: (
    inventoryRateOverview: InventoryRateOverviewResponse | null,
  ) => void;
  setPhysicalInventoryDiscrepancyInfo: (
    physicalInventoryDiscrepancyInfo: PhysicalInventoryDiscrepancyResponse | null,
  ) => void;
  setMplhInfo: (mplhInfo: MplhRegionResponse | MplhSiteResponse | null) => void;
  setPnaInfo: (pnaInfo: PnaRegionResponse | null) => void;
  setEnpInfo: (enpInfo: EnpRegionResponse | null) => void;
  setAlaCarteInfo: (alacartInfo: AlaCarteRegionResponse | null) => void;
  setReimbursablesInfo: (reimbursablesInfo: ReimbursablesRegionResponse | null) => void;

}

interface StoreActions {
  setSchoolPerformanceLoading: (schoolPerformanceLoading: boolean) => void;
  setSchoolPerformanceTrendsLoading: (
    schoolPerformanceTrendsLoading: boolean,
  ) => void;
  setDashboardLoading: (dashboardLoading: boolean) => void;
  setDateFilterOptions: (dateFilterOptions: DateFilterData) => void;
  setMenuDateFilterOptions: (menuDateFilterOptions: DateFilterData) => void;
  setSelectedSchool: (selectedSchoolId: number) => void;
  setUser: (user: User | null) => void;
  setEcoDis: (ecoDis: EcoDisadvantage | ExceptionDetails) => void;
  setMealsADP: (mealsADP: MealsADP | ExceptionDetails) => void;
  setMealRegionDetails: (
    mealRegionDetails: MealsEligibility | ExceptionDetails,
  ) => void;
  setRevenueDetails: (
    revenueDetails: RevenuePayload | ExceptionDetails,
  ) => void;
  setSites: (sites: RegionSites | null) => void;

  setFilters: (filters: Filters) => void;
  setMenuItemCategory: (MenuItemcategories: MenuItemcategories[]) => void;
  setKpis: (kpis: KPI[]) => void;
  setHistoryEntry: (historyEntry: BenchMarkHistoryEntry[] | null) => void;
  setKPIValues: (kpiValues: KPIValue[]) => void;
  setWasteInfo: (wasteInfo: WasteMetrics | ExceptionDetails) => void;
  setSelectedTimeframe: (selectedTimeframe: number) => void;
  setCustomDateRange: (range: CustomDateRange | null) => void;
  toggleDarkMode: () => void;
  setCachedProfile: (profile: CachedProfile | null) => void;
  setMeqs: (meqs: MealEquivalentResponse | ExceptionDetails) => void;
  setRecipeDetails: (details: Recipe[]) => void;
  setTotalSiteCount: (totalSiteCount: number) => void;
  setTrendingItems: (trendingItems: []) => void;
  setItemFilters: (itemFilters: ItemFilters) => void;
  setIsFromMenuPlanner: (isFromMenuPlanner: boolean) => void;
}

type StoreState = State & StoreActions & OnBoardAIDataState;

type PersistedState = Pick<StoreState, "darkMode" | "cachedProfile">;

export const useStore = create<StoreState>()(
  persist(
    (set) => ({
      user: null,
      authorizedSites: {
        sites: [],
        siteTypeIds: [],
        isLoaded: false,
        isLoading: false,
        hasAuthorization: false,
      },
      isLoadingSiteTypes: true,
      isBenchmarkValuesUpdated: false,
      setIsBenchmarkValuesUpdated: (isBenchmarkValuesUpdated: boolean) =>
        set({ isBenchmarkValuesUpdated }),
      selectedYear: null,
      setSelectedYear: (year: number) => set({ selectedYear: year }),
      benchmarks: null,
      benchmarkOriginalData: null,
      setBenchmarkOriginalData: (
        benchmarkOriginalData: BenchmarkResponse | null,
      ) => set({ benchmarkOriginalData }),
      setBenchmarks: (benchmarks: BenchmarkResponse | null) =>
        set({ benchmarks }),
      setIsLoadingSiteTypes: () => set({ isLoadingSiteTypes: true }),
      isLoadingAcademicYears: true,
      isHistoryLoading: true,
      isInventoryValueEnabled: false,
      setInventoryValueEnabled: (isInventoryValueEnabled: boolean) =>
        set({ isInventoryValueEnabled }),
      // District-wide Waste display; loaded/saved via lib/service/settings/insightsSettingsService
      wasteDisplayUnit: "dollar",
      setWasteDisplayUnit: (wasteDisplayUnit: WasteDisplayUnit) =>
        set({ wasteDisplayUnit }),
      setIsHistoryLoading: (isHistoryLoading: boolean) =>
        set({ isHistoryLoading }),
      setIsLoadingAcademicYears: (isLoadingAcademicYears) =>
        set({ isLoadingAcademicYears: isLoadingAcademicYears }),
      academicYears: [],
      setAcademicYears: (academicYears: AcademicYear[]) =>
        set({ academicYears }),
      siteTypes: [],
      setSiteTypes: (siteTypes: SiteType[]) => set({ siteTypes }),
      isNavCollapsed: false,
      selectedFilter: {},
      setIsNavCollapsed: (isNavCollapsed: boolean) => set({ isNavCollapsed }),
      sites: null,
      schools: [],
      filters: { siteIdList: [], siteTypeIdList: [] },
      menuItemCategories: [],
      ecoDis: null,
      revenueDetails: null,
      mealRegionDetails: null,
      kpis: [],
      historyEntry: [],
      kpiValues: [],
      trendingItems: [],
      itemFilters: null,
      selectedTimeframe: TODAY,
      totalSiteCount: 0,
      customDateRange: null,
      darkMode: false,
      cachedProfile: null,
      meqs: null,
      wasteInfo: null,
      inventoryInfo: null,
      dashboardLoading: true,
      kpiErrors: {},
      mealsADP: null,
      selectedSchoolId: 0,
      dateFilterOptions: null,
      menuDateFilterOptions: null,
      schoolPerformanceLoading: false,
      schoolPerformanceTrendsLoading: false,
      onBoardAIData: null,
      allRecipeNames: [],
      haccpOptions: [],
      units: [],
      allergens: [],
      loadingOnBoardAIData: false,
      // Recipe config data
      recipeConfigData: null,
      availableTags: [],
      loadingRecipeConfigData: false,
      isFromMenuPlanner: false,
      inventoryTurnOverInfo: null,
      physicalInventoryDiscrepancyInfo: null,
      mplhInfo: null,
      pnaInfo: null,
      enpInfo: null,
      alacartInfo: null,
      reimbursablesInfo: null,
      globalFeatures: [],
      insightsUserProfile: null,
      fetchOnBoardAIData: async (districtId: string, userId: string) => {
        set({ loadingOnBoardAIData: true });
        try {
          const response = await getRecipes(districtId, userId);
          const data = response?.PayLoad || {};
          set({
            onBoardAIData: data,
            allRecipeNames: (data.recipes || [])
              .map((r: { recipeName?: string }) =>
                r.recipeName?.trim().toLowerCase(),
              )
              .filter(Boolean),
            haccpOptions: Array.isArray(data.haccpProcess)
              ? data.haccpProcess.reduce(
                  (
                    acc: HACCPOption[],
                    curr: {
                      haccpProcessName?: string;
                      haccpProcessId?: number;
                    },
                  ) => {
                    if (
                      curr?.haccpProcessName &&
                      !acc.some((opt) => opt.name === curr.haccpProcessName)
                    ) {
                      acc.push({
                        name: curr.haccpProcessName,
                        id: curr.haccpProcessId ?? 0,
                      });
                    }
                    return acc;
                  },
                  [] as HACCPOption[],
                )
              : [],
            units: Array.isArray(data.units) ? data.units : [],
            allergens: Array.isArray(data.allergens) ? data.allergens : [],
            loadingOnBoardAIData: false,
          });
        } catch {
          set({
            onBoardAIData: null,
            allRecipeNames: [],
            haccpOptions: [],
            units: [],
            allergens: [],
            loadingOnBoardAIData: false,
          });
        }
      },
      fetchRecipeConfigData: async (districtId: string, userId: string) => {
        set({ loadingRecipeConfigData: true });
        try {
          const response = await getRecipeConfigData(districtId, userId);
          const data = response?.PayLoad || {};

          // Try different possible structures for tags
          let tags = [];
          if (Array.isArray(data.tags)) {
            tags = data.tags;
          } else if (Array.isArray(data.Tags)) {
            tags = data.Tags;
          } else if (Array.isArray(data.tagList)) {
            tags = data.tagList;
          } else if (Array.isArray(data.TagList)) {
            tags = data.TagList;
          } else if (Array.isArray(data.tagOptions)) {
            tags = data.tagOptions;
          } else if (Array.isArray(data.TagOptions)) {
            tags = data.TagOptions;
          } else if (Array.isArray(data.availableTags)) {
            tags = data.availableTags;
          } else if (Array.isArray(data.AvailableTags)) {
            tags = data.AvailableTags;
          }

          set({
            recipeConfigData: data,
            availableTags: tags,
            loadingRecipeConfigData: false,
          });
        } catch (error) {
          console.error("Error fetching RecipeConfigData:", error);
          set({
            recipeConfigData: null,
            availableTags: [],
            loadingRecipeConfigData: false,
          });
        }
      },
      setSchoolPerformanceLoading: (schoolPerformanceLoading: boolean) =>
        set({ schoolPerformanceLoading }),
      setSchoolPerformanceTrendsLoading: (
        schoolPerformanceTrendsLoading: boolean,
      ) => set({ schoolPerformanceTrendsLoading }),
      setDashboardLoading: (dashboardLoading: boolean) =>
        set({ dashboardLoading }),
      setKpiError: (key: string, message: string) =>
        set((state) => ({ kpiErrors: { ...state.kpiErrors, [key]: message } })),
      clearKpiErrors: () => set({ kpiErrors: {} }),
      // DateFilter carries the district Waste $/% setting; callers that omit it keep the current unit
      setDateFilterOptions: (dateFilterOptions: DateFilterData) =>
        set(
          dateFilterOptions.insightsSettings === undefined
            ? { dateFilterOptions }
            : {
                dateFilterOptions,
                wasteDisplayUnit: dateFilterOptions.insightsSettings?.isWasteBenchmarkInPercentage ? "percent" : "dollar",
              },
        ),
      setMenuDateFilterOptions: (menuDateFilterOptions: DateFilterData) =>
        set({ menuDateFilterOptions: menuDateFilterOptions }),
      setSelectedSchool: (selectedSchoolId: number) =>
        set({ selectedSchoolId }),
      setUser: (user: User | null) => set({ user }),
      setSchools: (schools: School[]) => set({ schools }),
      setSites: (sites: RegionSites | null) => set({ sites }),
      setFilters: (filters: Filters) => set({ filters }),
      setEcoDis: (ecoDis: EcoDisadvantage | ExceptionDetails) =>
        set({ ecoDis }),
      setMealsADP: (mealsADP: MealsADP | ExceptionDetails) => set({ mealsADP }),
      setMealRegionDetails: (
        mealRegionDetails: MealsEligibility | ExceptionDetails,
      ) => set({ mealRegionDetails }),
      setRevenueDetails: (revenueDetails: RevenuePayload | ExceptionDetails) =>
        set({ revenueDetails }),
      setMenuItemCategory: (menuItemCategories: MenuItemcategories[]) =>
        set({ menuItemCategories }),
      setKpis: (kpis: KPI[]) => set({ kpis }),
      setHistoryEntry: (historyEntry: BenchMarkHistoryEntry[] | null) =>
        set({ historyEntry }),
      setKPIValues: (kpiValues: KPIValue[]) => set({ kpiValues }),
      setWasteInfo: (wasteInfo: WasteMetrics | ExceptionDetails) =>
        set({ wasteInfo }),
      setInventoryInfo: (
        inventoryInfo: InventoryValuePayload | ExceptionDetails,
      ) => set({ inventoryInfo }),
      setSelectedTimeframe: (selectedTimeframe: number) =>
        set({ selectedTimeframe }),
      setCustomDateRange: (range: CustomDateRange | null) =>
        set({ customDateRange: range }),
      toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
      setCachedProfile: (profile: CachedProfile | null) =>
        set({ cachedProfile: profile }),
      setMeqs: (meqs: MealEquivalentResponse | ExceptionDetails) =>
        set({ meqs }),
      recipeDetails: [],
      setRecipeDetails: (details: Recipe[]) => set({ recipeDetails: details }),
      setTotalSiteCount: (totalSiteCount: number) => set({ totalSiteCount }),
      setTrendingItems: (trendingItems: []) => set({ trendingItems }),
      setItemFilters: (itemFilters: ItemFilters | null) => set({ itemFilters }),
      setIsFromMenuPlanner: (isFromMenuPlanner: boolean) =>
        set({ isFromMenuPlanner }),
      setInventoryRateOverview: (
        inventoryTurnOverInfo: InventoryRateOverviewResponse | null,
      ) => set({ inventoryTurnOverInfo }),
      setPhysicalInventoryDiscrepancyInfo: (
        physicalInventoryDiscrepancyInfo: PhysicalInventoryDiscrepancyResponse | null,
      ) => set({ physicalInventoryDiscrepancyInfo }),
      setMplhInfo: (mplhInfo: MplhResponse | null) => set({ mplhInfo }),
      setPnaInfo: (pnaInfo: PnaRegionResponse | null) => set({ pnaInfo }),
      setEnpInfo: (enpInfo: EnpRegionResponse | null) => set({ enpInfo }),
      setAlaCarteInfo: (alacartInfo: AlaCarteRegionResponse | null) => set({ alacartInfo }),
      setReimbursablesInfo: (reimbursablesInfo: ReimbursablesRegionResponse | null) => set({ reimbursablesInfo }),
      setGlobalFeatures: (globalFeatures: GlobalFeature[]) => set({ globalFeatures }),
      setInsightsUserProfile: (profile: IUser | null) => set({ insightsUserProfile: profile }),
      setAuthorizedSites: (sites: AuthorizedSite[]) =>
        set((state) => ({
          authorizedSites: {
            ...state.authorizedSites,
            sites,
            siteTypeIds: [...new Set(sites.map((s) => s.siteTypeId))],
          },
        })),
      setAuthorizedSitesLoading: (isLoading: boolean) =>
        set((state) => ({
          authorizedSites: { ...state.authorizedSites, isLoading },
        })),
      setAuthorizedSitesLoaded: (isLoaded: boolean) =>
        set((state) => ({
          authorizedSites: { ...state.authorizedSites, isLoaded },
        })),
      setAuthorizedSitesAuthorization: (hasAuthorization: boolean) =>
        set((state) => ({
          authorizedSites: { ...state.authorizedSites, hasAuthorization },
        })),
    }),
    {
      name: "schoolcafe-storage",
      partialize: (state: StoreState): PersistedState => ({
        darkMode: state.darkMode,
        cachedProfile: state.cachedProfile,
      }),
      onRehydrateStorage: () => () => {
        localStorage.removeItem("schoolcafe-storage");
      },
    },
  ),
);
