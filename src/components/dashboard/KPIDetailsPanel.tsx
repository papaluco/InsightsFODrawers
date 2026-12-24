import React, { useState, useEffect, useRef } from "react";
import DOMPurify from "dompurify";
import { useStore } from "../../store/useStore";
import { Target, Info, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import {
  EcoDisadvantage,
  EcoDisSchoolEligibility,
  InventoryRateOverviewResponse,
  InventoryValuePayload,
  KPI,
  MealADPDetailData,
  MealEquivalentResponse,
  PhysicalInventoryDiscrepancyResponse,
  RevenuePayload,
  WasteMetrics,
} from "../../types";
import { SlideOutPanel } from "../common/SlideOutPanel";
import { LunchParticipationDetails } from "./kpi-details/LunchParticipationDetails";
import { FoodWasteDetails } from "./kpi-details/FoodWasteDetails";
import EcoDisDetails from "./kpi-details/EcoDisDetails";
import { MEQDetails } from "./kpi-details/MEQDetails";
import { RevenueDetails } from "./kpi-details/RevenueDetails";
import { MealTypeDetails } from "./kpi-details/MealTypeDetails";
import { AlaCarteDetails } from "./kpi-details/AlaCarteDetails";
import { ReimbursablesDetails } from "./kpi-details/ReimbursablesDetails";
import {
  getEcoDis,
  getEcoDisDetailsMultiSelectSchoolEligibility,
  getEcoDisSchoolEligibility,
  getInventoryInfo,
  getInventoryRateInfo,
  getMealDetails,
  getMealsADPDetails,
  getMealsADPMultiSelectDetails,
  getMeqInfo,
  getPhysicalInventoryDiscrepancy,
  getRevenueInfo,
  getWasteInfo,
} from "../../lib/api";
import { MealsEligibility } from "../distribution/order-details/types";
import { APP_NAMES, DATE_FORMATS, KPI_TYPES, MEAL_TYPES, MEQS_ABOUT_PARAGRAPHS } from "../../constants";
import { storage } from "../../lib/storage";
import { formatDateRange, getEcoAsOfDate } from "../../utility/utility";
import { getKpiPanelDisplayName } from "../../utility/kpiLabelMapper";
import {
  getEcoDisPayLoad,
  getMealsADPDetailsPayLoad,
} from "../../lib/payloads/KPIDetailsPayload";

import InventoryTurnoverRateDetails from "./kpi-details/InventoryTurnOverRate";
import PhysicalInventoryDiscrepancyDetails from "./kpi-details/PhysicalInventoryDiscrepancy";
import { InventoryValueDetails } from "./kpi-details/InventoryValue";
import PnaDetails from "./kpi-details/PnaDetails";
import MplhDetails from "./kpi-details/MplhDetails";
import EnpDetails from "./kpi-details/EnpDetails";
import MealParticipationOverview from "./kpi-details/shared/MealParticipationOverview";
import { resolveMealParticipationStatusId } from "../../utility/benchmarkStatusColor";
import MeqsOverview from "./kpi-details/shared/MeqsOverview";
import { RevenuePerMeqDetails } from "./kpi-details/RevenuePerMeqDetails"; // NXT-80220
import { buildRevenuePerMeqPayload } from "../../utility/revenuePerMeq"; // NXT-80220
import { sortMealTypeRows, type MealTypeSort } from "./kpi-details/EnpDetails/mealTypeSort";
import { getAlaCarteDetails } from "../../lib/service/dashboard/alacarte";
import { getReimbursablesDetails } from "../../lib/service/dashboard/reimbursables";
import {
  MplhDetailsResponse,
  EnpDetailsResponse,
  PnaDetailsResponse,
  AlaCarteRegionResponse,
  ReimbursablesRegionResponse,
} from "../../types/dashboard";
import { ExportDropdown, registerKpiExportAdapters } from "../export";
import type { KpiExportContextInput } from "../export";
import type { ExportStatus } from "../export/contracts/ExportContracts";
import type { MealsExportData } from "../export/adapters/kpi/MealsExportAdapter";
import { resolveFormatStrategy } from "./kpi-cards/formatStrategies";
import { getMplhMealEquivalentFields } from "./kpi-details/MplhDetails/mealEquivalentFactors.metadata";
import { KpiDetailsSkeleton, getKpiSkeletonVariant } from "./kpi-details/skeleton";
import { AskSchoolieButton } from "./AskSchoolieButton";
import { buildAuthorizedMultiSelectScope, getPeAllSchoolsScope } from "../../utility/buildAuthorizedScope";
import {
  findEcoDisSchoolRow,
  mapEcoDisSchoolRowToSummary,
  mapEcoDisSummaryToSchoolRow,
  toEcoDisSummary,
} from "../../utility/mappers/ecoDis.mapper";

registerKpiExportAdapters();

const NUMBER_FORMATTER = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatMplhFactor = (key: string, value?: number | null) => {
  if (value == null) return "—";
  const formatted = NUMBER_FORMATTER.format(value);
  return key === "alacarteMealEquivalents" ? `$${formatted}` : formatted;
};

interface KPIDetailsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  kpi: KPI;
  value: number;
  dateRange: {
    start: Date;
    end: Date;
  };
  selectedSchool: number;
  schoolBenchmark?: number;
  expectedBenchmark: number;
  /** The dashboard card's own verdict, so a drawer opened at card scope colours like the card. */
  cardBenchmarkStatusId?: number | null;
  metrics?: unknown;
  schoolPerformanceSiteId: number;
  schoolPerformanceSiteName: string;
  onAskSchoolie?: () => void;
}

/**
 * Coerce an API figure to a usable number.
 *
 * These payloads are inconsistent: some percentages arrive as bare numbers, others as
 * strings ("42%", "10"), and newer fields are absent on older responses. Without this
 * the format strategies fall through to `value.toString()`, which renders "undefined"
 * or "NaN" in the summary cards instead of a number.
 */
const toFiniteNumber = (value: number | string | undefined | null): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (value == null) return 0;
  const parsed = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const getErrorMessage = (response: unknown): string | null => {
  if (
    response &&
    typeof response === "object" &&
    "ReferenceId" in response &&
    "ExceptionData" in response
  ) {
    const exceptionData = (response as Record<string, unknown>).ExceptionData as Record<string, unknown>;
    return (exceptionData?.EndUserMessage as string) || null;
  }
  return null;
};

