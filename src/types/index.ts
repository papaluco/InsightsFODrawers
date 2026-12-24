import type { InsightsPreferenceApiModel } from "./preferences";
export * from './kpi.type'
export * from './inventoryRateOver'
export * from './performanceTrends'
export * from './api'
export * from './dashboard'
export * from './preferences'

export interface User {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  name?: string;
  role: 'director' | 'manager';
  school_id?: string;
  district_id: string;
  district_name?: string;
  avatar_url?: string;
  title?: string;
  phone?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SchoolBenchmark {
  id: string;
  school_id: string;
  kpi_id: string;
  benchmark: number;
  created_at?: string;
  updated_at?: string;
}

export interface School {
  siteId: number;
  siteName: string;
  district_id: string;
  created_at?: string;
  total_enrollment?: number;
  free_count?: number;
  reduced_count?: number;
  paid_count?: number;
}

export interface AllSchool {
  id: number;
  name: string;
}

export interface Site {
  siteId: number;
  siteName: string;
  siteTypeId: number;
}

export interface SiteType {
  siteTypeId: number;
  siteTypeName: string;
}

export interface RegionSites {
  allSchools: AllSchool[];
  siteList: Site[];
  siteTypeList: SiteType[];
}

export interface AuthorizedSite {
  id: string;
  name: string;
  siteId: number;
  siteTypeId: number;
  siteTypeCode?: string;
  siteTypeDescription?: string;
  siteCode?: string;
  isActive: boolean;
  regionId: number;
  parentRegionId?: number;
  primeroSchoolId?: string;
}

export interface AuthorizedSiteState {
  sites: AuthorizedSite[];
  siteTypeIds: number[];
  isLoaded: boolean;
  isLoading: boolean;
  hasAuthorization: boolean;
}

export interface AISettings {
  regionId?: number;
  learnAI?: boolean;
  digitizeAI?: boolean;
  recipeAI?: boolean;
  insightsAI?: boolean;
  enableWorkspaceInsights?: boolean;
  enableInsightsReports?: boolean | null;
}

export interface AcademicYear {
  academicYearId: number;
  academicYearDescription: string;
  startDate: string; // ISO format date string
  endDate: string;   // ISO format date string
}

export interface SiteType {
  siteTypeId: number;
  siteTypeName: string;
}

export interface SchoolMetrics {
  id: string;
  school_id: number;
  school_name: string;
  date: string;
  total_enrollment: number;
  free_reduced_count: number;
  free_count: number;
  reduced_count: number;
  breakfast_count: number;
  lunch_count: number;
  snack_count: number;
  free_meal_lunch: number;
  reduced_meal_lunch: number;
  paid_meal_lunch: number;
  free_meal_breakfast: number;
  reduced_meal_breakfast: number;
  paid_meal_breakfast: number;
  free_meal_snack: number;
  reduced_meal_snack: number;
  paid_meal_snack: number;
  reimbursement_amount: number;
  alc_revenue: number;
  meal_equivalents: number;
  mplh: number;
  program_access_rate: number;
  breakfast_participation_rate: number;
  lunch_participation_rate: number;
  snack_participation_rate: number;
  eod_tasks_completed: boolean;
}

export interface Filters {
  siteIdList: number[];
  siteTypeIdList: number[];
}

export interface SiteDataRequest {
  asOfDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
}
export interface BenchmarkCols {
  name: string,
  sign: string
}
export interface BenchmarkItem {
  siteId: number;
  siteTypeId: number;
  siteName: string;
  academicYearId: number;
  revenue: number;
  supper: number;
  breakfast: number;
  lunch: number;
  snack: number;
  waste: number;
  meals: number;
  meQs: number;
  ecoDis: number;
  inventoryTurnoverRate?: number;
  physicalInventoryDiscrepancy?: number;
  mplh?: number;
  pna?: number;
  enp?: number;
  aLaCarte?: number;
  reimbursables?: number;
}

interface Benchmark {
  benchmarkId: number;
  benchmarkValue: number;
};

export interface BenchmarkSaveResponse {
  benchmarkSaveList: SiteBenchmark[];
  userId: number;
  academicYearId: number;
};

interface SiteBenchmark {
  siteId: number;
  benchmarks: Benchmark[];
};

export interface BenchmarkResponse {
  totalCount: number;
  isPriorYearBenchmarkAvailable: boolean;
  benchmarkSelectList: BenchmarkItem[];
  isLoading?: boolean;
}

export interface AutoFillBenchmarkResponse {
  totalCount: number;
  isPriorYearBenchmarkAvailable: boolean;
  autofillSiteBenchmarkList: BenchmarkItem[];
  isLoading?: boolean;
}
export interface HistoryApiResponse {
  totalCount: number;
  historySelectList: HistorySelectItem[];
}

export interface HistorySelectItem {
  history?: HistoryValueItem[];
  oldValues?: LegacyHistoryValueItem[];
  newValues?: LegacyHistoryValueItem[];
  comment: string;
  createdBy: number;
  createdDate: string;
  createdByUserName: string;
  benchmarkHistoryId: number;
  academicYearInfo?: AcademicYearInfo;
  insightsType?: string;
  regionId?: number;
  entityId?: string;
  entityTypeId?: string;
}

export interface LegacyHistoryValueItem {
  kpiName: string;
  benchmarkId?: number;
  siteId?: number;
  siteName: string;
  value: number | null;
  action: string;
}

export interface HistoryValueItem {
  kpiName: string;
  benchmarkId: number;
  siteId: number;
  siteName: string;
  oldValue: number | null;
  newValue: number | null;
  action: string;
}

export interface AcademicYearInfo {
  academicYearId: number;
  academicYear: string;
  username: string;
}

export interface ChangeItem {
  school: string;
  field: string;     // human readable KPI name
  oldValue: string;  // string for display
  newValue: string;  // string for display
  action?: string;   // optional original action
}


export interface FeatureReleaseVersion {
  benchmarkId: number;
  featureName: string;
  releaseVersion: string;
  isActive: boolean;
  isBenchmarkConfigRequired?: boolean;
}

export interface GlobalFeature {
  featureName: string;
  isActive: boolean;
}

export interface DateFilterOption {
  id: number;
  label: string;
  icon: string;
  description: string;
  startDate: string;
  endDate: string;
}

export interface DateFilterData {
  startDateValidation: string;              // MM/DD/YYYY
  endDateValidation: string;                // MM/DD/YYYY
  currentAcademicYearStartDate: string;     // MM/DD/YYYY
  currentAcademicYearEndDate: string;       // MM/DD/YYYY
  priorAcademicYearStartDate: string;       // MM/DD/YYYY
  priorAcademicYearEndDate: string;         // MM/DD/YYYY
  apiVersion: string;
  dateFilters: DateFilterOption[];
  featureReleaseVersionList: FeatureReleaseVersion[];
  /** User's Insights display preferences; null when never saved, absent until the API ships it */
  insightsPreference?: InsightsPreferenceApiModel | null;
  /** District-wide Insights settings; null when never saved */
  insightsSettings?: InsightsSettingsApiModel | null;
}

export interface InsightsSettingsApiModel {
  isWasteBenchmarkInPercentage: boolean;
}


export interface DateFilterProps {
  selectedOption: DateFilterOption | null;
  onOptionSelect: (option: DateFilterOption) => void;
  onCustomDateSelect?: (from: Date, to: Date) => void;
}

export interface DateRange {
  start: Date;
  end: Date;
};


export interface EcoDisadvantage {
  siteId?: number;
  siteName?: string;
  freeEligible: number;
  reducedEligible: number;
  paid: number;
  totalEnrollment: number;
  totalFreeReduced: number;
  benchmark?: number; // 0 is a real benchmark; undefined means the API sent none
  ecoDisPercentage: string | number; // Example: "4%" or 4
  freeEligiblePercentage: string | number; // Example: "2.85%" or 2.85
  reducedEligiblePercentage: string | number; // Example: "0.83%" or 0.83
  paidPercentage: string | number; // Example: "96.32%" or 96.32
  totalEnrollmentPercentage: string | number; // Example: "100%" or 100
  ecoDisPercentageByDecimal: number; // Example: 0.04
  benchmarkStatusId?: number;
  differencePercentage?: number; // Example: -4.0
  isNeedsAttention?: boolean;
}

export interface EcoDisSchoolEligibility {
  totalFreeReduced: number;
  siteId: number;
  siteName: string;
  freeEligible: number;
  reducedEligible: number;
  paid: number;
  totalEnrollment: number;
  freeEligiblePercentage?: number | string;
  reducedEligiblePercentage?: number | string;
  paidPercentage?: number | string;
  totalEnrollmentPercentage?: number | string;
  ecoDisPercentage?: number | string;
  ecoDisPercentageByDecimal?: number;
  benchmark?: number;
  differencePercentage?: number;
  benchmarkStatusId?: number;
  isNeedsAttention?: boolean;
}

export interface MealsADP {
  breakfastADPPercentage: number;
  lunchADPPercentage: number;
  snackADPPercentage: number;
  supperADPPercentage: number;
  lunchBenchmark: number;
  breakfastBenchmark: number;
  snackBenchmark: number;
  supperBenchmark: number;
  breakfastBenchmarkStatusId: number;
  lunchBenchmarkStatusId: number;
  snackBenchmarkStatusId: number;
  supperBenchmarkStatusId: number;
}

export interface RevenuePayload {
  studentFree: number;
  studentReimbursableFree: number;
  studentReduced: number;
  studentReimbursableReduced: number;
  studentPaid: number;
  studentReimbursablePaid: number;
  studentSecondMeal: number;
  adult: number;
  totalMeals: number;
  totalStudentMealSales: number;
  totalStudentMealReimbursement: number;
  studentBreakfastItemsAlaCarte: number;
  studentLunchItemsAlaCarte: number;
  studentSnackItemsAlaCarte: number;
  studentSupperItemsAlaCarte: number;
  adultItems: number;
  totalAlaCarte: number;
  cashTaxAmount: number;
  debitTaxAmount: number;
  additionalIncome: number;
  totalRevenue: number;
  totalRevenueInDecimal: number;
  revenueDifference: number;
  revenueDifferencePercentage: number;
  benchmark: number;
  benchmarkStatusId: number;
  tax: number;
  totalOther: number;
}

export interface MealEquivalent {
  mealType: string;
  mealCount: number;
  saleAmount: string; // assuming currency as string
  mealEquivalentFactor: number | string; // the API sends display text, e.g. "1.00" or "4.78*"
  reimbursementRate: string;
  meq: number;
  mealCategory: string;
  symbolText: string; // operator shown between category and factor: '×' or '÷'
}

export interface MealEquivalentResponse {
  mealEquivalentList: MealEquivalent[];
  totalMEQ: number;
  benchmark: number;
  benchmarkStatusId: number;
}

export type WasteDisplayUnit = "dollar" | "percent";

export interface WasteMetrics {
  plannedPortion: number;
  producedPortion: number;
  servedPortion: number;
  totalWastePortion: number;
  carryOverInPortion: number;
  carryoverPortion: number;
  returnToStockPortion: number;
  totalWasteValue: number;
  plannedPercentage: number;
  producedPercentage: number;
  servedPercentage: number;
  totalWastePercentage: number;
  spoilage: number;
  productionWastage: number;
  totalWasteValueDecimal: number;
  benchmark: number;
  /** True when benchmark / wasteDifference are in % rather than $ */
  isWasteBenchmarkPercentage?: boolean;
  benchmarkStatusId: number;
  wasteDifference: number;
  wasteDifferencePercentage: number;
  servedToPlannedPercentage: number;
  servedToProducedPercentage: number;
  carryoverPercentage : number;
  returnToStockPercentage : number;
}




export interface MealADPDetailData {
  freeEnrolled: number;
  reducedEnrolled: number;
  paidEnrolled: number;
  freeADA: number;
  reducedADA: number;
  paidADA: number;
  freeMeals: number;
  reducedMeals: number;
  paidMeals: number;
  freeADP: number;
  reducedADP: number;
  paidADP: number;
  freeADPPercentage: number;
  reducedADPPercentage: number;
  paidADPPercentage: number;
  freeParticipationPercentage?: number;
  reducedParticipationPercentage?: number;
  paidParticipationPercentage?: number;
  totalParticipationPercentage?: number;
  servingDays: number;
  attendanceFactor: number;
  mealType: string;
  totalEnrolled: number;
  totalADA: number;
  totalMeals: number;
  totalADP: number;
  totalADPPercentage: number;
  benchmark?: number;
  benchmarkStatusId?: number;
}

export interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  refreshExpiresIn: number;
  refreshToken: string;
  tokenType: string;
  userId: number;
  userName: string;
  name: string;
  regionId: number;
  primeroUserId: string;
  numberOfFailedAttempts: string;
  lastFailedLoginDate: string;
  serverDateTime: string;
  message: string;
  responseStatusCode: number;
  responseStatusMessage: string | null;
  isSuccessStatusCode: boolean;
  clientSessionIdleTimeout: string;
  posVersion: string;
  posBetaVersion: string;
  groupGuid: string;
}
export interface DocumentDetails {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadDate: string;
  status: string;
  url?: string;
}

