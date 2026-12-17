import { BenchmarkItem, KPIFieldDescriptor } from "../types";

export * from "./kpiConstants";
export * from "./reportConstants";
export * from "./apiConstants";
export * from "./systemMessages";
export * from "./themeConstants";

export const APP_NAME = "K12 Nutrition Dashboard";

export const DATE_FORMATS = {
  DISPLAY: "MMM d, yyyy",
  API: "yyyy-MM-dd",
  TIMESTAMP: "yyyy-MM-dd HH:mm:ss",
};

export const APP_NAMES = {
  SCHOOL_CAFE: "schoolcafe",
  PRIMERO_EDGE: "primeroedge",
};

export const ROLES = {
  DIRECTOR: "director",
  MANAGER: "manager",
} as const;

export const TIMEFRAMES = {
  PRIOR_DAY: "prior-day",
  DAY: "day",
  WEEK: "week",
  LAST_WEEK: "last-week",
  MONTH: "month",
  LAST_MONTH: "last-month",
  YEAR: "year",
  PRIOR_YEAR: "prior-year",
  ALL_YEARS: "all-years",
  CUSTOM: "custom",
} as const;

export const KPI_UNITS = {
  PERCENTAGE: "%",
  CURRENCY: "$",
  NUMBER: "#",
} as const;

export const MEAL_TYPES = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  SNACK: "Snack",
  SUPPER: "Supper",
} as const;

export const KPI_TYPES = {
  ECODIS: "Eco Dis",
  MEALS: "Meals",
  WASTE: "Waste",
  REVENUE: "Revenue",
  REVENUE_PER_MEQ: "Revenue per MEQ", // NXT-80220
  SUPPER: "Supper",
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  SNACK: "Snack",
  MEQS: "MEQs",
  INVENTORY: "Inventory Value",
  INVENTORY_TURNOVER_RATE: "Inventory Turnover Rate",
  PHYSICAL_INVENTORY_DISCREPANCY: "Physical Inventory Discrepancy",
  MPLH: "MPLH",
  PNA: "PNA",
  ENP: "ENP",
  A_LA_CARTE: "A La Carte",
  REIMBURSABLES: "Reimbursement",
} as const;

export const ERROR_MESSAGES = {
  NETWORK: "Network error. Please check your connection.",
  UNAUTHORIZED: "You are not authorized to perform this action.",
  NOT_FOUND: "The requested resource was not found.",
  SERVER: "An unexpected server error occurred.",
  VALIDATION: "Please check your input and try again.",
};

export const BENCHMARKS = {
  PARTICIPATION: {
    BREAKFAST: 35,
    LUNCH: 75,
    SNACK: 25,
  },
  WASTE: {
    MAX: 5,
  },
  COST: {
    BREAKFAST: 2.5,
    LUNCH: 3.75,
    SNACK: 1.0,
  },
};

export const STORAGE_KEYS = {
  AUTH_TOKEN: "auth_token",
  USER_PREFERENCES: "user_preferences",
  CACHED_PROFILE: "cached_profile",
  DARK_MODE: "dark_mode",
};

export const fieldNameMap: Record<string, string> = {
  revenue: "Revenue",
  supper: "Supper",
  breakfast: "Breakfast",
  lunch: "Lunch",
  mplh: "MPLH",
  snack: "Snack",
  waste: "Waste",
  meals: "Meals",
  ecoDis: "Eco Dis",
  meQs: "MEQs",
  inventory: "Inventory Value",
  inventoryTurnoverRate: "Inventory Turnover Rate",
  physicalInventoryDiscrepancy: "Physical Inventory Discrepancy",
  pna: "PNA",
  enp: "ENP",
  aLaCarte: "A La Carte",
  reimbursables: "Reimbursement",
};

export const benchmarkFieldMap: Record<number, keyof BenchmarkItem> = {
  1: "revenue",
  2: "supper",
  3: "breakfast",
  4: "lunch",
  5: "mplh",
  6: "snack",
  7: "waste",
  8: "meals",
  9: "meQs",
  10: "ecoDis",
  12: "inventoryTurnoverRate",
  13: "physicalInventoryDiscrepancy",
  14: "pna",
  15: "enp",
  16: "aLaCarte",
  17: "reimbursables",
};

