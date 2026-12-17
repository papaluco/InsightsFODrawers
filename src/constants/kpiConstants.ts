import { ExtendedKPIColumnKey, KPIMetricInfo } from "../types";

export const KPI_METRIC_INFO: KPIMetricInfo = {
  1: `Revenue includes reimbursable meals, non-reimbursable meal sales, a la carte sales, taxes, and other income.
  Total revenue is calculated as the sum of Meals, A la Carte, and Other`,
  2: "Percentage of enrolled students participating in the CACFP Supper Program.  ADP% is calculated by dividing average daily percentage (ADP) by average daily attendance (ADA).",
  3: "Percentage of enrolled students participating in the Breakfast Program. ADP% is calculated by dividing average daily percentage (ADP) by average daily attendance (ADA).",
  4: "Percentage of enrolled students participating in the Lunch Program. ADP% is calculated by dividing average daily percentage (ADP) by average daily attendance (ADA).",
  5: `<strong>Meals Per Labor Hour:</strong> MPLH measures operational efficiency by comparing meal equivalents (MEQs) to actual labor hours.
Meals Per Labor Hour = Equivalent Meals ÷ Actual Labor Hours.`,
  6: "Percentage of enrolled students participating in the Afterschool Snack Program (ASP). ADP% is calculated by dividing average daily percentage (ADP) by average daily attendance (ADA).",
  7: `Waste measures the amount and financial value of food produced but not served or returned to stock. Actual waste is calculated from recorded waste portions and their associated portion costs and is compared with expected waste to identify the difference in waste performance.`,
  8: `Daily number of meals served across all programs.`,
  9: "Total meal equivalents including reimbursable meals and a la carte sales.",
  10: "Percentage of students who are economically disadvantaged (free/reduced vs paid).",
  11: `Helps you understand how much of your nutrition program's funds are tied up in the existing inventory.
By monitoring value trends, you can spot over purchasing or items sitting too long in storage.`,
  12: `This metric helps you understand how efficiently your schools are using and replenishing their food inventory. A higher turnover rate means items are being used more quickly, indicating well-aligned purchasing, production, and menu planning. A lower rate may signal overstocking, slow-moving items, or excess waste.

By monitoring this metric, you can identify schools or inventory categories where stock levels are too high or items are not being used as planned. Regularly tracking turnover helps reduce waste, optimize purchasing frequency, and ensure fresh food for students while maintaining budget efficiency.`,
  13: `Physical Inventory Discrepancy represents the difference between the inventory quantity and value expected by the system and what is physically counted at the school during inventory counts.

This metric helps school districts evaluate how accurately inventory is being tracked and identify potential issues such as waste, spoilage, unrecorded usage, data entry errors, theft, or timing differences between transactions and physical counts.

Benchmark Guidance: A low discrepancy percentage (for example, <= 1% of total inventory value) is generally considered an indicator of strong inventory management. Values above the benchmark may suggest increased waste, unrecorded transactions, or process gaps and should be reviewed to determine root causes.`,
  14: `<strong>Paid Not Applied (PNA)</strong>: Calculated as (Count of students where Eligibility = Paid AND Reason = Default) ÷ Total relevant
  student population × 100. 
  PNA represents the percentage of students who are identified as 'Paid' status but do not actually have a meal application or direct certification on file.
  Essentially, it tracks how many students are defaulting to the ‘Paid’ category simply because the district has no data to place them in the Free or Reduced-price categories.`,
  15: `<strong>Eligible Not Participating (ENP)</strong>: ENP is the percentage of students who are officially certified for Free or Reduced-price meals but choose not to eat the school meal on a given day.
  These are students whose paperwork is complete and approved, yet they are still bringing lunch from home or skipping the meal entirely. `,
  16: `<strong>A La Carte</strong>: Total number of a la carte items sold separately from meal components. Tracks non-meal category purchases.`,
  17: `<strong>Reimbursement</strong>: Total count of reimbursement meals served, including CACFP and other federally reimbursement meal components.`,
  // NXT-80220
  18: `Revenue per MEQ measures the average revenue earned for each meal equivalent served.
  Revenue per MEQ = Total Revenue ÷ Total MEQs.
  <strong>Setting your benchmark:</strong> The Institute of Child Nutrition recommends that Revenue per MEQ meet or exceed the current federal free lunch reimbursement rate. Below that rate, the program earns less per meal than a free lunch reimburses.`,
};

