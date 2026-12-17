// PROTOTYPE STAND-IN for production src/lib/api.ts (the real file is the HTTP data layer and is not in
// the handover). Same export names; every function resolves to the fake fixtures in fixtures/fakeBackend.ts.
// Do NOT copy this file back into the production repo.
/* eslint-disable @typescript-eslint/no-unused-vars */
import { fake } from '../fixtures/fakeBackend';

type Args = unknown[];

// ── Dashboard bootstrap ────────────────────────────────────────────────────────
export const getInsightsUserProfile = (..._a: Args) => fake.userProfile();
export const fetchDateFilterOptions = (..._a: Args) => fake.dateFilters();
export const getUserBenchmarkPreferences = (..._a: Args) => fake.kpis();
export const getKPIs = (..._a: Args) => fake.kpis();
export const getSites = (..._a: Args) => fake.sites();
export const fetchSiteTypes = (..._a: Args) => fake.sites().then((s) => s.siteTypeList);
export const getGlobalFeatures = async (..._a: Args) => [];
export const getAISettings = async (..._a: Args) => ({
  regionId: 9001, insightsAI: true, enableWorkspaceInsights: true, enableInsightsReports: true, digitizeAI: false,
});
export const logOut = async (..._a: Args) => undefined;
export const getRecipes = async (..._a: Args) => [];
export const getRecipeConfigData = async (..._a: Args) => ({});

// ── KPI details (district + site scope) ───────────────────────────────────────
export const getRevenueInfo = (..._a: Args) => fake.revenue();
export const getRevenueADPMultiSelect = (..._a: Args) => fake.revenue();
export const getMeqInfo = (..._a: Args) => fake.meqs();
export const getMeqMultiSelect = (..._a: Args) => fake.meqs();
export const getMealDetails = (..._a: Args) => fake.meals();
export const getMealsMultiSelect = (..._a: Args) => fake.meals();
export const getMealsADP = (..._a: Args) => fake.mealsADP();
export const getMealsADPMultiSelect = (..._a: Args) => fake.mealsADP();
export const getMealsADPDetails = (..._a: Args) => fake.mealParticipation();
export const getMealsADPMultiSelectDetails = (..._a: Args) => fake.mealParticipation();
export const getEcoDis = (..._a: Args) => fake.ecoDis();
export const getEcoDisMultiSelect = (..._a: Args) => fake.ecoDis();
export const getEcoDisSchoolEligibility = (..._a: Args) => fake.ecoDisSchools();
export const getEcoDisDetailsMultiSelectSchoolEligibility = (..._a: Args) => fake.ecoDisSchools();
export const getWasteInfo = (..._a: Args) => fake.waste();
export const getWasteMultiSelect = (..._a: Args) => fake.waste();
export const getInventoryInfo = (..._a: Args) => fake.inventoryValue();
export const getInventoryMultiSelect = (..._a: Args) => fake.inventoryValue();
export const getInventoryRateInfo = (..._a: Args) => fake.inventoryTurnover();
export const getMultiSelectInventoryRateInfo = (..._a: Args) => fake.inventoryTurnover();
export const getPhysicalInventoryDiscrepancy = (..._a: Args) => fake.physicalInventory();
export const getMultiSelectPhysicalInventoryDiscrepancy = (..._a: Args) => fake.physicalInventory();

// ── Trend chart ───────────────────────────────────────────────────────────────
export const getPerformanceTrends = (..._a: Args) => fake.trend();
export const getPerformanceTrendsByInterval = (..._a: Args) => fake.trend();
export const getPerformanceTrendsMultiSelect = (..._a: Args) => fake.trend();
export const getPerformanceTrendsMultiSelectByInterval = (..._a: Args) => fake.trend();
export const getPerformanceTrendsInventoryValues = (..._a: Args) => fake.inventoryTrend();
export const getPerformanceTrendsInventoryTurnover = (..._a: Args) => fake.inventoryTrend();
export const getPerformanceTrendsInventoryPhysicalDispensary = (..._a: Args) => fake.inventoryTrend();

// ── Schoolie / AI ─────────────────────────────────────────────────────────────
const CANNED_AI_HTML = '<p>This is a prototype response. Schoolie is not connected to a model.</p>';
export const getAiReport = async (..._a: Args) => CANNED_AI_HTML;
export const runAiPromptByCode = async (..._a: Args) => CANNED_AI_HTML;
export const runAiPromptConfig = async (..._a: Args) => CANNED_AI_HTML;

// ── Benchmark configuration (modal; saving is simulated) ──────────────────────
export const updateKPIBatch = async (..._a: Args) => true;
export const getBenchmarkAcademicYears = async (..._a: Args) => [];
export const getBenchmarkAutoFillData = async (..._a: Args) => [];
export const getBenchMarkHistory = async (..._a: Args) => [];
export const saveBenchMarks = async (..._a: Args) => true;
export const saveBenchMarksHistory = async (..._a: Args) => true;