export const KPI_MAP: Record<string, string> = {
  "1": "Revenue",
  "2": "Meals",
  "3": "Breakfast %",
  "4": "Lunch %",
  "5": "Supper %",
  "6": "Snack %",
  "7": "Eco Dis %",
  "8": "Waste $",
  "9": "MEQs",
};

export const nameMapping: { [key: string]: string } = {
  Lunch: "lunch",
  Breakfast: "breakfast",
  Snack: "snack",
  Supper: "supper",
  Revenue: "revenue",
  "Eco Dis": "ecoDis",
  Waste: "waste",
  Meals: "meals",
  MEQs: "meQs",
};

// Used for the dashboard-wide report, which covers every active KPI
export const DEFAULT_PROMPT_TYPE_CODE = "insights";

export const EXTENDED_KPI_AI_FIELDS: Record<string, KPIFieldDescriptor[]> = {
  5: [
    { key: "mplh", source: "value" },
    { key: "mplhBenchmark", source: "benchmark" },
  ],
  11: [{ key: "inventoryValue", source: "value" }],
  12: [
    { key: "inventoryTurnoverRate", source: "value" },
    { key: "inventoryTurnoverRateBenchmark", source: "benchmark" },
  ],
  13: [
    {
      key: "physicalInventoryDiscrepancyPercentageOfTotalInv",
      source: "custom",
    },
    {
      key: "physicalInventoryDiscrepancyBenchmarkPercentage",
      source: "custom",
    },
    {
      key: "physicalInventoryTotalNetDiscrepancy",
      source: "custom",
    },
    {
      key: "physicalInventoryTotalInventoryValue",
      source: "custom",
    },
    {
      key: "physicalInventoryTotalNetDiscrepancyByBenchmarkValue",
      source: "custom",
    },
  ],
  14: [
    { key: "pna", source: "value" },
    { key: "pnaBenchmark", source: "benchmark" },
  ],
  15: [
    { key: "enp", source: "value" },
    { key: "enpBenchmark", source: "benchmark" },
  ],
  16: [
    { key: "alaCarte", source: "value" },
    {
      key: "alaCarteBenchmark",
      source: "benchmark",
    },
  ],
  17: [
    { key: "reimbursables", source: "value" },
    { key: "reimbursablesBenchmark", source: "benchmark" },
  ],
};

export const EXTENDED_KPI_AI_FIELDS_WITH_DEFAULTS = {
  inventoryValue: 0,
  inventoryTurnoverRate: "",
  inventoryTurnoverRateBenchmark: "",
  physicalInventoryDiscrepancyPercentageOfTotalInv: 0,
  physicalInventoryDiscrepancyBenchmarkPercentage: 0,
  physicalInventoryTotalNetDiscrepancy: 0,
  physicalInventoryTotalInventoryValue: 0,
  physicalInventoryTotalNetDiscrepancyByBenchmarkValue: 0,
};

export const benchmarKUpdatesConstants = {
  Insert_AND_Update: "Insert and Update",
  Bulk_Update: "Bulk Update",
};

export const SC_PE = {
  SC: "SC",
  PE: "PE",
};

// RBAC resource names; GUIDs differ per environment, so resources are matched by name
export const RBAC_RESOURCE_NAMES = {
  BENCHMARK_CONFIGURATION: "Benchmark Configuration",
  MENU_ANALYSIS: "Menu Analysis",
  /** Insights > Insights Dashboard > Performance Comparison (Subpage, View only) — NXT-77203 */
  PERFORMANCE_COMPARISON: "Performance Comparison",
} as const;

export const RBAC_RESOURCE_TYPES = {
  SUBPAGE: "Subpage",
  ACTION: "Action",
} as const;

export const FEATURE_NAMES = {
  INVENTORY_BENCHMARK_ID: 11,
  TREND_INVENTORY_RATE_BENCHMARK_ID: 12,
  PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID: 13,
  BENCHMARK_HISTORY_ID: 0,
  MPLH_BENCHMARK_ID: 5,
  WASTE_BENCHMARK_ID: 7,
  PNA_BENCHMARK_ID: 14,
  ENP_BENCHMARK_ID: 15,
  A_LA_CARTE_BENCHMARK_ID: 16,
  REIMBURSABLES_BENCHMARK_ID: 17,
};
