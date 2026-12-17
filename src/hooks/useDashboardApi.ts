import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { format, startOfDay, endOfDay } from "date-fns";
import { useStore } from "../store/useStore";
import { loadMeals } from "../utility/loadMeals";
import { loadWaste } from "../utility/loadWaste";
import { loadEcoDis, type LoadEcoDisRequest } from "../utility/loadEcoDis";
import { loadInventoryValue, type LoadInventoryValueRequest } from "../utility/loadInventoryValue";
import { loadInventoryTurnoverRate } from "../utility/loadInventoryTurnoverRate";
import { loadMplh } from "../utility/loadMplh";
import { loadEnp } from "../utility/loadEnp";
import { loadPna } from "../utility/loadPna";
import { loadALaCarte } from "../utility/loadALaCarte";
import { loadReimbursables } from "../utility/loadReimbursables";
import { loadMealsADP } from "../utility/loadMealsADP";
import { loadMEQs } from "../utility/loadMEQs";
import { loadRevenue } from "../utility/loadRevenue";

// KPI orchestration types
type DependencyValidationResult = {
  valid: boolean;
  reason?: string;
};

type KpiDependency = {
  name: string;
  value: unknown;
  required?: boolean;
};

type DependentKpiExecutorParams = {
  kpiName: string;
  dependencies: KpiDependency[];
  executor: () => Promise<void>;
};
import {
  fetchDateFilterOptions,
  getMultiSelectPhysicalInventoryDiscrepancy,
  getPhysicalInventoryDiscrepancy,
  getSites,
  getUserBenchmarkPreferences,
  getGlobalFeatures,
} from "../lib/api";
import {
  extractRbacViewPermissions,
  hasProviderRbacAccess,
  type RbacPermissions,
} from "../lib/kpi/rbacVisibility";
import { getAuthorizedSites } from "../lib/service/userManagement";
import { loadInsightsUserProfile } from "./useInsightsUserProfile";
import { buildSitesFromAuthorized, filterSitesByAuthorization, getPeAllSchoolsScope } from "../utility/buildAuthorizedScope";
import { CUSTOM, TODAY, YESTERDAY } from "../components/dashboard/constants";
import {
  APP_NAMES,
  benchmarkFieldMap,
  DATE_FORMATS,
  FEATURE_NAMES,
  KPI_METRIC_INFO,
  KPI_TYPES,
} from "../constants";
import { EXTENDED_BENCHMARK_COLUMNS } from "../constants/tableColumns";
import { storage } from "../lib/storage";
import {
  getInventoryMultiselectPayLoad,
  getMultiselectPayLoad,
} from "../lib/payloads/KPIDetailsPayload";
import { ExtendedKPIColumnKey, KPI, AuthorizedSite, IUser, Filters } from "../types";
import { BaseMplh, BasePna, BaseEnp, BaseAlaCarte, BaseReimbursables } from "../types/dashboard";

interface UseDashboardApiOptions {
  setLoadingKpis?: (kpis: Set<string>) => void;
  clearLoadingKpi?: (kpiName: string, refreshId: number) => void;
}

/**
 * Whether the user may load Insights KPI data, based on their assigned sites.
 * Common to both providers; only the site source differs:
 * - SchoolCafe:  User Management authorized sites
 * - PrimeroEdge: Region/Site-SiteType (user-scoped) siteList
 *
 * - pending: site lookup not resolved yet (dashboard shows the loading state)
 * - granted: user has at least one assigned site; dashboard loads normally
 * - none:    lookup succeeded but returned zero sites
 * - error:   site lookup failed
 */
export type DashboardSiteAccess = "pending" | "granted" | "none" | "error";