export interface SchoolPerformance {
  siteId: number;
  schoolName: string;
  revenue: number;
  breakfast: number;
  lunch: number;
  snack: number;
  supper: number;
  ecoDis: number;
  meQs: number;
  meals: number;
  waste: number;
  wastePercentage?: number;
  mplh?: number;
  pna?: number;
  pnaBenchmarkStatusId?: number;
  enp?: number;
  enpBenchmarkStatusId?: number;
  inventoryValue: number;
  inventoryTurnoverRate:string;
  breakfastBenchmark: number;
  lunchBenchmark: number;
  snackBenchmark: number;
  supperBenchmark: number;
  revenueBenchmark: number;
  meqBenchmark: number;
  ecoDisBenchmark: number;
  mplhBenchmark?: number;
  physicalInvDiscrepancy?: number;
  physicalInvDiscrepancyBenchmarkStatusId?: number;
  inventoryTurnoverRateBenchmarkStatusId?: number;
  mplhBenchmarkStatusId?: number;
  mealsBenchmark: number;
  wasterBenchmark: number; // Note: possible typo, might be intended as 'wasteBenchmark'
  breakfastBenchmarkStatusId?: number;
  lunchBenchmarkStatusId?: number;
  snackBenchmarkStatusId?: number;
  supperBenchmarkStatusId?: number;
  revenueBenchmarkStatusId?: number;
  meqBenchmarkStatusId?: number;
  ecoDisBenchmarkStatusId?: number;
  mealsBenchmarkStatusId?: number;
  wasteBenchmarkStatusId?: number;
  alaCarte?: number;
  alaCarteBenchmark?: number;
  alaCarteBenchmarkStatusId?: number;
  reimbursables?: number;
  reimbursablesBenchmark?: number;
  reimbursablesBenchmarkStatusId?: number;

}