export const KPIDetailsPanel: React.FC<KPIDetailsPanelProps> = ({
  isOpen,
  onClose,
  kpi,
  value,
  expectedBenchmark,
  cardBenchmarkStatusId,
  onAskSchoolie,
  dateRange,
  schoolPerformanceSiteId,
  selectedSchool,
  schoolPerformanceSiteName,
}) => {
  const { darkMode, user, ecoDis, selectedTimeframe, filters, sites, authorizedSites } = useStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [isAboutExpanded, setIsAboutExpanded] = useState(true);

  const displayName = getKpiPanelDisplayName(kpi.name);
  const isPna = kpi.name === KPI_TYPES.PNA;
  const isEnp = kpi.name === KPI_TYPES.ENP;
  const isMplh = kpi.name === KPI_TYPES.MPLH;
  const isMealTypeKpi = (
    [
      MEAL_TYPES.BREAKFAST,
      MEAL_TYPES.LUNCH,
      MEAL_TYPES.SNACK,
      MEAL_TYPES.SUPPER,
    ] as string[]
  ).includes(kpi.name);

  // Internal site tracking to support "back to district" navigation within the panel
  const [currentSiteId, setCurrentSiteId] = useState(schoolPerformanceSiteId);
  const [currentSiteName, setCurrentSiteName] = useState(schoolPerformanceSiteName);

  // Sync when the panel is opened with a different site
  useEffect(() => {
    setCurrentSiteId(schoolPerformanceSiteId);
    setCurrentSiteName(schoolPerformanceSiteName);
  }, [schoolPerformanceSiteId, schoolPerformanceSiteName, isOpen]);

  // When exactly one site is filtered, treat it as a direct site view (no region level)
  const effectiveSiteId = React.useMemo(() => {
    if (currentSiteId !== 0) return currentSiteId;
    if (filters?.siteIdList?.length === 1) return filters.siteIdList[0];
    return 0;
  }, [currentSiteId, filters]);

  useEffect(() => {
    setMplhDetails(undefined);
  }, [effectiveSiteId]);

  const [mealRegionDetails, setMealRegionDetails] =
    useState<MealsEligibility | null>(null);
  // The Meals program cards filter the grid client-side — mirror the selection so the
  // export carries only the program on screen.
  const [mealsSelectedProgram, setMealsSelectedProgram] = useState<string | null>(null);
  const [revenueDetails, setRevenueDetails] = useState<RevenuePayload>();
  const [inventoryDetails, setInventoryDetails] =
    useState<InventoryValuePayload>();
  const [inventoryRateOverviewDetails, setInventoryRateOverviewDetails] =
    useState<InventoryRateOverviewResponse>();
  const [
    physicalInventoryDiscrepancyDetails,
    setPhysicalInventoryDiscrepancyDetails,
  ] = useState<PhysicalInventoryDiscrepancyResponse>();
  const [meqsDetails, setMeqsDetails] = useState<MealEquivalentResponse>();
  // NXT-80220: derived from the two responses above; the benchmark is the card's expected value
  const revenuePerMeqDetails = React.useMemo(
    () =>
      kpi.name === KPI_TYPES.REVENUE_PER_MEQ
        ? buildRevenuePerMeqPayload(revenueDetails, meqsDetails, Number(expectedBenchmark) || 0)
        : undefined,
    [kpi.name, revenueDetails, meqsDetails, expectedBenchmark],
  );
  const [mealsADPDetails, setMealsADPDetails] = useState<MealADPDetailData>();
  const [wasteDetails, setWasteDetails] = useState<WasteMetrics>();
  const [ecoDisSchoolEligibility, setEcoDisSchoolEligibility] = useState<
    EcoDisSchoolEligibility[]
  >([]);
  const [mplhDetails, setMplhDetails] = useState<MplhDetailsResponse>();
  const [enpDetails, setEnpDetails] = useState<EnpDetailsResponse>();
  // The ENP meal-type table sorts client-side, so mirror its sort state here to
  // export the rows in the order the user is actually looking at.
  const [enpMealTypeSort, setEnpMealTypeSort] = useState<MealTypeSort>({ column: null, order: "asc" });
  const [pnaExportData, setPnaExportData] = useState<PnaDetailsResponse | undefined>();
  const [alaCarteDetails, setAlaCarteDetails] = useState<AlaCarteRegionResponse | undefined>();
  const [reimbursablesDetails, setReimbursablesDetails] = useState<ReimbursablesRegionResponse | undefined>();

  const revenueDetailsStore = useStore((state) => state.revenueDetails);
  const [schoolGridEcoDisDetails, setSchoolGridEcoDisDetails] =
    useState<EcoDisadvantage>();
  // Latest selected-school Eco Dis request — older responses are discarded on arrival.
  const ecoDisSiteRequestRef = useRef(0);
  // Eco Dis school rows search / sort / filter client-side — mirror what's on screen for exports.
  const [ecoDisVisibleSchools, setEcoDisVisibleSchools] =
    useState<EcoDisSchoolEligibility[]>();
  const meqsResponseStore = useStore((state) => state.meqs);
  const inventoryResponseStore = useStore((state) => state.inventoryInfo);
  const wasteInfoResponseStore = useStore((state) => state.wasteInfo);
  const inventoryRateOverviewStore = useStore(
    (state) => state.inventoryTurnOverInfo,
  );
  const physicalInventoryDiscrepancyStore = useStore(
    (state) => state.physicalInventoryDiscrepancyInfo,
  );
  const mealRegionDetailsStore = useStore((state) => state.mealRegionDetails);
  const alaCarteDetailsStore = useStore((state) => state.alacartInfo);
  const reimbursablesDetailsStore = useStore((state) => state.reimbursablesInfo);

  const siteIdList = React.useMemo(() => filters?.siteIdList ?? [], [filters?.siteIdList]);
  const siteTypeIdList = React.useMemo(() => filters?.siteTypeIdList ?? [], [filters?.siteTypeIdList]);

  // For Details APIs: apply authorization-first logic (no Region fallback on Details)
  // SchoolCafe always uses authorized scope; PE uses requested scope
  const detailsApiScope = React.useMemo(() => {
    const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;
    if (!hasAuthorizationSource) {
      // PE: use requested scope as-is
      return { siteIdList, siteTypeIdList };
    }
    // SchoolCafe: intersect requested scope with authorized scope
    const authorizedScope = buildAuthorizedMultiSelectScope(
      authorizedSites,
      { siteIdList, siteTypeIdList }
    );
    return authorizedScope;
  }, [authorizedSites, siteIdList, siteTypeIdList]);

  useEffect(() => {
    const fetchMetrics = async () => {
      if (!user?.district_id || !kpi || !isOpen) return;

      // PNA, ENP, and MPLH manage their own loading state internally — skip to avoid re-renders and race conditions
      if (kpi.name === KPI_TYPES.PNA || kpi.name === KPI_TYPES.ENP || kpi.name === KPI_TYPES.MPLH) return;

      try {
        setLoading(true);
        setError(null);
        const userId = Number(storage.get("userId"));
        const regionId = Number(storage.get("regionId"));
        const noFilters =
          !filters ||
          (filters.siteIdList.length === 0 &&
            filters.siteTypeIdList.length === 0);

        if (kpi.name === KPI_TYPES.ECODIS) {
          const ecoDisAsOfDate = getEcoAsOfDate(selectedTimeframe, dateRange);
          const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;

          if (currentSiteId !== 0) {
            // Drop the previous school's data so it can never render under the new one.
            const requestId = ++ecoDisSiteRequestRef.current;
            setSchoolGridEcoDisDetails(undefined);
            setEcoDisSchoolEligibility([]);

            if (hasAuthorizationSource) {
              // SC: one MultiSelect call feeds both the summary and the school row.
              const schoolRows =
                (await getEcoDisDetailsMultiSelectSchoolEligibility(
                  getEcoDisPayLoad(
                    format(ecoDisAsOfDate, DATE_FORMATS.API),
                    regionId,
                    userId,
                    { siteIdList: [currentSiteId], siteTypeIdList: [] },
                  ),
                )) ?? [];
              if (requestId !== ecoDisSiteRequestRef.current) return;
              setEcoDisSchoolEligibility(schoolRows);
              setSchoolGridEcoDisDetails(
                mapEcoDisSchoolRowToSummary(
                  findEcoDisSchoolRow(schoolRows, currentSiteId),
                ),
              );
            } else {
              // PE: one site-level call feeds both the summary and the school row.
              const schoolGridEcoDis = await getEcoDis(
                currentSiteId,
                regionId,
                ecoDisAsOfDate,
                userId,
              );
              if (requestId !== ecoDisSiteRequestRef.current) return;
              // A failed request is an error, not "No data available".
              if (
                schoolGridEcoDis &&
                typeof schoolGridEcoDis === "object" &&
                "ReferenceId" in schoolGridEcoDis
              ) {
                setError(
                  new Error(
                    getErrorMessage(schoolGridEcoDis) ?? "Failed to load Eco Dis details",
                  ),
                );
                return;
              }
              // PayLoad: [] means no summary — not a summary of zeros.
              const siteSummary = toEcoDisSummary(schoolGridEcoDis);
              const schoolRow = mapEcoDisSummaryToSchoolRow(
                siteSummary,
                currentSiteId,
                currentSiteName,
              );
              setSchoolGridEcoDisDetails(siteSummary);
              setEcoDisSchoolEligibility(schoolRow ? [schoolRow] : []);
            }
          } else {
            // SC with authorization: always use MultiSelect (never Region API)
            if (hasAuthorizationSource) {
              const ecoDisSchoolEligibilityResponse = await getEcoDisDetailsMultiSelectSchoolEligibility(
                getEcoDisPayLoad(
                  format(ecoDisAsOfDate, DATE_FORMATS.API),
                  regionId,
                  userId,
                  detailsApiScope,
                ),
              );

              if (ecoDisSchoolEligibilityResponse) {
                setEcoDisSchoolEligibility(ecoDisSchoolEligibilityResponse);
              }
            } else {
              // PE: MultiSelect; All Schools expands to every region site (Region API only until sites load)
              const allSchools = noFilters ? getPeAllSchoolsScope(sites) : null;
              const ecoDisSchoolEligibilityResponse = noFilters && !allSchools
                ? await getEcoDisSchoolEligibility(
                    selectedSchool,
                    regionId,
                    ecoDisAsOfDate,
                    userId,
                  )
                : await getEcoDisDetailsMultiSelectSchoolEligibility(
                    getEcoDisPayLoad(
                      format(ecoDisAsOfDate, DATE_FORMATS.API),
                      regionId,
                      userId,
                      allSchools ?? filters,
                    ),
                  );

              if (ecoDisSchoolEligibilityResponse) {
                setEcoDisSchoolEligibility(ecoDisSchoolEligibilityResponse);
              }
            }
          }
        }
        if (kpi.name === KPI_TYPES.MEALS) {
          if (currentSiteId === 0) {
            if (
              mealRegionDetailsStore &&
              !("exceptionMessage" in mealRegionDetailsStore)
            ) {
              setMealRegionDetails(mealRegionDetailsStore as MealsEligibility);
            } else {
              setMealRegionDetails(null);
            }
            return;
          }

          try {
            const mealDetailsResp = await getMealDetails(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
            );
            setMealRegionDetails(mealDetailsResp);
          } catch (error) {
            console.error("Error fetching meal details:", error);
            setMealRegionDetails(null);
            setError(
              error instanceof Error
                ? error
                : new Error("Failed to load meal details"),
            );
          }
        }
        if (kpi.name === KPI_TYPES.WASTE) {
          if (currentSiteId === 0) {
            if (
              wasteInfoResponseStore &&
              !("exceptionMessage" in wasteInfoResponseStore)
            ) {
              setWasteDetails(wasteInfoResponseStore as WasteMetrics);
            } else {
              setWasteDetails(undefined);
            }
            return;
          } else {
            const wasteDetailsResp = await getWasteInfo(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
              useStore.getState().wasteDisplayUnit === "percent",
            );
            if (wasteDetailsResp && !("exceptionMessage" in wasteDetailsResp)) {
              setWasteDetails(wasteDetailsResp as WasteMetrics);
            } else {
              setWasteDetails(undefined);
            }
          }
        }

        if (kpi.name === KPI_TYPES.REVENUE) {
          if (currentSiteId === 0) {
            if (
              revenueDetailsStore &&
              !("exceptionMessage" in revenueDetailsStore)
            ) {
              setRevenueDetails(revenueDetailsStore as RevenuePayload);
            } else {
              setRevenueDetails(undefined);
            }
            return;
          } else {
            const revenueDetailsResp = await getRevenueInfo(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
            );
            if (
              revenueDetailsResp &&
              !("exceptionMessage" in revenueDetailsResp)
            ) {
              setRevenueDetails(revenueDetailsResp as RevenuePayload);
            } else {
              setRevenueDetails(undefined);
            }
          }
        }

        // NXT-80220: Revenue per MEQ is derived from the Revenue and MEQs responses
        if (kpi.name === KPI_TYPES.REVENUE_PER_MEQ) {
          if (currentSiteId === 0) {
            setRevenueDetails(
              revenueDetailsStore && !("exceptionMessage" in revenueDetailsStore)
                ? (revenueDetailsStore as RevenuePayload)
                : undefined,
            );
            setMeqsDetails(
              meqsResponseStore && !("exceptionMessage" in meqsResponseStore)
                ? (meqsResponseStore as MealEquivalentResponse)
                : undefined,
            );
            return;
          } else {
            const startDate = format(dateRange.start, DATE_FORMATS.API);
            const endDate = format(dateRange.end, DATE_FORMATS.API);
            const [revenueResp, meqsResp] = await Promise.all([
              getRevenueInfo(currentSiteId, regionId, startDate, endDate, userId),
              getMeqInfo(currentSiteId, regionId, startDate, endDate, userId),
            ]);
            setRevenueDetails(
              revenueResp && !("exceptionMessage" in revenueResp) ? (revenueResp as RevenuePayload) : undefined,
            );
            setMeqsDetails(
              meqsResp && !("exceptionMessage" in meqsResp) ? (meqsResp as MealEquivalentResponse) : undefined,
            );
          }
        }

        if (kpi.name === KPI_TYPES.MEQS) {
          if (currentSiteId === 0) {
            if (
              meqsResponseStore &&
              !("exceptionMessage" in meqsResponseStore)
            ) {
              setMeqsDetails(meqsResponseStore as MealEquivalentResponse);
            } else {
              setMeqsDetails(undefined);
            }
            return;
          } else {
            const meqsDetailsResp = await getMeqInfo(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
            );
            if (meqsDetailsResp && !("exceptionMessage" in meqsDetailsResp)) {
              setMeqsDetails(meqsDetailsResp as MealEquivalentResponse);
            } else {
              setMeqsDetails(undefined);
            }
          }
        }

        if (
          (
            [
              MEAL_TYPES.BREAKFAST,
              MEAL_TYPES.LUNCH,
              MEAL_TYPES.SNACK,
              MEAL_TYPES.SUPPER,
            ] as string[]
          ).includes(kpi.name)
        ) {
          if (currentSiteId !== 0) {
            const mealDetailsADPResp = await getMealsADPDetails(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
              kpi?.name,
            );

            if (mealDetailsADPResp) {
              setMealsADPDetails(mealDetailsADPResp);
            }
          } else {
            const hasAuthorizationSource = authorizedSites?.hasAuthorization ?? false;

            if (hasAuthorizationSource) {
              const mealDetailsResp = await getMealsADPMultiSelectDetails(
                getMealsADPDetailsPayLoad(
                  format(dateRange.start, DATE_FORMATS.API),
                  format(dateRange.end, DATE_FORMATS.API),
                  regionId,
                  userId,
                  detailsApiScope,
                  kpi.name as string,
                ),
              );
              if (
                mealDetailsResp &&
                !("exceptionMessage" in mealDetailsResp)
              ) {
                setMealsADPDetails(mealDetailsResp as MealADPDetailData);
              } else {
                setMealsADPDetails(undefined);
              }
            } else if (
              filters.siteIdList.length === 0 &&
              filters.siteTypeIdList.length === 0
            ) {
              const mealDetailsADPResp = await getMealsADPDetails(
                selectedSchool,
                regionId,
                format(dateRange.start, DATE_FORMATS.API),
                format(dateRange.end, DATE_FORMATS.API),
                userId,
                kpi?.name,
              );

              if (mealDetailsADPResp) {
                setMealsADPDetails(mealDetailsADPResp);
              }
            } else {
              const mealDetailsResp = await getMealsADPMultiSelectDetails(
                getMealsADPDetailsPayLoad(
                  format(dateRange.start, DATE_FORMATS.API),
                  format(dateRange.end, DATE_FORMATS.API),
                  regionId,
                  userId,
                  filters,
                  kpi.name as string,
                ),
              );
              if (
                mealDetailsResp &&
                !("exceptionMessage" in mealDetailsResp)
              ) {
                setMealsADPDetails(mealDetailsResp as MealADPDetailData);
              } else {
                setMealsADPDetails(undefined);
              }
            }
          }
        }

        if (kpi.name === KPI_TYPES.INVENTORY) {
          if (currentSiteId === 0) {
            if (
              inventoryResponseStore &&
              !("exceptionMessage" in inventoryResponseStore)
            ) {
              setInventoryDetails(
                inventoryResponseStore as InventoryValuePayload,
              );
            } else {
              setInventoryDetails(undefined);
            }
            return;
          } else {
            const inventoryDetailsResp = await getInventoryInfo(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
              selectedTimeframe,
            );
            if (
              inventoryDetailsResp &&
              !("exceptionMessage" in inventoryDetailsResp)
            ) {
              setInventoryDetails(
                inventoryDetailsResp as InventoryValuePayload,
              );
            } else {
              setInventoryDetails(undefined);
            }
          }
        }

        if (kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE) {
          if (currentSiteId === 0) {
            if (
              inventoryRateOverviewStore &&
              !("exceptionMessage" in inventoryRateOverviewStore)
            ) {
              setInventoryRateOverviewDetails(
                inventoryRateOverviewStore as InventoryRateOverviewResponse,
              );
            } else {
              setInventoryRateOverviewDetails(undefined);
            }
            return;
          } else {
            const inventoryDetailsResp = await getInventoryRateInfo(
              currentSiteId,
              regionId,
              format(dateRange.start, DATE_FORMATS.API),
              format(dateRange.end, DATE_FORMATS.API),
              userId,
              selectedTimeframe,
            );
            if (
              inventoryDetailsResp &&
              !("exceptionMessage" in inventoryDetailsResp)
            ) {
              setInventoryRateOverviewDetails(
                inventoryDetailsResp as InventoryRateOverviewResponse,
              );
            } else {
              setInventoryRateOverviewDetails(undefined);
            }
          }
        }
        if (kpi.name === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY) {
          if (currentSiteId === 0) {
            if (
              physicalInventoryDiscrepancyStore &&
              !("exceptionMessage" in physicalInventoryDiscrepancyStore)
            ) {
              setPhysicalInventoryDiscrepancyDetails(
                physicalInventoryDiscrepancyStore as PhysicalInventoryDiscrepancyResponse,
              );
            } else {
              setPhysicalInventoryDiscrepancyDetails(undefined);
            }
            return;
          } else {
            const physicalInventoryDiscrepancyResp =
              await getPhysicalInventoryDiscrepancy(
                currentSiteId,
                regionId,
                format(dateRange.start, DATE_FORMATS.API),
                format(dateRange.end, DATE_FORMATS.API),
                userId,
                selectedTimeframe,
              );
            if (
              physicalInventoryDiscrepancyResp &&
              !("exceptionMessage" in physicalInventoryDiscrepancyResp)
            ) {
              setPhysicalInventoryDiscrepancyDetails(
                physicalInventoryDiscrepancyResp as PhysicalInventoryDiscrepancyResponse,
              );
            } else {
              setPhysicalInventoryDiscrepancyDetails(undefined);
            }
          }
        }
        // MPLH data fetching is now handled by MplhDetails component itself
        // (similar to how PnaDetails and EnpDetails manage their own data)

        if (kpi.name === KPI_TYPES.ENP) {
          // ENP details are fetched by the child component; skip parent-level fetch
          setEnpDetails(undefined);
          // The child's meal-type sort resets with the new data — keep our mirror in step
          setEnpMealTypeSort({ column: null, order: "asc" });
        }

        if (kpi.name === KPI_TYPES.A_LA_CARTE) {
          if (currentSiteId === 0) {
            if (
              alaCarteDetailsStore &&
              !("ReferenceId" in alaCarteDetailsStore)
            ) {
              setAlaCarteDetails(alaCarteDetailsStore as AlaCarteRegionResponse);
            } else {
              setAlaCarteDetails(undefined);
            }
            return;
          } else {
            const alaCarteResp = await getAlaCarteDetails({
              siteId: effectiveSiteId,
              regionId,
              startDate: format(dateRange.start, DATE_FORMATS.API),
              endDate: format(dateRange.end, DATE_FORMATS.API),
              userId,
            });
            if (alaCarteResp && !("ReferenceId" in alaCarteResp)) {
              setAlaCarteDetails(
                "alacarteRegion" in alaCarteResp
                  ? (alaCarteResp as AlaCarteRegionResponse)
                  : { alacarteRegion: alaCarteResp }
              );
            } else {
              const errorMsg = getErrorMessage(alaCarteResp);
              if (errorMsg) {
                setError(new Error(errorMsg));
              }
              setAlaCarteDetails(undefined);
            }
          }
        }

        if (kpi.name === KPI_TYPES.REIMBURSABLES) {
          if (currentSiteId === 0) {
            if (
              reimbursablesDetailsStore &&
              !("ReferenceId" in reimbursablesDetailsStore)
            ) {
              setReimbursablesDetails(reimbursablesDetailsStore as ReimbursablesRegionResponse);
            } else {
              setReimbursablesDetails(undefined);
            }
            return;
          } else {
            const reimbursablesResp = await getReimbursablesDetails({
              siteId: effectiveSiteId,
              regionId,
              startDate: format(dateRange.start, DATE_FORMATS.API),
              endDate: format(dateRange.end, DATE_FORMATS.API),
              userId,
            });
            if (reimbursablesResp && !("ReferenceId" in reimbursablesResp)) {
              setReimbursablesDetails(
                "reimbursablesRegion" in reimbursablesResp
                  ? (reimbursablesResp as ReimbursablesRegionResponse)
                  : { reimbursablesRegion: reimbursablesResp }
              );
            } else {
              const errorMsg = getErrorMessage(reimbursablesResp);
              if (errorMsg) {
                setError(new Error(errorMsg));
              }
              setReimbursablesDetails(undefined);
            }
          }
        }
      } catch (error) {
        console.error("Error fetching metrics:", error);
        setError(
          error instanceof Error ? error : new Error("Failed to fetch metrics"),
        );
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
  }, [user, kpi, dateRange, selectedSchool, isOpen, currentSiteId, effectiveSiteId]);

  const getMealBreakdown = () => {
    if (
      (
        [
          MEAL_TYPES.BREAKFAST,
          MEAL_TYPES.LUNCH,
          MEAL_TYPES.SNACK,
          MEAL_TYPES.SUPPER,
        ] as string[]
      ).includes(kpi?.name as string) &&
      mealsADPDetails
    ) {
      return mealsADPDetails;
    }
  };

  const getEnrollmentBreakdown = () => {
    if (currentSiteId) {
      return {
        ecoDis: schoolGridEcoDisDetails,
        ecoDisSchoolEligibility,
      };
    }
    return {
      ecoDis: toEcoDisSummary(ecoDis),
      ecoDisSchoolEligibility,
    };
  };

  const getExportRawData = (): unknown => {
    const mealTypes = [MEAL_TYPES.BREAKFAST, MEAL_TYPES.LUNCH, MEAL_TYPES.SNACK, MEAL_TYPES.SUPPER] as string[];
    // MPLH search / sort / needs-attention are all server-side, and MplhDetails reports
    // each response up via onDataLoaded — so this is already the on-screen page.
    if (kpi.name === KPI_TYPES.MPLH)     return mplhDetails;
    if (kpi.name === KPI_TYPES.PNA)      return pnaExportData;
    // School rows are already sorted server-side (the sort triggers a refetch), but the
    // meal-type rows are sorted in the browser — re-apply that ordering for the download.
    if (kpi.name === KPI_TYPES.ENP) {
      if (!enpDetails?.mealTypeDetails?.length) return enpDetails;
      return {
        ...enpDetails,
        mealTypeDetails: sortMealTypeRows(enpDetails.mealTypeDetails, enpMealTypeSort),
      };
    }
    if (kpi.name === KPI_TYPES.REVENUE)  return revenueDetails;
    if (kpi.name === KPI_TYPES.REVENUE_PER_MEQ) return revenuePerMeqDetails; // NXT-80220
    if (kpi.name === KPI_TYPES.WASTE)    return wasteDetails;
    if (kpi.name === KPI_TYPES.MEQS)     return meqsDetails;
    if (kpi.name === KPI_TYPES.MEALS) {
      if (!mealRegionDetails || !mealsSelectedProgram) return mealRegionDetails;
      const mealsExportData: MealsExportData = { ...mealRegionDetails, selectedProgram: mealsSelectedProgram };
      return mealsExportData;
    }
    if (kpi.name === KPI_TYPES.INVENTORY)              return inventoryDetails;
    if (kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE)       return inventoryRateOverviewDetails;
    if (kpi.name === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY) return physicalInventoryDiscrepancyDetails;
    if (kpi.name === KPI_TYPES.A_LA_CARTE) return alaCarteDetails?.alacarteRegion;
    if (kpi.name === KPI_TYPES.REIMBURSABLES) return reimbursablesDetails?.reimbursablesRegion;
    // School rows sort/search in the browser — export the rows as the drawer shows them.
    if (kpi.name === KPI_TYPES.ECODIS) {
      const breakdown = getEnrollmentBreakdown();
      return ecoDisVisibleSchools
        ? { ...breakdown, ecoDisSchoolEligibility: ecoDisVisibleSchools }
        : breakdown;
    }
    if (mealTypes.includes(kpi.name as string)) return mealsADPDetails;
    return undefined;
  };

  const renderKPISpecificDetails = () => {
    if (error) {
      return (
        <div
          className={`${
            darkMode ? "bg-gray-700/50" : "bg-gray-50"
          } rounded-lg p-4`}
        >
          <div className="flex items-center justify-center">
            <span
              className={`text-sm ${
                darkMode ? "text-red-400" : "text-red-600"
              }`}
            >
              {error.message}
            </span>
          </div>
        </div>
      );
    }

    // Show skeleton for KPIs that have been migrated.
    // Skip for ENP, PNA, MPLH since they manage their own loading/skeleton rendering.
    if (loading && kpi?.name && !isPna && !isEnp && !isMplh) {
      const skeletonVariant = getKpiSkeletonVariant(kpi.name);
      if (skeletonVariant) {
        return <KpiDetailsSkeleton variant={skeletonVariant} />;
      }
    }

    /* if (!metrics.length) {
      return (
        <div
          className={`${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'
            } rounded-lg p-4`}
        >
          <div className="flex items-center justify-center">
            <span
              className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'
                }`}
            >
              No data available for the selected period
            </span>
          </div>
        </div>
      );
    } */

    if (kpi.name === KPI_TYPES.WASTE) {
      const wasteMetrics = wasteDetails;
      if (!wasteMetrics) return null;
      return <FoodWasteDetails metrics={wasteMetrics} dateRange={dateRange} />;
    }

    if (kpi.name === KPI_TYPES.ECODIS) {
      const breakdown = getEnrollmentBreakdown();
      if (!breakdown) return null;
      return (
        <EcoDisDetails
          ecoDis={breakdown.ecoDis}
          ecoDisSchoolEligibility={breakdown.ecoDisSchoolEligibility}
          isDistrictView={currentSiteId === 0}
          onVisibleRowsChange={setEcoDisVisibleSchools}
          onLoadingChange={setLoading}
        />
      );
    }

    if (
      (
        [
          MEAL_TYPES.BREAKFAST,
          MEAL_TYPES.LUNCH,
          MEAL_TYPES.SNACK,
          MEAL_TYPES.SUPPER,
        ] as string[]
      ).includes(kpi.name as string)
    ) {
      const breakdown = getMealBreakdown();
      if (!breakdown) return null;
      return (
        <LunchParticipationDetails
          data={breakdown}
          dateRange={dateRange}
          benchmark={mealBenchmark}
          benchmarkStatusId={mealBenchmarkStatusId}
        />
      );
    }

    if (kpi.name === KPI_TYPES.REVENUE) {
      return revenueDetails ? (
        <RevenueDetails revenueDetails={revenueDetails} dateRange={dateRange} />
      ) : null;
    }

    if (kpi.name === KPI_TYPES.REVENUE_PER_MEQ) {
      return revenuePerMeqDetails ? (
        <RevenuePerMeqDetails details={revenuePerMeqDetails} meqsResponse={meqsDetails} />
      ) : null; // NXT-80220
    }

    if (kpi.name === KPI_TYPES.MEQS) {
      return meqsDetails ? (
        <MEQDetails meqsResponse={meqsDetails} dateRange={dateRange} />
      ) : null;
    }

    if (kpi.name === KPI_TYPES.MEALS) {
      if (!mealRegionDetails) return null;
      return (
        <MealTypeDetails
          mealRegionDetails={mealRegionDetails}
          dateRange={dateRange}
          onProgramChange={setMealsSelectedProgram}
        />
      );
    }

    if (kpi.name === KPI_TYPES.INVENTORY) {
      return inventoryDetails ? (
        <InventoryValueDetails inventoryDetails={inventoryDetails} />
      ) : null;
    }
    if (kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE) {
      return inventoryRateOverviewStore ? (
        <InventoryTurnoverRateDetails
          turnoverDetails={inventoryRateOverviewDetails}
        />
      ) : null;
    }
    if (kpi.name === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY) {
      return (
        <PhysicalInventoryDiscrepancyDetails
          details={physicalInventoryDiscrepancyDetails}
        />
      );
    }

    if (kpi.name === KPI_TYPES.MPLH) {
      return (
        <MplhDetails
          dateRange={dateRange}
          siteId={effectiveSiteId}
          siteIdList={detailsApiScope.siteIdList}
          siteTypeIdList={detailsApiScope.siteTypeIdList}
          onBack={currentSiteId !== 0 ? () => { setCurrentSiteId(0); setCurrentSiteName(""); } : undefined}
          onSchoolClick={(siteId, siteName) => { setCurrentSiteId(siteId); setCurrentSiteName(siteName); }}
          onLoadingChange={setLoading}
          onDataLoaded={setMplhDetails}
        />
      );
    }

    if (kpi.name === KPI_TYPES.PNA) {
      return (
        <PnaDetails
          dateRange={dateRange}
          siteId={effectiveSiteId}
          siteIdList={detailsApiScope.siteIdList}
          siteTypeIdList={detailsApiScope.siteTypeIdList}
          onBack={currentSiteId !== 0 ? () => { setCurrentSiteId(0); setCurrentSiteName(""); } : undefined}
          onSchoolClick={(siteId, siteName) => { setCurrentSiteId(siteId); setCurrentSiteName(siteName); }}
          onLoadingChange={setLoading}
          onDataLoaded={setPnaExportData}
        />
      );
    }

    if (kpi.name === KPI_TYPES.ENP) {
      return (
        <EnpDetails
          enpDetails={enpDetails}
          siteId={effectiveSiteId}
          onSchoolClick={(siteId, siteName) => { setCurrentSiteId(siteId); setCurrentSiteName(siteName); }}
          dateRange={dateRange}
          siteIdList={detailsApiScope.siteIdList}
          siteTypeIdList={detailsApiScope.siteTypeIdList}
          onLoadingChange={setLoading}
          onDataLoaded={setEnpDetails}
          onMealTypeSortChange={setEnpMealTypeSort}
        />
      );
    }

    if (kpi.name === KPI_TYPES.A_LA_CARTE) {
      return alaCarteDetails ? (
        <AlaCarteDetails alaCarteDetails={alaCarteDetails} dateRange={dateRange} />
      ) : null;
    }
    if (kpi.name === KPI_TYPES.REIMBURSABLES) {
      return reimbursablesDetails ? (
        <ReimbursablesDetails reimbursablesDetails={reimbursablesDetails} dateRange={dateRange} />
      ) : null;
    }

    return null;
  };

  const getExportStatus = (): ExportStatus => {
    const fromStatusId = (id?: number): ExportStatus =>
      id === 1 ? 'good' : id === 2 ? 'bad' : 'neutral';

    switch (kpi.name) {
      case KPI_TYPES.MPLH:     return fromStatusId(mplhDetails?.benchmarkStatusId);
      case KPI_TYPES.PNA:      return fromStatusId(pnaExportData?.benchmarkStatusId);
      case KPI_TYPES.ENP:      return fromStatusId(enpDetails?.benchmarkStatusId);
      case KPI_TYPES.INVENTORY_TURNOVER_RATE:
        return fromStatusId(inventoryRateOverviewDetails?.inventoryTurnoverRateOverview?.benchmarkStatusId);
      case KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY:
        return fromStatusId(physicalInventoryDiscrepancyDetails?.benchmarkStatusId);
      case KPI_TYPES.REVENUE:  return fromStatusId(revenueDetails?.benchmarkStatusId);
      case KPI_TYPES.REVENUE_PER_MEQ: return fromStatusId(revenuePerMeqDetails?.benchmarkStatusId); // NXT-80220
      case KPI_TYPES.WASTE:    return fromStatusId(wasteDetails?.benchmarkStatusId);
      case KPI_TYPES.MEQS:     return fromStatusId(meqsDetails?.benchmarkStatusId);
      case KPI_TYPES.ECODIS:   return fromStatusId(getEnrollmentBreakdown().ecoDis?.benchmarkStatusId);
      case MEAL_TYPES.BREAKFAST:
      case MEAL_TYPES.LUNCH:
      case MEAL_TYPES.SNACK:
      case MEAL_TYPES.SUPPER:
        return fromStatusId(mealBenchmarkStatusId);
      default:                 return 'neutral';
    }
  };

  const fmt = resolveFormatStrategy(kpi);

  // ─── Meal-type summary figures ───────────────────────────────────────────────
  // Where the benchmark comes from depends on how the drawer was opened:
  //
  //  - From a dashboard KPI card, we are at dashboard scope and the card already passed
  //    the matching benchmark down as expectedBenchmark. That one is authoritative.
  //  - From School Performance (or with a school selected), the detail response is scoped
  //    to that site, so its own benchmark and benchmarkStatusId are the right ones — the
  //    dashboard prop still holds the district figure and would be wrong here.
  //
  // Actual always comes from the detail response, which is scoped either way, falling
  // back to the card's value if the payload omits the ADP % total.
  const mealBreakdown = getMealBreakdown();
  const isSiteScopedView = currentSiteId !== 0;
  const siteBenchmark = isSiteScopedView ? mealBreakdown?.benchmark : undefined;
  const siteBenchmarkStatusId = isSiteScopedView
    ? mealBreakdown?.benchmarkStatusId
    : undefined;

  const mealActual = toFiniteNumber(mealBreakdown?.totalADPPercentage ?? value);
  const mealBenchmark = toFiniteNumber(siteBenchmark ?? expectedBenchmark);
  // toFiniteNumber turns a missing benchmark into 0 — keep the distinction for display.
  const hasMealBenchmark = (siteBenchmark ?? expectedBenchmark) != null;
  // Same precedence as the dashboard card: site detail status, else (at card scope) the
  // card's own status, else our own higher-is-better comparison.
  const mealBenchmarkStatusId = resolveMealParticipationStatusId({
    siteStatusId: siteBenchmarkStatusId,
    cardStatusId: cardBenchmarkStatusId,
    isSiteScopedView,
    actual: mealActual,
    benchmark: mealBenchmark,
  });

  // Strip HTML tags from benchmarkDescription for plain-text PDF rendering
  const stripHtml = (html: string): string => {
    const div = document.createElement('div');
    div.innerHTML = DOMPurify.sanitize(html);
    return (div.textContent || div.innerText || '').trim();
  };

  const aboutDescription = kpi.benchmarkDescription
    ? stripHtml(kpi.benchmarkDescription)
    : undefined;
  // MPLH mirrors the drawer: description, Standard Factors, then Note (PE only)
  const buildMplhAboutParagraphs = (html: string) => {
    const [descHtml, noteHtml] = html.split("<strong>Note:</strong>");
    const leadIn = descHtml.match(/^\s*<strong>(.*?)<\/strong>\s*/);
    // Same split as the drawer: description line, then the formula line beneath it
    const lines = (leadIn ? descHtml.slice(leadIn[0].length) : descHtml)
      .split("\n").map((l) => stripHtml(l)).filter(Boolean);
    const formulaLine = lines.slice(1).find((l) => l.includes("="));
    const descText = [lines[0] ?? "", formulaLine].filter(Boolean).join("\n");
    const paragraphs: { label?: string; text: string; hanging?: boolean }[] = [
      leadIn
        ? { label: leadIn[1], text: descText, hanging: true }
        : { text: descText },
    ];
    if (mplhDetails?.mealEquivalentFactors) {
      paragraphs.push({
        hanging: true,
        label: "Standard Factors:",
        text: `${getMplhMealEquivalentFields().map((item) =>
          `${item.label} (${formatMplhFactor(item.key, mplhDetails.mealEquivalentFactors![item.key])})`
        ).join(", ")}.`,
      });
    }
    const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;
    if (noteHtml?.trim() && !isSchoolCafe) {
      paragraphs.push({ label: "Note:", text: stripHtml(noteHtml) });
    }
    return paragraphs;
  };

  const aboutMetricParagraphs = aboutDescription
    ? kpi.name === KPI_TYPES.MEQS
      ? [{ text: aboutDescription }, ...MEQS_ABOUT_PARAGRAPHS]
      : kpi.name === KPI_TYPES.MPLH
        ? buildMplhAboutParagraphs(kpi.benchmarkDescription!)
        : aboutDescription
    : undefined;

  const exportContext: KpiExportContextInput = {
    kpiName: kpi.name,
    kpiValue: fmt.format(isMealTypeKpi ? mealActual : value ?? 0),
    benchmark: fmt.format(isMealTypeKpi ? mealBenchmark : expectedBenchmark ?? 0),
    actualRaw: isMealTypeKpi ? mealActual : value ?? 0,
    benchmarkRaw: isMealTypeKpi ? mealBenchmark : expectedBenchmark ?? 0,
    hasBenchmark: isMealTypeKpi ? hasMealBenchmark : undefined,
    status: getExportStatus(),
    dateRange: formatDateRange(dateRange.start, dateRange.end),
    siteName: currentSiteName
      || (filters?.siteIdList?.length === 1
          ? sites?.siteList?.find(s => s.siteId === filters.siteIdList[0])?.siteName
          : undefined)
      || (storage.get("regionName") as string)
      || 'District',
    // Mirrors the drawer's About panel: the description, plus the MEQs walkthrough
    // paragraphs that only that KPI shows.
    aboutMetric: aboutMetricParagraphs,
    // effectiveSiteId (not currentSiteId) so a single-site filter counts as a site
    // view too — keeps PDF copy in step with the drawer's own district/site wording.
    isSingleSite: effectiveSiteId !== 0,
  };


  return (
    <SlideOutPanel
      isOpen={isOpen}
      onClose={onClose}
      title={
        currentSiteName
          ? `${displayName} for ${currentSiteName}`
          : `${displayName}`
      }
      icon={
        <Target
          className={`h-6 w-6 ${
            darkMode ? "text-indigo-400" : "text-indigo-600"
          } mr-2`}
        />
      }
      subtitle={`Analysis for ${formatDateRange(dateRange.start, dateRange.end)}`}
      width={isMplh ? "6xl" : "4xl"}
      onBack={(isPna || isEnp || isMplh) && currentSiteId !== 0 ? () => { setCurrentSiteId(0); setCurrentSiteName(""); } : undefined}
      isLoading={kpi?.name && getKpiSkeletonVariant(kpi.name) ? false : loading}
      headerActions={
        <>
          <ExportDropdown
            context={exportContext}
            rawData={getExportRawData()}
            disabled={loading}
          />
          <AskSchoolieButton onClick={onAskSchoolie} />
        </>
      }
    >
      <div className="px-4 py-6 sm:px-6 space-y-6">
        {/* Current Value -- Hide this for now
      <div
        className={`${
        darkMode ? 'bg-gray-700/50' : 'bg-gray-50'
        } rounded-lg p-4`}
      >
        <div className="flex items-center justify-between mb-2">
        <h3
          className={`text-sm font-medium ${
          darkMode ? 'text-gray-200' : 'text-gray-700'
          }`}
        >
          {kpi.name}
        </h3>
        </div>
        <div className="flex items-baseline">
        <span
          className={`text-3xl font-bold ${
          darkMode ? 'text-white' : 'text-gray-900'
          }`}
        >
          {formatValue(value)}
        </span>
        </div>
      </div>
      */}

        {/* Summary header (Actual / Benchmark / Difference + plain-language summary) */}
        {!loading && (
          [
            MEAL_TYPES.BREAKFAST,
            MEAL_TYPES.LUNCH,
            MEAL_TYPES.SNACK,
            MEAL_TYPES.SUPPER,
          ] as string[]
        ).includes(kpi.name as string) && (
          <MealParticipationOverview
            mealType={kpi.name}
            actual={mealActual}
            benchmark={mealBenchmark}
            hasBenchmark={hasMealBenchmark}
            benchmarkStatusId={mealBenchmarkStatusId}
            servingDays={getMealBreakdown()?.servingDays}
            attendanceFactor={getMealBreakdown()?.attendanceFactor}
            meals={getMealBreakdown()?.totalMeals}
            totalADA={getMealBreakdown()?.totalADA}
            isDistrictView={effectiveSiteId === 0}
            format={(v) => fmt.format(v)}
            darkMode={darkMode}
          />
        )}

        {/* Summary header (Actual / Benchmark / Difference + plain-language summary) */}


        {kpi.name === KPI_TYPES.MEQS && !loading && (
          <MeqsOverview
            meqsResponse={meqsDetails}
            isDistrictView={effectiveSiteId === 0}
            darkMode={darkMode}
          />
        )}

        {/* KPI-specific details */}
        {renderKPISpecificDetails()}

        {/* Description */}
        {kpi.name === KPI_TYPES.MPLH ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setIsAboutExpanded((prev) => !prev)}
              className={`flex items-center gap-2 text-base font-semibold text-left ${
                darkMode ? "text-gray-200" : "text-gray-700"
              }`}
            >
              About This Metric
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  isAboutExpanded ? "rotate-90" : ""
                }`}
              />
            </button>

            {isAboutExpanded && (
          <div
            className={`${
              darkMode ? "bg-gray-700/50" : "bg-gray-50"
            } rounded-lg p-4`}
          >
            <div className="flex items-start gap-3">
              <Info
                className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                  darkMode ? "text-gray-400" : "text-gray-500"
                }`}
              />
              <div className="flex-1">
                {(() => {
                  const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;
                  let fullDescription = kpi.benchmarkDescription || "No description available.";
                  let note = "";

                  const parts = fullDescription.split("<strong>Note:</strong>");
                  if (parts.length > 1) {
                    note = parts[1].trim();
                  }
                  fullDescription = parts[0].trim();

                  // Parse: <strong>Meals Per Labor Hour:</strong> [description line 1]
                  // [formula line]
                  const labelMatch = fullDescription.match(/^\s*<strong>(.*?)<\/strong>\s*/);
                  const labelText = labelMatch ? labelMatch[1] : null;
                  const remainingText = labelMatch
                    ? fullDescription.slice(labelMatch[0].length)
                    : fullDescription;

                  // Split on newlines to separate description from formula
                  const lines = remainingText.split('\n').map(l => l.trim()).filter(l => l);
                  const descriptionLine = lines[0] || '';
                  const formulaLine = lines.find(l => l.includes('=')) || '';

                  return (
                    <>
                      {/* Description section: label inline with description, formula aligns with description start */}
                      {labelText && (
                        <div className={`flex gap-2 text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
                          <strong className="flex-shrink-0">{labelText}</strong>
                          <div className="flex-1">
                            <div>{stripHtml(descriptionLine)}</div>
                            {/* Formula line - automatically aligns with description text start */}
                            {formulaLine && (
                              <div>{stripHtml(formulaLine)}</div>
                            )}
                          </div>
                        </div>
                      )}

                      {!labelText && (
                        <div className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
                          <div>{stripHtml(descriptionLine)}</div>
                          {formulaLine && (
                            <div>{stripHtml(formulaLine)}</div>
                          )}
                        </div>
                      )}

                      {/* Standard Factors */}
                      {mplhDetails?.mealEquivalentFactors && (
                        <div className={`flex gap-2 text-sm mt-1 ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
                          <strong className="flex-shrink-0">Standard Factors:</strong>
                          <span className="flex-1">
                            {getMplhMealEquivalentFields().map((item) =>
                              `${item.label} (${formatMplhFactor(
                                item.key,
                                mplhDetails.mealEquivalentFactors![item.key]
                              )})`
                            ).join(", ")}.
                          </span>
                        </div>
                      )}

                      {/* Note section (PE only) */}
                      {note && !isSchoolCafe && (
                        <p
                          className={`text-sm mt-3 ${
                            darkMode ? "text-gray-300" : "text-gray-600"
                          }`}
                        >
                          <strong>Note:</strong>{" "}
                          {stripHtml(note)}
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setIsAboutExpanded((prev) => !prev)}
              className={`flex items-center gap-2 text-base font-semibold text-left ${
                darkMode ? "text-gray-200" : "text-gray-700"
              }`}
            >
              About This Metric
              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                  isAboutExpanded ? "rotate-90" : ""
                }`}
              />
            </button>

            {isAboutExpanded && (
              <div
                className={`${
                  darkMode ? "bg-gray-700/50" : "bg-gray-50"
                } rounded-lg p-4`}
              >
                <div className="flex items-start gap-3">
                  <Info
                    className={`w-5 h-5 flex-shrink-0 mt-0.5 ${
                      darkMode ? "text-gray-400" : "text-gray-500"
                    }`}
                  />

                  <div className="flex-1 space-y-4">
                    {(() => {
                      const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;
                      let description = kpi.benchmarkDescription || "No description available.";
                      let note = "";

                      // Extract note from description for non-MPLH KPIs
                      if (kpi.name !== KPI_TYPES.MPLH) {
                        const parts = description.split("<strong>Note:</strong>");
                        if (parts.length > 1) {
                          note = parts[1].trim();
                        }
                        description = parts[0].trim();
                      }

                      return (
                        <>
                          {/* Description */}
                          <p
                            className={`text-sm leading-snug whitespace-pre-line ${
                              darkMode ? "text-gray-300" : "text-gray-600"
                            }`}
                            dangerouslySetInnerHTML={{
                              __html: DOMPurify.sanitize(description),
                            }}
                          />


                          {/* MEQs: calculation walkthrough + the conversion-factor note that
                              used to sit as a footnote under the MEQ table. */}
                          {kpi.name === KPI_TYPES.MEQS &&
                            MEQS_ABOUT_PARAGRAPHS.map((para) => (
                              <p
                                key={para.label}
                                className={`text-sm leading-snug ${
                                  darkMode ? "text-gray-300" : "text-gray-600"
                                }`}
                              >
                                <strong>{para.label}</strong> {para.text}
                              </p>
                            ))}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </SlideOutPanel>
  );
};
