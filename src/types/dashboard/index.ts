// ===============================
// Base Domain Model
// ===============================
export interface BaseMplh {
  actualHour: number;
  breakfastMeals: number;
  lunchMeals: number;
  snackMeals: number;
  summerBreakfastMeals: number;
  summerLunchMeals: number;
  supperMeals: number;
  ffvpMeals: number;
  mkmpMeals: number;
  adultMeals: number;
  alaCarteSaleAmount: number;
  totalMealEquivalent: number;
  benchmark: number;
  mplh: number;
  benchmarkStatusId: number;
}

// ===============================
// Site Model
// ===============================
export interface MplhSite extends BaseMplh {
  siteId: number;
  siteName: string;
}

// ===============================
// Meal Equivalent (DTO from API)
// ===============================
export interface MplhMealEquivalentDTO {
  mealType: string;
  mealEquivalent: string; // comes as string from API
}

// ===============================
// (Optional) Normalized Domain Type
// ===============================
export interface MplhMealEquivalent {
  mealType: string;
  mealEquivalent: number;
}

// ===============================
// Meal Equivalent Conversion Factors
// ===============================
export interface MplhMealEquivalentFactors {
  breakfastMealEquivalents: number;
  lunchMealEquivalents: number;
  snackMealEquivalents: number;
  adultBreakfastMealEquivalents: number;
  adultLunchMealEquivalents: number;
  adultSnackMealEquivalents: number;
  supperMealEquivalents?: number;
  adultSupperMealEquivalents?: number;
  alacarteMealEquivalents: number;
}

// ===============================
// API Responses
// ===============================

// Region / Aggregate Response (wrapped like PnaRegionResponse and EnpRegionResponse)
export interface MplhRegionResponse {
  mplhRegion: BaseMplh;
  mplhMealEquivalentList?: MplhMealEquivalentDTO[];
}

// Site Response
export interface MplhSiteResponse {
  mplhSiteList: MplhSite[];
  mplhMealEquivalentList: MplhMealEquivalentDTO[];
}

// Multi-select Response (same as region)
export type MplhMultiSelectResponse = MplhRegionResponse;

// ===============================
// Params
// ===============================
export type BaseMplhParams = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
};

export type MplhParams = BaseMplhParams & {
  siteId?: number; // if present → site API
};

export type MultiSelectMplhReq = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
};

// ===============================
// Type Guards (for UI safety)
// ===============================
export function isMplhSiteResponse(
  res: MplhRegionResponse | MplhSiteResponse
): res is MplhSiteResponse {
  return "mplhSiteList" in res;
}

export interface BasePna {
  pnaStudent: number;
  totalStudent: number;
  pnaPercentage: number;
  benchmarkPercentage: number;
  benchmarkStatusId: number;
}

export interface PnaSite extends BasePna {
  siteId: number;
  siteName: string;
}

export interface PnaRegionResponse {
  pnaRegion: BasePna;
}

export interface PnaSiteResponse {
  pnaSiteList: PnaSite[];
}

export type PnaMultiSelectResponse = PnaRegionResponse;

export type BasePnaParams = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
};

export type PnaParams = BasePnaParams & {
  siteId?: number;
};

export type MultiSelectPnaReq = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
};

export interface PnaDetailRequest {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  isNeedsAttention?: boolean;
  searchSchoolText?: string;
  pageSize?: number;
  pageNumber?: number;
}

// ===============================
// PNA Details (unified district + site response)
// ===============================
export interface PnaDetailSite {
  siteId: number;
  schoolName: string;
  enrolled: number;
  pnaCount: number;
  pnaPercentage: number;
  benchmarkPercentage: number;
  differencePercentage: number;
  benchmarkStatusId: number;
}

export interface PnaDetailsSiteSummary {
  totalStudent: number;
  pnaStudent: number;
  pnaPercentage: number;
  benchmarkPercentage: number;
  differencePercentage: number;
}

export interface PnaDetailsResponse {
  actualPNAPercentage: number;
  benchmarkPercentage: number;
  differencePercentage: number;
  totalRecords: number;
  benchmarkStatusId: number;
  sitePage: {
    sites: PnaDetailSite[];
    siteSummary: PnaDetailsSiteSummary;
  };
}

// ===============================
// MPLH Details (unified district + site response)
// ===============================
export interface MplhDetailSite {
  siteId: number;
  siteName: string;
  breakfastMeals: number;
  lunchMeals: number;
  snackMeals: number;
  supperMeals?: number;
  adultBreakfastMeals?: number;
  adultLunchMeals?: number;
  adultSnackMeals?: number;
  adultSupperMeals?: number;
  alaCarteSaleAmount: number;
  others?: number;
  totalMealEquivalent: number;
  actualHour: number;
  mplh: number | null;
  benchmark: number | null;
  benchmarkDifference: number | null;
  benchmarkStatusId: number;
  isNeedsAttention?: boolean;
}

// ===============================
// MPLH Site Type Summary (Meal Type / Site Type Breakdown)
// ===============================
export interface MplhSiteTypeSummaryRow {
  siteType: string;
  actualHour: number;
  breakfastMeals: number;
  lunchMeals: number;
  snackMeals: number;
  supperMeals?: number;
  adultBreakfastMeals: number;
  adultLunchMeals: number;
  adultSnackMeals: number;
  adultSupperMeals: number;
  alaCarteSaleAmount: number;
  others?: number;
  totalMealEquivalent: number;
  mplh: number;
  benchmark: number;
  difference: number;
  benchmarkStatusId?: number;
}

export interface MplhDetailsSiteSummary {
  mplh: number;
  benchmark: number;
  difference: number;
  totalMealEquivalent: number;
  actualHour: number;
}