export interface SchoolPerformancePayload {
  schoolPerformanceList: SchoolPerformance[];
  totalCount: number;
  isLoading?: boolean;
}

export interface MenuItemCategories {
  menuItemCategoryId: number;
  categoryDescription: string;
}

export interface SchoolData {
  id: string;
  name: string;
  siteType: 'Elementary' | 'Middle School' | 'High School' | 'Central Office';
  revenue: string;
  supper: string;
  breakfast: string;
  lunch: string;
  snack: string;
  ecoDis: string;
  waste: string;
  meals: string;
  meqs: string;
}

export interface TableColumn {
  key: keyof BenchmarkItem;
  label: string;
  symbol?: string;
  type?: 'text' | 'number' | 'currency' | 'percentage';
  allowDecimal?: boolean;
  validation?: {
    min?: number;
    max?: number;
    precision?: number;
  };
}

export interface BenchMarkHistoryEntry {
  id: string;
  timestamp: string;
  user: string;
  action: string;
  details: string;
  changes?: ChangeItem[];
}

export interface NonFoodInventoryItem {
  nonFoodInventoryValue: number;
  nonFoodInventoryPercentage: number;
  itemStorageCategory: string;
}

export interface FoodInventoryItem {
  foodInventoryValue: number;
  foodInventoryPercentage: number;
  itemStorageCategory: string;
}

