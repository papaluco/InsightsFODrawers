export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    LOGOUT: "/auth/logout",
    REFRESH: "/auth/refresh",
  },
  USERS: "/users",
  SCHOOLS: "/schools",
  KPIS: "/kpis",
  METRICS: "/metrics",
  INVENTORY_TURNOVER_RATE: {
    REGION: "api/InventoryTurnoverRate/Region/",
    SITE: "api/InventoryTurnoverRate/Site/",
    MULTI_SELECT: "api/InventoryTurnoverRate/MultiSelect",
    PERFORMANCE_TREND: "api/PerformanceTrend/InventoryTurnoverRate",
  },
  PHYSICAL_INVENTORY_DISCREPANCY: {
    REGION: "api/PhysicalInventoryDiscrepancy/Region",
    SITE: "api/PhysicalInventoryDiscrepancy/Site/",
    MULTI_SELECT: "api/PhysicalInventoryDiscrepancy/MultiSelect",
    PERFORMANCE_TREND_REGION:
      "api/PerformanceTrend/PhysicalInventoryDiscrepancy/Region",
    PERFORMANCE_TREND_MULTI:
      "api/PerformanceTrend/PhysicalInventoryDiscrepancy/MultiSelect",
  },
  MPLH: {
    REGION: "api/MPLH/Region",
    SITE: "api/MPLH/Site",
    MULTI_SELECT: "api/MPLH/MultiSelect",
    DETAIL: "api/MPLH/Detail",
  },
  SCHOOL_PERFORMANCE: {
    LIST: "api/SchoolPerformance",
    V2: "api/SchoolPerformance/V2",
    MULTI_SELECT: "api/SchoolPerformance/MultiSelect",
    V2_MULTI_SELECT: "api/SchoolPerformance/V2/MultiSelect",
  },
  BENCHMARK_HISTORY_V1: "api/Benchmark/History/Search",
  BENCHMARK_HISTORY_V2: "api/Benchmark/V2/History/Search",
  PNA: {
    REGION: "api/PNA/Region",
    SITE: "api/PNA/Site",
    MULTI_SELECT: "api/PNA/MultiSelect",
    DETAIL: "api/PNA/Detail",
  },
  ENP: {
    REGION: "api/ENP/Region",
    SITE: "api/ENP/Site",
    MULTI_SELECT: "api/ENP/MultiSelect",
    DETAIL: "api/ENP/Detail",
  },
  ALACARTE: {
    REGION: "api/AlaCarte/Region",
    SITE: "api/AlaCarte/Site",
    MULTI_SELECT: "api/AlaCarte/MultiSelect",
    DETAIL: "api/AlaCarte/Detail",
  },
  REIMBURSABLES: {
    REGION: "api/Reimbursables/Region",
    SITE: "api/Reimbursables/Site",
    MULTI_SELECT: "api/Reimbursables/MultiSelect",
    DETAIL: "api/Reimbursables/Detail",
  },
  INSIGHTS_PREFERENCE: {
    SELECT: "api/InsightsPreference/Select",
    SAVE: "api/InsightsPreference/Save",
  },
  INSIGHTS_SETTING: {
    SELECT: "api/InsightsSetting/Select",
    SAVE: "api/InsightsSetting/Save",
  },
  PERFORMANCE_COMPARISON: {
    // Both comparison sides (source = left, target = right) in one request (NXT-77208 / NXT-77210)
    KPI_COMPARISON: "api/PerformanceComparison/KpiComparison",
    // One KPI's site-level results for both sides (NXT-77212)
    SITE_DRIVERS: "api/PerformanceComparison/SiteDrivers",
    // One KPI's aligned trend points for both sides (NXT-77211; path confirmed from Swagger)
    PERFORMANCE_TREND: "api/PerformanceComparison/KpiPerformanceTrend",
  },
  AI_INSIGHTS: {
    // Workspace Performance Summary (Schoolie recap) for a date range and site scope
    AI_SUMMARY_MULTI_SELECT: "api/AIInsights/AISummary/MultiSelect",
  },
  REPORTS: {
    MODULES: "api/Resource/GetReportModules",
    DATA_SOURCES: "api/CustomReport/GetDataSourcesAsync",
    CUSTOM_REPORTS: "api/CustomReport/GetCustomReportsAsync",
    MVR_CUSTOM_REPORTS: "api/CustomReport/GetMVRCustomReportsAsync",
    PBI_REPORTS: "api/CustomReport/GetPBIReportsAsync",
    DATA_QUERY: "api/DataQuery/GetDataAsync",
    CUSTOM_REPORT_BY_ID: "api/CustomReport/GetByIdAsync",
    MVR_REPORT_BY_ID: "api/CustomReport/GetMVRCustomReportByIdAsync",
    PBI_REPORT_BY_ID: "api/CustomReport/GetPBIReportByIdAsync",
    DISTRIBUTE_NOW: "api/CustomReport/DistributeCustomReport",
    EMAIL_NOW: "api/CustomReport/EmailCustomReport",
    CREATE_FAVORITE: "api/CustomReport/CreateCustomReportFavoriteAsync",
    DELETE_FAVORITE: "api/CustomReport/DeleteCustomReportFavoriteAsync",
    RECENT_RUNS: "api/CustomReport/RecentRunReports",
    SEARCH_USERS: "api/Users/SearchUsersByRegionIdAsync",
    REPORT_FORMAT_TYPES: "api/CustomReport/ReportFormatTypes",
    REGION_USERS: "api/Users/GetRegionUsers",
    REGION_ROLES: "api/Roles/GetRoleWithAssociatedModulesAsync",
    CUSTOM_VIEW_BY_ID: "api/CustomView/GetById",
  },
};

export const ENVIRONMENT =
  import.meta.env.VITE_REACT_APP_APIM_ENVIRONMENT || "development";
export const SUBSCRIPTION_KEY =
  import.meta.env.VITE_REACT_APP_APIM_SUBSCRIPTION_KEY || "";
export const BASE_URL = import.meta.env.VITE_REACT_APP_BASE_API_URL || "";
export const USERMANAGEMENT_URL =
  import.meta.env.VITE_REACT_USERMANAGEMENT_API_URL || "";
export const ADMINISTRATION_URL =
  import.meta.env.VITE_REACT_ADMINISTRATION_API_URL || "";
export const POS_URL = import.meta.env.VITE_REACT_POS_API_URL || "";
export const ACCOUNTMANAGEMENT_URL =
  import.meta.env.VITE_REACT_ACCOUNTMANAGEMENT_API_URL || "";
export const INVENTORY_URL =
  import.meta.env.VITE_REACT_INVENTORY_API_URL || "";
export const ELIGIBILITY_URL =
  import.meta.env.VITE_REACT_ELIGIBILITY_API_URL || "";
export const ITEMMANAGEMENT_URL =
  import.meta.env.VITE_REACT_ITEMMANAGEMENT_API_URL || "";
export const MENUPLANNING_URL =
  import.meta.env.VITE_REACT_MENUPLANNING_API_URL || "";
export const DIGITIZE_BASE_URL = import.meta.env.VITE_DIGITIZE_API_URL || "";
// SchoolCafe insights service for the current environment; sent as insightsApiUrl
// by RunPrompt for every user (SchoolCafe and PrimeroEdge alike).
export const SCHOOLCAFE_INSIGHTS_API_URL =
  import.meta.env.VITE_SCHOOLCAFE_INSIGHTS_API_URL || "";