export interface MplhDetailsResponse {
  mplh: number;
  benchmark: number | null;
  difference: number | null;
  benchmarkStatusId: number;
  isNeedsAttention?: boolean;
  totalRecords?: number;
  sites: MplhDetailSite[];
  mplhMealEquivalentList?: MplhMealEquivalentDTO[];
  mealEquivalentFactors?: MplhMealEquivalentFactors;
  siteTypeSummaryList?: MplhSiteTypeSummaryRow[];
  siteTypeSummaryTotal?: MplhSiteTypeSummaryRow;
  sitePage?: {
    sites: MplhDetailSite[];
    siteSummary?: MplhDetailsSiteSummary;
  };
}

export interface MplhDetailRequest {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  isNeedsAttention?: boolean;
  searchSchoolText?: string;
  pageSize?: number;
  pageNumber?: number;
}

// ===============================
// ENP (Excess Non-Program Meals)
// ===============================
export interface BaseEnp {
  totalEnrollment: number;
  enpCount: number;
  enpPercentage: number;
  benchmarkPercentage: number;
  benchmarkStatusId: number;
}

export interface EnpSite extends BaseEnp {
  siteId: number;
  schoolName: string;
}

export interface EnpRegionResponse {
  enpRegion: BaseEnp;
}

export interface EnpSiteResponse {
  enpSiteList: EnpSite[];
}

export type EnpMultiSelectResponse = EnpRegionResponse;

export interface EnpMealTypeRow {
  mealTypeId: number;
  mealType: string;
  freeParticipationCount: number;
  freeParticipationPercentage: number;
  reducedParticipationCount: number;
  reducedParticipationPercentage: number;
  totalParticipationCount: number;
  totalParticipationPercentage: number;
  freeEligibleCount: number;
  freeEligiblePercentage: number;
  reducedEligibleCount: number;
  reducedEligiblePercentage: number;
  totalEligibleCount: number;
  totalEligiblePercentage: number;
  freeNonParticipationCount: number;
  freeNonParticipationPercentage: number;
  reducedNonParticipationCount: number;
  reducedNonParticipationPercentage: number;
  totalNonParticipationCount: number;
  totalNonParticipationPercentage: number;
}

export interface EnpDetailSite {
  siteId: number;
  schoolName: string;
  enrollment: number;
  avgEnrollment?: number;
  freeReducedEnrollment?: number;
  enpCount: number;
  enpPercentage: number;
  benchmarkPercentage: number;
  differencePercentage: number;
  benchmarkStatusId: number;
  servingDays?: number;
  isNeedsAttention?: boolean;
}

export interface EnpDetailsResponse {
  totalEnrollment: number;
  enpCount: number;
  enpPercentage: number;
  actualENPPercentage: number;
  avgEnrollment: number;
  avgFreeReducedEnrollment?: number;
  benchmarkPercentage: number;
  differencePercentage?: number;
  servingDays?: number;
  totalRecords?: number;
  benchmarkStatusId: number;
  mealTypeDetails?: EnpMealTypeRow[];
  mealTypeTotal?: EnpMealTypeRow;
  sitePage?: {
    sites: EnpDetailSite[];
  };
}

export type EnpParams = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteId?: number;
};

export type MultiSelectEnpReq = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
};

export interface EnpDetailRequest {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  isNeedsAttention?: boolean;
  searchSchoolText?: string;
  pageSize?: number;
  pageNumber?: number;
}

// ===============================
// A La Carte Domain Model
// ===============================
export interface BaseAlaCarte {
  studentBreakfastItemsAlaCarte: number;
  studentLunchItemsAlaCarte: number;
  studentSnackItemsAlaCarte: number;
  studentSupperItemsAlaCarte: number;
  studentSecondMeal: number;
  adultItems: number;
  totalAlaCarte: number;
  benchmark: number;
  servingDays: number;
  benchmarkStatusId: number;
  alaCarteDifference: number;
  alaCarteDifferencePercentage: number;
}

export interface AlaCarteSite extends BaseAlaCarte {
  siteId: number;
  siteName: string;
}

export interface AlaCarteRegionResponse {
  alacarteRegion: BaseAlaCarte;
}

export type AlaCarteSiteResponse = AlaCarteSite;

export type AlaCarteMultiSelectResponse = AlaCarteRegionResponse;

export type AlaCarteParams = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteId?: number;
};

export type MultiSelectAlaCarteReq = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
};

export interface AlaCarteDetailRequest {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  isNeedsAttention?: boolean;
  searchSchoolText?: string;
  pageSize?: number;
  pageNumber?: number;
}

// ===============================
// Reimbursables Domain Model
// ===============================
export interface BaseReimbursables {
  studentReimbursableFree: number;
  studentReimbursableReduced: number;
  studentReimbursablePaid: number;
  totalStudentReimbursable: number;
  benchmark: number;
  servingDays: number;
  benchmarkStatusId: number;
  reimbursablesDifference: number;
  reimbursablesDifferencePercentage: number;
}

export interface ReimbursablesSite extends BaseReimbursables {
  siteId: number;
  siteName: string;
}

export interface ReimbursablesRegionResponse {
  reimbursablesRegion: BaseReimbursables;
}

export type ReimbursablesSiteResponse = ReimbursablesSite;

export type ReimbursablesMultiSelectResponse = ReimbursablesRegionResponse;

export type ReimbursablesParams = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteId?: number;
};

export type MultiSelectReimbursablesReq = {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
};

export interface ReimbursablesDetailRequest {
  startDate: string;
  endDate: string;
  regionId: number;
  userId: number;
  siteIdList: number[];
  siteTypeIdList: number[];
  sortColumn?: string;
  sortOrder?: "asc" | "desc";
  isNeedsAttention?: boolean;
  searchSchoolText?: string;
  pageSize?: number;
  pageNumber?: number;
}