export interface FoodInventoryDetail {
  foodInventoryItems: FoodInventoryItem[];
  totalFoodInventoryValue: number;
  totalFoodInventoryPercentageValue: number;
}


export interface NonFoodInventoryDetail {
  nonFoodInventoryItems: NonFoodInventoryItem[];
  totalNonFoodInventoryValue: number;
  totalNonFoodInventoryPercentageValue: number;
}


export interface InventoryValuePayload {
  inventoryValue: number;

  foodInventoryValue: number;
  foodInventoryPercentage: number;

  nonFoodInventoryValue: number;
  nonFoodInventoryPercentage: number;

  commodityInventoryValue: number;
  commodityInventoryPercentage: number;

  nonCommodityInventoryValue: number;
  nonCommodityInventoryPercentage: number;

  foodInventoryDetails: FoodInventoryDetail[];
  nonFoodInventoryDetails: NonFoodInventoryDetail[];

  messageText: string;
}

export interface InventoryValueApiResponse {
  PayLoad: InventoryValuePayload;
}

export interface ItemFilters{
  filterType: "overallScore" | "participationScore" | "wastePercentage" | "wasteCost" | "revenue";
  showTopPerformers:boolean;
  selectedCategories:number[];
  storageCategories: number[];
  selectedDSValues:number[];
  selectedSSValues:number[];
  searchTerm: string;
}