const useDashboardApi = (selectedSchools: number[], options?: UseDashboardApiOptions) => {
  const {
    user,
    selectedTimeframe,
    setSelectedTimeframe,
    customDateRange,
    setEcoDis,
    setMealRegionDetails,
    setMealsADP,
    setRevenueDetails,
    setMeqs,
    dateFilterOptions,
    isBenchmarkValuesUpdated,
    setIsBenchmarkValuesUpdated,
    setDateFilterOptions,
    setWasteInfo,
    setSchoolPerformanceLoading,
    setSites,
    setInventoryValueEnabled,
    isInventoryValueEnabled,
    kpis,
    setKpis,
    kpiValues,
    setDashboardLoading,
    filters,
    setInventoryInfo,
    setInventoryRateOverview,
    setPhysicalInventoryDiscrepancyInfo,
    setMplhInfo,
    setPnaInfo,
    setEnpInfo,
    setAlaCarteInfo,
    setReimbursablesInfo,
    globalFeatures,
    setGlobalFeatures,
    setKpiError,
    clearKpiErrors,
    authorizedSites,
    setAuthorizedSites,
    setAuthorizedSitesAuthorization,
    setAuthorizedSitesLoaded,
  } = useStore();
  const [error, setError] = useState<Error | null>(null);
  const [initialized, setInitialized] = useState(false);
  // PrimeroEdge site lookup result (SchoolCafe uses the authorizedSites store).
  const [peSiteLookup, setPeSiteLookup] = useState<
    { status: "pending" } | { status: "loaded"; siteCount: number } | { status: "error" }
  >({ status: "pending" });
  const [refreshTick, setRefreshTick] = useState(0);
  const activeFetches = useRef(0);
  const fetchDataRef = useRef<(() => Promise<void>) | null>(null);
  const requestVersionRef = useRef(0);
  const refreshIdRef = useRef(0);
  const userId = Number(storage.get("userId"));
  const regionId = Number(storage.get("regionId"));
  const isSchoolCafeSource =
    storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

  // Access-based gate for the whole dashboard, for both providers: decided from
  // the user's assigned-site lookup, never from KPI API responses. A failed
  // lookup ("error") is kept distinct from a successful empty one ("none").
  const siteAccess: DashboardSiteAccess = useMemo(() => {
    if (!initialized) return "pending";

    if (isSchoolCafeSource) {
      if (!authorizedSites?.isLoaded) return "pending";
      if (!authorizedSites.hasAuthorization) return "error";
      return (authorizedSites.sites?.length ?? 0) > 0 ? "granted" : "none";
    }

    if (peSiteLookup.status === "pending") return "pending";
    if (peSiteLookup.status === "error") return "error";
    return peSiteLookup.siteCount > 0 ? "granted" : "none";
  }, [isSchoolCafeSource, initialized, authorizedSites, peSiteLookup]);

  useEffect(() => {
    let cancelled = false;
    // Always reset timeframe to TODAY on mount
    const init = async () => {
      setSelectedTimeframe(TODAY);
      const userId = Number(storage.get("userId"));
      const regionId = Number(storage.get("regionId"));
      await getDateFilterOptions(regionId, userId);

      const isSchoolCafe =
        storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

      let loadedAuthorizedSites: AuthorizedSite[] = [];
      let userProfile: IUser | null = null;

      // Fetch the user profile once (SchoolCafe or PrimeroEdge endpoint) and
      // store it as insightsUserProfile; reused below for authorization and RBAC.
      try {
        // Shared loader: Layout already kicks this off for role-gated nav, so
        // reuse that result instead of issuing a second identical request.
        userProfile = await loadInsightsUserProfile(regionId);
      } catch {
        // Profile fetch failed — continue gracefully
      }

      // Load authorization and RBAC using the fetched profile
      if (isSchoolCafe) {
        loadedAuthorizedSites = await loadSchoolCafeAuthorization(regionId, userProfile);
      }

      // KPI data can still use the existing cache
      if (!Array.isArray(kpis) || kpis.length === 0) {
        await getKpisData(userId, regionId, userProfile);
      }

      if (!isSchoolCafe) {
        await getGlobalFeaturesData(regionId, userId);
      }

      // Always load schools after authorization is available
      await getSchoolsData(regionId, userId, loadedAuthorizedSites);

      if (!cancelled) setInitialized(true);
    };
    init();
    return () => {
      cancelled = true;
      setDashboardLoading(true);
    };
  }, []);

  const dateRange = useMemo(() => {
    let start = new Date(),
      end = new Date();
    let description = "";
    if (selectedTimeframe !== CUSTOM) {
      const selectedOption = dateFilterOptions?.dateFilters?.find(
        (option) => option.id === selectedTimeframe,
      );
      if (selectedOption) {
        start = startOfDay(new Date(selectedOption.startDate));
        end = endOfDay(new Date(selectedOption.endDate));
        description = selectedOption.description || "";
      }
    } else {
      if (customDateRange?.start && customDateRange?.end) {
        start = startOfDay(customDateRange.start);
        end = endOfDay(customDateRange.end);
      } else {
        start = startOfDay(new Date());
      }
    }
    return { start, end, description };
  }, [selectedTimeframe, customDateRange, dateFilterOptions]);

  const getEcoAsOfDate = (selectedTimeframe: number) => {
    let ecoAsOfDate = "";
    if ([TODAY, YESTERDAY].includes(selectedTimeframe)) {
      ecoAsOfDate = format(dateRange.start, "MM/dd/yyyy");
    } else {
      ecoAsOfDate = format(dateRange.end, "MM/dd/yyyy");
    }
    return ecoAsOfDate;
  };

  const getKpisData = async (
    userId: number,
    regionId: number,
    userProfile?: IUser | null,
  ) => {
    try {
      const isSchoolCafe =
        storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

      // Fetch RBAC data — both SchoolCafe and PrimeroEdge gate KPI cards on the
      // Insights RolesPermissions returned by InsightsUserProfile.
      const rbacPermissions: RbacPermissions = { state: 'loading', viewPermissions: new Set() };
      try {
        const profile =
          userProfile ?? (await loadInsightsUserProfile(regionId));

        rbacPermissions.viewPermissions = extractRbacViewPermissions(
          profile?.RolesPermissions,
        );
        rbacPermissions.state = 'loaded';
      } catch {
        // RBAC fetch failed — mark as failed (deny all KPIs for fail-safe)
        rbacPermissions.state = 'failed';
      }

      const kpisData = await getUserBenchmarkPreferences(userId, regionId);
      if (Array.isArray(kpisData) && kpisData.length > 0) {
        const kpiWithDes: KPI[] = [];
        kpisData.forEach((kpi) => {
          // Keep existing filter: must be feature-enabled
          if (kpi.isFeatureEnabled !== false) {
            // Apply provider-specific RBAC check (fail-safe on error for SchoolCafe)
            if (!hasProviderRbacAccess(kpi.name, isSchoolCafe, rbacPermissions)) {
              return; // Skip this KPI
            }

            kpiWithDes.push({
              ...kpi,
              benchmarkDescription:
                KPI_METRIC_INFO[kpi.benchmarkId] || "No description available.",
            });
          }
        });

        // Add extended KPIs so they can be found by onClick handler
        const extendedKpiMappings = [
          { id: FEATURE_NAMES.REIMBURSABLES_BENCHMARK_ID, name: KPI_TYPES.REIMBURSABLES, benchmarkId: FEATURE_NAMES.REIMBURSABLES_BENCHMARK_ID },
          { id: FEATURE_NAMES.A_LA_CARTE_BENCHMARK_ID, name: KPI_TYPES.A_LA_CARTE, benchmarkId: FEATURE_NAMES.A_LA_CARTE_BENCHMARK_ID },

        ];

        extendedKpiMappings.forEach(({ name, benchmarkId }) => {
          // Add extended KPI if not already present
          if (!kpiWithDes.some((k) => k.name === name)) {
            // Apply provider-specific RBAC check for extended KPIs (fail-safe on error for SchoolCafe)
            if (!hasProviderRbacAccess(name, isSchoolCafe, rbacPermissions)) {
              return; // Skip this extended KPI
            }

            kpiWithDes.push({
              preferenceId: name,
              name,
              unitText: '',
              benchmarkId,
              goal: 0,
              isActive: true,
              displayOrder: 999,
              userId: parseInt(userId.toString(), 10),
              isFeatureEnabled: true,
              benchmarkDescription: KPI_METRIC_INFO[benchmarkId] || "No description available.",
            });
          }
        });

        setKpis(kpiWithDes);

        // Populate loading KPIs immediately when we have the KPI list.
        // This allows DashboardKpiCards to render skeletons as soon as orderedKPIs
        // is populated, before the main effect runs. This ensures skeletons are
        // visible immediately on initial load instead of a blank dashboard.
        const activeKpis = kpiWithDes.filter((k) => k.isActive).map((k) => k.name);
        if (options?.setLoadingKpis && activeKpis.length > 0) {
          options.setLoadingKpis(new Set(activeKpis));
        }
      } else {
        setKpis([]);
      }
    } catch {
      // Error fetching KPIs
    }
  };

  const getGlobalFeaturesData = async (regionId: number, userId: number) => {
    try {
      const res = await getGlobalFeatures(regionId, userId);
      setGlobalFeatures(res ?? []);
    } catch {
      // Error fetching global features
    }
  };

  const getDateFilterOptions = async (regionId: number, userId: number) => {
    try {
      const dateFilterOptionsRes = await fetchDateFilterOptions(regionId, userId);
      if (dateFilterOptionsRes) {
        setDateFilterOptions({
          startDateValidation: dateFilterOptionsRes.startDateValidation,
          endDateValidation: dateFilterOptionsRes.endDateValidation,
          dateFilters: dateFilterOptionsRes.dateFilters,
          currentAcademicYearStartDate:
            dateFilterOptionsRes.currentAcademicYearStartDate,
          currentAcademicYearEndDate:
            dateFilterOptionsRes.currentAcademicYearEndDate,
          priorAcademicYearStartDate:
            dateFilterOptionsRes.priorAcademicYearStartDate,
          priorAcademicYearEndDate:
            dateFilterOptionsRes.priorAcademicYearEndDate,
          apiVersion: dateFilterOptionsRes.apiVersion,
          featureReleaseVersionList:
            dateFilterOptionsRes.featureReleaseVersionList,
          insightsPreference: dateFilterOptionsRes.insightsPreference,
          insightsSettings: dateFilterOptionsRes.insightsSettings,
        });
      }
    } catch {
      // Error fetching date filter options
    }
  };

  const loadSchoolCafeAuthorization = async (
    regionId: number,
    userProfile?: IUser | null,
  ): Promise<AuthorizedSite[]> => {
    const isSchoolCafe =
      storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

    if (!isSchoolCafe) {
      return [];
    }

    try {
      const profile =
        userProfile ?? (await loadInsightsUserProfile(regionId));

      if (!profile?.GroupGuid) {
        setAuthorizedSitesAuthorization(false);
        setAuthorizedSitesLoaded(true);
        return [];
      }

      const sites = await getAuthorizedSites(profile.GroupGuid);
      setAuthorizedSites(sites);
      setAuthorizedSitesAuthorization(true);
      setAuthorizedSitesLoaded(true);

      return sites;
    } catch {
      setAuthorizedSitesAuthorization(false);
      setAuthorizedSitesLoaded(true);
      return [];
    }
  };

  const getSchoolsData = async (regionId: number, userId: number, authorizedSitesForRequest: AuthorizedSite[]) => {
    try {
      const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

      if (isSchoolCafe) {
        // Use authorized sites passed directly from init to populate schools
        setSites(buildSitesFromAuthorized(authorizedSitesForRequest));
        return;
      }

      const schoolsData = await getSites(regionId, userId);
      if (!schoolsData) {
        // Non-200 response: treat as a failed lookup, not as zero sites.
        setSites(null);
        setPeSiteLookup({ status: "error" });
        return;
      }
      const filteredSites = filterSitesByAuthorization(
        schoolsData,
        authorizedSites
      );
      setSites(filteredSites);
      setPeSiteLookup({
        status: "loaded",
        siteCount: filteredSites.siteList?.length ?? 0,
      });
    } catch {
      // Error fetching schools
      if (storage.get("isSchoolCafe") !== APP_NAMES.SCHOOL_CAFE) {
        setPeSiteLookup({ status: "error" });
      }
    }
  };

  const hasData = (obj?: unknown): obj is Record<string, unknown> => {
    if (!obj) return false;
    if (typeof obj !== "object") return false;
    return Object.keys(obj as Record<string, unknown>).length > 0;
  };

  const buildPayload = () =>
    getMultiselectPayLoad(
      format(dateRange.start, DATE_FORMATS.API),
      format(dateRange.end, DATE_FORMATS.API),
      regionId,
      userId,
      filters,
    );

  const buildInventoryPayload = (scope: Filters = filters) =>
    getInventoryMultiselectPayLoad(
      format(dateRange.start, DATE_FORMATS.API),
      format(dateRange.end, DATE_FORMATS.API),
      regionId,
      userId,
      scope,
      selectedTimeframe,
    );

  const enabledBenchmarkIds = useMemo(
    () =>
      new Set(
        Array.isArray(kpis)
          ? kpis
              .filter((kpi) => kpi.isFeatureEnabled && kpi.isActive)
              .map((kpi) => kpi.benchmarkId)
          : []
      ),
    [kpis],
  );

  const isBenchmarkEnabled = useCallback(
    (benchmarkId: number) => {
      const enabled = enabledBenchmarkIds.has(benchmarkId);
      return enabled;
    },
    [enabledBenchmarkIds],
  );

  // Keep store in sync so DashboardKpiCards and SchoolPerformanceTable can read it
  useEffect(() => {
    setInventoryValueEnabled(
      isBenchmarkEnabled(FEATURE_NAMES.INVENTORY_BENCHMARK_ID),
    );
  }, [isBenchmarkEnabled, setInventoryValueEnabled]);

  // Set of KPI names the user has actively enabled — drives API call gating
  const activeKpiNames = useMemo(
    () => {
      const active = Array.isArray(kpis)
        ? kpis.filter((k) => k.isActive).map((k) => k.name)
        : [];
      const set = new Set(active);
      return set;
    },
    [kpis],
  );

  const benchmarkColumns: ExtendedKPIColumnKey[] = useMemo(() => {
    if (!Array.isArray(kpis)) return [];
    return kpis.flatMap((kpi) => {
      if (!kpi.isFeatureEnabled || !kpi.isBenchmarkConfigRequired) return [];

      const key = benchmarkFieldMap[kpi.benchmarkId];
      return key && key in EXTENDED_BENCHMARK_COLUMNS
        ? [key as ExtendedKPIColumnKey]
        : [];
    });
  }, [kpis]);

  const activeColumns: ExtendedKPIColumnKey[] = useMemo(() => {
    if (!Array.isArray(kpis)) return [];
    return kpis.flatMap((kpi) => {
      if (!kpi.isFeatureEnabled || !kpi.isActive) return [];

      const key = benchmarkFieldMap[kpi.benchmarkId];
      return key ? [key as ExtendedKPIColumnKey] : [];
    });
  }, [kpis]);

  const globalFeatureMap = useMemo(() => {
    const map: Record<string, boolean> = {};
    globalFeatures.forEach((f) => {
      const key = f.featureName.replace(/\s+/g, "");
      map[key] = f.isActive;
    });
    return map;
  }, [globalFeatures]);

  const isHistoryEnabled =
    globalFeatureMap["BenchmarkHistorySearchV2"] ?? false;
  const isGridSortingEnabled =
    globalFeatureMap["SchoolPerformanceGridSortingV2"] ?? false;

  const fetchInventoryTurnoverRate = async (isFilter: boolean, version: number) => {
    if (isBenchmarkEnabled(FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID)) {
      try {
        const res = await loadInventoryTurnoverRate({
          regionId,
          userId,
          startDate: format(dateRange.start, DATE_FORMATS.API),
          endDate: format(dateRange.end, DATE_FORMATS.API),
          selectedTimeframe,
          noFilters: !isFilter,
          filters,
          authorizedSites,
        });
        // Discard stale response if a newer request started
        if (version !== requestVersionRef.current) return;

        if (res && "inventoryTurnoverRateOverview" in res) {
          setInventoryRateOverview(res);
        } else {
          setKpiError(
            KPI_TYPES.INVENTORY_TURNOVER_RATE,
            "Data is currently unavailable.",
          );
        }
      } catch {
        // Discard stale error if a newer request started
        if (version !== requestVersionRef.current) return;

        setKpiError(
          KPI_TYPES.INVENTORY_TURNOVER_RATE,
          "Data is currently unavailable.",
        );
      }
    }
  };
  const fetchPhysicalInventoryDiscrepancy = async (isFilter: boolean, version: number) => {
    if (
      isBenchmarkEnabled(
        FEATURE_NAMES.PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID,
      )
    ) {
      try {
        let res;
        // All Schools: MultiSelect with every loaded site (Region API only until sites load)
        const allSchools = isFilter ? null : getPeAllSchoolsScope();
        if (isFilter || allSchools) {
          res = await getMultiSelectPhysicalInventoryDiscrepancy(
            buildInventoryPayload(allSchools ?? filters),
          );
        } else {
          res = await getPhysicalInventoryDiscrepancy(
            0,
            regionId,
            format(dateRange.start, DATE_FORMATS.API),
            format(dateRange.end, DATE_FORMATS.API),
            userId,
            selectedTimeframe,
          );
        }
        // Discard stale response if a newer request started
        if (version !== requestVersionRef.current) return;

        if (res && "totalNetDiscrepancy" in res) {
          setPhysicalInventoryDiscrepancyInfo(res);
        } else {
          setKpiError(
            KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY,
            "Data is currently unavailable.",
          );
        }
      } catch {
        // Discard stale error if a newer request started
        if (version !== requestVersionRef.current) return;

        setKpiError(
          KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY,
          "Data is currently unavailable.",
        );
      }
    }
  };

  const fetchMplh = async (isFilter: boolean, version: number) => {
    if (isBenchmarkEnabled(FEATURE_NAMES.MPLH_BENCHMARK_ID)) {
      try {
        const res = await loadMplh({
          regionId,
          userId,
          startDate: format(dateRange.start, DATE_FORMATS.API),
          endDate: format(dateRange.end, DATE_FORMATS.API),
          noFilters: !isFilter,
          filters,
          authorizedSites,
        });
        // Discard stale response if a newer request started
        if (version !== requestVersionRef.current) return;

        // Check for valid response with mplhRegion property (0 values are valid)
        if (res != null && "mplhRegion" in res) {
          setMplhInfo(res);
        } else if (res != null && "mplh" in res) {
          // Wrap flat response in mplhRegion to match type structure
          setMplhInfo({ mplhRegion: res as unknown as BaseMplh });
        } else {
          setKpiError(KPI_TYPES.MPLH, "Data is currently unavailable.");
        }
      } catch {
        // Discard stale error if a newer request started
        if (version !== requestVersionRef.current) return;

        setKpiError(KPI_TYPES.MPLH, "Data is currently unavailable.");
      }
    }
  };

  const validateDependencies = (
    dependencies: KpiDependency[],
  ): DependencyValidationResult => {
    const missingRequiredDeps = dependencies.filter(
      (dep) => dep.required && !dep.value,
    );

    if (missingRequiredDeps.length > 0) {
      const depNames = missingRequiredDeps.map((d) => d.name).join(", ");
      return {
        valid: false,
        reason: `Missing required dependencies: ${depNames}`,
      };
    }

    return { valid: true };
  };

  const executeDependentKpi = async (
    params: DependentKpiExecutorParams,
  ): Promise<void> => {
    const validation = validateDependencies(params.dependencies);

    if (!validation.valid) {
      setKpiError(
        params.kpiName,
        validation.reason || "Dependencies unavailable.",
      );
      return;
    }

    await params.executor();
  };

  const fetchPna = async (isFilter: boolean, version: number) => {
    if (!isBenchmarkEnabled(FEATURE_NAMES.PNA_BENCHMARK_ID)) {
      return;
    }

    try {
      const res = await loadPna({
        regionId,
        userId,
        startDate: format(dateRange.start, DATE_FORMATS.API),
        endDate: format(dateRange.end, DATE_FORMATS.API),
        noFilters: !isFilter,
        filters,
        authorizedSites,
      });
      // Discard stale response if a newer request started
      if (version !== requestVersionRef.current) return;

      // Check for valid response with pnaRegion property (0 values are valid)
      if (res != null && "pnaRegion" in res) {
        setPnaInfo(res);
      } else if (res != null && "pnaPercentage" in res) {
        setPnaInfo({ pnaRegion: res as unknown as BasePna });
      } else {
        setKpiError(KPI_TYPES.PNA, "Data is currently unavailable.");
      }
    } catch {
      // Discard stale error if a newer request started
      if (version !== requestVersionRef.current) return;

      setKpiError(KPI_TYPES.PNA, "Data is currently unavailable.");
    }
  };

  const fetchEnp = async (isFilter: boolean, version: number) => {
    if (!isBenchmarkEnabled(FEATURE_NAMES.ENP_BENCHMARK_ID)) {
      return;
    }

    try {
      const res = await loadEnp({
        regionId,
        userId,
        startDate: format(dateRange.start, DATE_FORMATS.API),
        endDate: format(dateRange.end, DATE_FORMATS.API),
        noFilters: !isFilter,
        filters,
        authorizedSites,
      });
      // Discard stale response if a newer request started
      if (version !== requestVersionRef.current) return;

      // Check for valid response with enpRegion property (0 values are valid)
      if (res != null && "enpRegion" in res) {
        setEnpInfo(res);
      } else if (res != null && "enpPercentage" in res) {
        setEnpInfo({ enpRegion: res as unknown as BaseEnp });
      } else {
        setKpiError(KPI_TYPES.ENP, "Data is currently unavailable.");
      }
    } catch {
      // Discard stale error if a newer request started
      if (version !== requestVersionRef.current) return;

      setKpiError(KPI_TYPES.ENP, "Data is currently unavailable.");
    }
  };

  const fetchAlaCarte = async (isFilter: boolean, version: number) => {
    if (!isBenchmarkEnabled(FEATURE_NAMES.A_LA_CARTE_BENCHMARK_ID)) {
      return;
    }
    try {
      const res = await loadALaCarte({
        regionId,
        userId,
        startDate: format(dateRange.start, DATE_FORMATS.API),
        endDate: format(dateRange.end, DATE_FORMATS.API),
        noFilters: !isFilter,
        filters,
        authorizedSites,
      });
      // Discard stale response if a newer request started
      if (version !== requestVersionRef.current) return;

      // Check for valid response with alacarteRegion property (0 values are valid)
      if (res != null && "alacarteRegion" in res) {
        setAlaCarteInfo(res);
      } else if (res != null && "totalAlaCarte" in res) {
        setAlaCarteInfo({ alacarteRegion: res as unknown as BaseAlaCarte });
      } else {
        setKpiError(KPI_TYPES.A_LA_CARTE, "Data is currently unavailable.");
      }
    } catch {
      // Discard stale error if a newer request started
      if (version !== requestVersionRef.current) return;

      setKpiError(KPI_TYPES.A_LA_CARTE, "Data is currently unavailable.");
    }
  };

  const fetchReimbursables = async (isFilter: boolean, version: number) => {
    if (!isBenchmarkEnabled(FEATURE_NAMES.REIMBURSABLES_BENCHMARK_ID)) {
      return;
    }
    try {
      const res = await loadReimbursables({
        regionId,
        userId,
        startDate: format(dateRange.start, DATE_FORMATS.API),
        endDate: format(dateRange.end, DATE_FORMATS.API),
        noFilters: !isFilter,
        filters,
        authorizedSites,
      });
      // Discard stale response if a newer request started
      if (version !== requestVersionRef.current) return;

      // Check for valid response with reimbursablesRegion property (0 values are valid)
      if (res != null && "reimbursablesRegion" in res) {
        setReimbursablesInfo(res);
      } else if (res != null && "totalStudentReimbursable" in res) {
        setReimbursablesInfo({ reimbursablesRegion: res as unknown as BaseReimbursables });
      } else {
        setKpiError(KPI_TYPES.REIMBURSABLES, "Data is currently unavailable.");
      }
    } catch {
      // Discard stale error if a newer request started
      if (version !== requestVersionRef.current) return;

      setKpiError(KPI_TYPES.REIMBURSABLES, "Data is currently unavailable.");
    }
  };

  useEffect(() => {
    if (!user?.district_id && !dateFilterOptions?.dateFilters?.length) return;
    if (!initialized) return;

    // No assigned sites (or authorization unavailable): do not call any KPI
    // API. The page renders the access empty state instead of zero-value cards.
    if (siteAccess !== "granted") {
      options?.setLoadingKpis?.(new Set());
      setDashboardLoading(false);
      return;
    }

    let mounted = true;
    const fetchData = async () => {
      let didStartFetch = false;
      const requestVersion = ++requestVersionRef.current;

      try {
        setError(null);
        const ecoAsOfDate = getEcoAsOfDate(selectedTimeframe);
        // Only mark that we're starting network work when we actually will do requests
        if (dateFilterOptions?.dateFilters.length) {
          didStartFetch = true;
          ++refreshIdRef.current;
          activeFetches.current += 1;
          setDashboardLoading(true);
          clearKpiErrors();

          // Set loading KPIs BEFORE API requests start to ensure skeletons render immediately
          // This must happen synchronously before Promise.allSettled, not in a secondary effect
          if (options?.setLoadingKpis && activeKpiNames.size > 0) {
            options.setLoadingKpis(new Set(Array.from(activeKpiNames)));
          }


          const noFilters =
            !filters ||
            (filters.siteIdList.length === 0 &&
              filters.siteTypeIdList.length === 0);

          // --- Batch 1: Eco Dis + Meals ---
          const ecoDisActive = activeKpiNames.has(KPI_TYPES.ECODIS);
          const mealsActive = activeKpiNames.has(KPI_TYPES.MEALS);

          const [ecoDisResult, mealDetailsResult] = await Promise.allSettled([
            ecoDisActive
              ? loadEcoDis({
                  regionId,
                  userId,
                  asOfDate: format(ecoAsOfDate, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                })
              : Promise.resolve(null),
            mealsActive
              ? loadMeals({
                  regionId,
                  userId,
                  startDate: format(dateRange.start, DATE_FORMATS.API),
                  endDate: format(dateRange.end, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                })
              : Promise.resolve(null),
          ]);

          if (!mounted) return;

          if (
            ecoDisResult.status === "fulfilled" &&
            hasData(ecoDisResult.value)
          ) {
            setEcoDis(ecoDisResult.value);
          } else if (ecoDisActive) {
            setKpiError(KPI_TYPES.ECODIS, "Data is currently unavailable.");
          }

          if (
            mealDetailsResult.status === "fulfilled" &&
            hasData(mealDetailsResult.value)
          ) {
            setMealRegionDetails(mealDetailsResult.value);
          } else if (mealsActive) {
            setKpiError(KPI_TYPES.MEALS, "Data is currently unavailable.");
          }

          // Explicitly clear loading for each KPI that completed in this batch
          if (requestVersion === requestVersionRef.current) {
            if (ecoDisActive) {
              options?.clearLoadingKpi?.(KPI_TYPES.ECODIS, requestVersion);
            }
            if (mealsActive) {
              options?.clearLoadingKpi?.(KPI_TYPES.MEALS, requestVersion);
            }
          }

          // Evaluate EcoDis completion for dependent KPIs (PNA, ENP)
          const ecoDisSuccess =
            ecoDisResult.status === "fulfilled" && hasData(ecoDisResult.value);
          const ecoDisData = ecoDisSuccess ? ecoDisResult.value : null;

          // --- Batch 2: Meals ADP + Revenue ---
          const mealTypesActive = [
            KPI_TYPES.LUNCH,
            KPI_TYPES.BREAKFAST,
            KPI_TYPES.SNACK,
            KPI_TYPES.SUPPER,
          ].some((n) => activeKpiNames.has(n));
          const revenueActive =
            activeKpiNames.has(KPI_TYPES.REVENUE) ||
            activeKpiNames.has(KPI_TYPES.REVENUE_PER_MEQ); // NXT-80220 derives from Revenue + MEQs

          const [mealsADPResult, revenueResult] = await Promise.allSettled([
            mealTypesActive
              ? loadMealsADP({
                  regionId,
                  userId,
                  startDate: format(dateRange.start, DATE_FORMATS.API),
                  endDate: format(dateRange.end, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                })
              : Promise.resolve(null),
            revenueActive
              ? loadRevenue({
                  regionId,
                  userId,
                  startDate: format(dateRange.start, DATE_FORMATS.API),
                  endDate: format(dateRange.end, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                })
              : Promise.resolve(null),
          ]);

          if (requestVersion !== requestVersionRef.current) return;

          if (
            mealsADPResult.status === "fulfilled" &&
            hasData(mealsADPResult.value)
          ) {
            setMealsADP(mealsADPResult.value);
          } else if (mealTypesActive) {
            ["Lunch", "Breakfast", "Snack", "Supper"].forEach((name) =>
              setKpiError(name, "Data is currently unavailable."),
            );
          }

          if (
            revenueResult.status === "fulfilled" &&
            hasData(revenueResult.value)
          ) {
            setRevenueDetails(revenueResult.value);
          } else if (revenueActive) {
            setKpiError(KPI_TYPES.REVENUE, "Data is currently unavailable.");
          }

          // Explicitly clear loading for each KPI that completed in this batch
          if (requestVersion === requestVersionRef.current) {
            if (mealTypesActive) {
              const mealKpis = ["Lunch", "Breakfast", "Snack", "Supper"];
              mealKpis.forEach(name => {
                options?.clearLoadingKpi?.(name, requestVersion);
              });
            }
            if (revenueActive) {
              options?.clearLoadingKpi?.(KPI_TYPES.REVENUE, requestVersion);
            }
          }

          // --- Batch 3: MEQs + Waste ---
          const meqsActive =
            activeKpiNames.has(KPI_TYPES.MEQS) ||
            activeKpiNames.has(KPI_TYPES.REVENUE_PER_MEQ); // NXT-80220
          const wasteActive = activeKpiNames.has(KPI_TYPES.WASTE);

          const [meqResult, wasteResult] = await Promise.allSettled([
            meqsActive
              ? loadMEQs({
                  regionId,
                  userId,
                  startDate: format(dateRange.start, DATE_FORMATS.API),
                  endDate: format(dateRange.end, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                })
              : Promise.resolve(null),
            wasteActive
              ? loadWaste({
                  regionId,
                  userId,
                  startDate: format(dateRange.start, DATE_FORMATS.API),
                  endDate: format(dateRange.end, DATE_FORMATS.API),
                  noFilters,
                  filters,
                  authorizedSites,
                  isWasteBenchmarkPercentage: useStore.getState().wasteDisplayUnit === "percent",
                })
              : Promise.resolve(null),
          ]);

          if (requestVersion !== requestVersionRef.current) return;

          const meqRes =
            meqResult.status === "fulfilled" ? meqResult.value : null;
          const wasteRes =
            wasteResult.status === "fulfilled" ? wasteResult.value : null;

          if (meqRes) setMeqs(meqRes);
          else if (meqsActive)
            setKpiError(KPI_TYPES.MEQS, "Data is currently unavailable.");

          if (wasteRes) setWasteInfo(wasteRes);
          else if (wasteActive)
            setKpiError(KPI_TYPES.WASTE, "Data is currently unavailable.");

          // Explicitly clear loading for each KPI that completed in this batch
          if (requestVersion === requestVersionRef.current) {
            if (meqsActive) {
              options?.clearLoadingKpi?.(KPI_TYPES.MEQS, requestVersion);
              // NXT-80220: Revenue per MEQ needs Revenue (batch 2) and MEQs, so it completes here
              options?.clearLoadingKpi?.(KPI_TYPES.REVENUE_PER_MEQ, requestVersion);
            }
            if (wasteActive) {
              options?.clearLoadingKpi?.(KPI_TYPES.WASTE, requestVersion);
            }
          }

          if (meqRes && wasteRes) setSchoolPerformanceLoading(true);

          // Helper to wrap KPI fetches and clear loading state when they complete
          const withLoadingClear = async (
            kpiName: string,
            fetchFn: () => Promise<void>
          ) => {
            try {
              await fetchFn();
            } finally {
              if (requestVersion === requestVersionRef.current) {
                options?.clearLoadingKpi?.(kpiName, requestVersion);
              }
            }
          };

          if (isInventoryValueEnabled) {
            await withLoadingClear(KPI_TYPES.INVENTORY, async () => {
              const inventoryValueRes = await loadInventoryValue({
                regionId,
                userId,
                startDate: format(dateRange.start, DATE_FORMATS.API),
                endDate: format(dateRange.end, DATE_FORMATS.API),
                selectedTimeframe,
                noFilters,
                filters,
                authorizedSites,
              });
              // Discard stale response if a newer request started
              if (requestVersion !== requestVersionRef.current) return;

              if (inventoryValueRes) setInventoryInfo(inventoryValueRes);
              else
                setKpiError(
                  KPI_TYPES.INVENTORY,
                  "Data is currently unavailable.",
                );
            });
          }

          // Soft dependency: EcoDis only added if active
          const pnaDependencies: KpiDependency[] = ecoDisActive
            ? [
                {
                  name: KPI_TYPES.ECODIS,
                  value: ecoDisData,
                  required: false,
                },
              ]
            : [];

          await Promise.all([
            withLoadingClear(KPI_TYPES.INVENTORY_TURNOVER_RATE, () =>
              fetchInventoryTurnoverRate(!noFilters, requestVersion)
            ),
            withLoadingClear(KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY, () =>
              fetchPhysicalInventoryDiscrepancy(!noFilters, requestVersion)
            ),
            withLoadingClear(KPI_TYPES.MPLH, () =>
              fetchMplh(!noFilters, requestVersion)
            ),

            // Optional-enrichment KPI: PNA
            withLoadingClear(KPI_TYPES.PNA, async () => {
              await executeDependentKpi({
                kpiName: KPI_TYPES.PNA,
                dependencies: pnaDependencies,
                executor: async () => {
                  await fetchPna(!noFilters, requestVersion);
                },
              });
            }),
            withLoadingClear(KPI_TYPES.ENP, async () => {
              await executeDependentKpi({
                kpiName: KPI_TYPES.ENP,
                dependencies: pnaDependencies,
                executor: async () => {
                  await fetchEnp(!noFilters, requestVersion);
                },
              });
            }),
            withLoadingClear(KPI_TYPES.A_LA_CARTE, async () => {
              await executeDependentKpi({
                kpiName: KPI_TYPES.A_LA_CARTE,
                dependencies: [],
                executor: async () => {
                  await fetchAlaCarte(!noFilters, requestVersion);
                },
              });
            }),
            withLoadingClear(KPI_TYPES.REIMBURSABLES, async () => {
              await executeDependentKpi({
                kpiName: KPI_TYPES.REIMBURSABLES,
                dependencies: [],
                executor: async () => {
                  await fetchReimbursables(!noFilters, requestVersion);
                },
              });
            }),
          ]);
        }
      } catch (error) {
        if (!mounted) return;
        setError(
          error instanceof Error
            ? error
            : new Error("Failed to fetch dashboard data"),
        );
      } finally {
        if (didStartFetch) {
          try {
            if (isBenchmarkValuesUpdated) {
              setIsBenchmarkValuesUpdated(false);
            }
          } catch {
            // ignore
          }
          if (mounted) {
            activeFetches.current -= 1;
            if (activeFetches.current === 0) {
              setDashboardLoading(false);
            }
          }
        }
      }
    };

    fetchDataRef.current = fetchData;
    fetchData();

    return () => {
      mounted = false;
      activeFetches.current = 0;
    };
  }, [
    initialized,
    siteAccess,
    user?.district_id,
    dateRange.start.getTime(),
    dateRange.end.getTime(),
    (selectedSchools || []).join(","),
    dateFilterOptions?.dateFilters?.length,
    filters?.siteIdList,
    filters?.siteTypeIdList,
    selectedTimeframe,
    refreshTick,
    // Note: activeKpiNames is intentionally NOT in the dependency array.
    // When KPI configuration changes:
    // 1. Store updates (synchronous via Zustand)
    // 2. Component re-renders with new store state
    // 3. activeKpiNames recalculates (new Set instance)
    // 4. Modal closes → setIsBenchmarkValuesUpdated(true)
    // 5. isBenchmarkValuesUpdated effect runs → refreshTick increments
    // 6. This effect re-runs due to refreshTick change
    // 7. New fetchData closure is created with current activeKpiNames (fresh, not stale)
    // Adding activeKpiNames here would cause duplicate fetches (once for activeKpiNames,
    // once for refreshTick), so we rely on refreshTick as the explicit trigger and trust
    // that the closure captures the current activeKpiNames from the most recent render.
  ]);

  useEffect(() => {
    if (!initialized) return;
    if (!isBenchmarkValuesUpdated) return;

    setIsBenchmarkValuesUpdated(false);
    setRefreshTick((t) => t + 1);
  }, [isBenchmarkValuesUpdated, initialized]);

  // Re-run the provider's site lookup after a failure. When sites come back,
  // siteAccess becomes "granted" and the KPI fetch effect runs normally.
  const retrySiteAuthorization = async () => {
    if (isSchoolCafeSource) {
      setAuthorizedSitesLoaded(false);
      const sites = await loadSchoolCafeAuthorization(regionId);
      await getSchoolsData(regionId, userId, sites);
      return;
    }
    setPeSiteLookup({ status: "pending" });
    await getSchoolsData(regionId, userId, []);
  };

  return {
    kpis,
    kpiValues,
    error,
    dateRange,
    dateFilterOptions,
    getEcoAsOfDate,
    benchmarkColumns,
    isHistoryEnabled,
    isGridSortingEnabled,
    activeColumns,
    refreshTick,
    initialized,
    siteAccess,
    retrySiteAuthorization,
  };
};

export default useDashboardApi;

export { useDashboardApi };