export const SCHOOL_PERFORMANCE_GRID_SORTING_V2 = 'School Performance Grid Sorting V2';

export const KPI_LABELS = {
  ecoDis: { label: "Eco Dis", symbol: "%", type: "percentage" },
  breakfast: { label: "Breakfast", symbol: "%", type: "percentage" },
  lunch: { label: "Lunch", symbol: "%", type: "percentage" },
  snack: { label: "Snack", symbol: "%", type: "percentage" },
  supper: { label: "Supper", symbol: "%", type: "percentage" },
  revenue: { label: "Revenue", symbol: "$", type: "currency" },
  waste: { label: "Waste", symbol: "$", type: "currency" },
  meals: { label: "Meals", symbol: "#", type: "number" },
  meQs: { label: "MEQs", symbol: "#", type: "number" },
};

export const EXTENDED_KPI_CONFIG: Record<
  ExtendedKPIColumnKey,
  {
    label: string;
    symbol: string;
    type: string;
    allowDecimal?: boolean;
    validation?: {
      min?: number;
      max?: number;
      precision?: number;
    };
  }
> = {
  //This expected to grow as more extended KPIs are added
  inventoryTurnoverRate: {
    label: "Turnover",
    symbol: "#",
    type: "number",
  },
  physicalInventoryDiscrepancy: {
    label: "Inv. Discr.",
    symbol: "%",
    type: "percentage",
  },
  mplh: {
    label: "MPLH",
    symbol: "#",
    type: "number",
    allowDecimal: true,
    validation: {
      min: 0,
      max: 100,
      precision: 2,
    },
  },
  pna: { label: "PNA", symbol: "%", type: "percentage" },
  enp: { label: "ENP", symbol: "%", type: "percentage" },
  aLaCarte: {
    label: "A La Carte",
    symbol: "$",
    type: "currency",
  },
  reimbursables: {
    label: "Reimbursement",
    symbol: "$",
    type: "currency",
  },
};

export const ALL_KPI_CONFIG: Record<
  string,
  {
    label: string;
    symbol: string;
    type: string;
    allowDecimal?: boolean;
    validation?: {
      min?: number;
      max?: number;
      precision?: number;
    };
  }
> = {
  ...KPI_LABELS,
  ...EXTENDED_KPI_CONFIG,
};

// Waste follows the district setting (isWasteBenchmarkInPercentage): % with the 0-100 rules, otherwise the $ config unchanged
export const withWasteUnit = <T extends { symbol?: string; type?: string }>(key: string, config: T, isWastePercent: boolean): T =>
  key === "waste" && isWastePercent ? { ...config, symbol: "%", type: "percentage" } : config;

export const BENCHMARKS_STATUS = {
  ACHIEVED: 1,
  NOT_ACHIEVED: 2,
  NOT_CONFIGURED: 3,
};

export const BAR_COLORS = {
  INVENTORY: "#6b7280",
  BENCHMARK_ACHIEVED: "#22c55e",
  BENCHMARK_NOT_ACHIEVED: "#ef4444",
} as const;

/**
 * Explanatory paragraphs shown under the MEQs description in the drawer's About panel.
 * Shared with the PDF export so the two can never drift apart — `label` renders bold
 * inline ahead of `text` in both.
 */
export const MEQS_ABOUT_PARAGRAPHS: { label: string; text: string }[] = [
  {
    label: "How MEQs are calculated:",
    text:
      "Each meal category is converted to a common unit using its conversion factor — " +
      "reimbursable meal counts are multiplied by their factor, while non-reimbursable " +
      "sales are divided by the meal equivalent rate. The total is the sum of every category.",
  },
  {
    label: "Conversion factor:",
    text:
      "The meal equivalent rate is the current free lunch reimbursement rate plus the " +
      "current USDA Foods value.",
  },
];