export interface IUser {
    UserId: string;
    UserGuid: string;
    Name: string;
    UserName: string;
    EmailVerified: boolean;
    FirstName: string;
    LastName: string;
    Email: string;
    Roles: string[];
    RolesPermissions: IPermission[];
    GroupGuid?: string;
    GroupName?: string;
}

export interface IPermission {
    moduleName: string;
    moduleId: string;
    path?: string;
    displayOrder?: number;
    resources: IResources[];
    functions: IFunctions[];
}
export interface IFunctions {
    description: string;
    functionId: string;
    resourceGuid: string;
    resourceName: string;
    scopes: string[];
    type: string;
}

export interface IResources {
    resourceName: string;
    resourceGuid: string;
    resourceType: string | null;
    scopes: Scope[];
    resources?: IResources[];
    type?: string;
    fieldResource?: IFieldResources[];
    sectionResources?: ISectionResources[];
}

export interface IFieldResources {
    resourceName: string;
    resourceGuid: string;
    type?: string;
    scopes: Scope[];
}

export interface ISectionResources {
    resourceName: string;
    resourceGuid: string;
    type?: string;
    scopes: Scope[];
    fieldResources?: IFieldResources[];
}

export type Scope = 'Edit' | 'Delete' | 'View' | 'Add';
/**
 * NXT-80220 — Revenue per MEQ details. Built on the client from the existing Revenue and MEQs
 * responses (no new API, "uses existing data only"): see utility/revenuePerMeq.ts. The status id
 * would come from the API once Revenue per MEQ has a benchmark endpoint.
 */
export interface RevenuePerMeqPayload {
  totalStudentMealSales: number;
  totalStudentMealReimbursement: number;
  adult: number;
  totalAlaCarte: number;
  totalOther: number;
  totalRevenue: number;
  totalMeqs: number;
  /** Revenue per MEQ benchmark in dollars; 0 = not configured */
  benchmark: number;
  /** 1 achieved, 2 not achieved, 3 not configured (BENCHMARKS_STATUS) */
  benchmarkStatusId: number;
}
