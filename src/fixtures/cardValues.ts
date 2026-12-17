import { ACHIEVED, NOT_ACHIEVED, NOT_CONFIGURED } from "./_common";

/**
 * What each dashboard card receives from DashboardKpiCards: `value`, `expectedBenchmark`, `status`.
 * In production these come from store selectors (useDashboardData: getAggregatedKPIValue /
 * getExpectedBenchmarkVal / getBenchmarkStatus). `status` is omitted when the backend sent none → neutral card.
 * Keyed by KPI name (KPI_TYPES values).
 */
export interface CardValue { value: number | string; expectedBenchmark: number; status?: number }
export type CardValues = Record<string, CardValue>;

const mk = (value: number | string, expectedBenchmark: number, status?: number): CardValue => ({ value, expectedBenchmark, status });

export const cardValuesFavorable: CardValues = {
  Revenue: mk(650813.5, 600000, ACHIEVED),
  Breakfast: mk(38.2, 35, ACHIEVED),
  Lunch: mk(78.1, 75, ACHIEVED),
  Snack: mk(26.4, 25, ACHIEVED),
  Supper: mk(14.2, 10, ACHIEVED),
  Waste: mk(4210.5, 5000, ACHIEVED),
  Meals: mk(152000, 140000, ACHIEVED),
  MEQs: mk(159865.06, 150000, ACHIEVED),
  "Eco Dis": mk(48.5, 45, ACHIEVED),
  "Inventory Value": mk(412350.8, 0),                 // no benchmark/status → neutral card
  "Inventory Turnover Rate": mk("11.4", 10, ACHIEVED), // value is a string for this KPI
  "Physical Inventory Discrepancy": mk(0.14, 2, ACHIEVED),
  MPLH: mk(19.04, 18, ACHIEVED),
  PNA: mk(7.1, 10, ACHIEVED),
  ENP: mk(29.5, 35, ACHIEVED),
  "A La Carte": mk(77610.75, 70000, ACHIEVED),
  Reimbursement: mk(107451.1, 100000, ACHIEVED),
};

export const cardValuesUnfavorable: CardValues = {
  Revenue: mk(650813.5, 720000, NOT_ACHIEVED),
  Breakfast: mk(31.0, 35, NOT_ACHIEVED),
  Lunch: mk(68.2, 75, NOT_ACHIEVED),
  Snack: mk(18.4, 25, NOT_ACHIEVED),
  Supper: mk(6.2, 10, NOT_ACHIEVED),
  Waste: mk(4210.5, 3000, NOT_ACHIEVED),
  Meals: mk(152000, 170000, NOT_ACHIEVED),
  MEQs: mk(159865.06, 175000, NOT_ACHIEVED),
  "Eco Dis": mk(48.5, 55, NOT_ACHIEVED),
  "Inventory Value": mk(412350.8, 0),
  "Inventory Turnover Rate": mk("11.4", 14, NOT_ACHIEVED),
  "Physical Inventory Discrepancy": mk(1.03, 0.1, NOT_ACHIEVED),
  MPLH: mk(19.04, 24, NOT_ACHIEVED),
  PNA: mk(7.1, 5, NOT_ACHIEVED),
  ENP: mk(29.5, 20, NOT_ACHIEVED),
  "A La Carte": mk(77610.75, 90000, NOT_ACHIEVED),
  Reimbursement: mk(107451.1, 125000, NOT_ACHIEVED),
};

/** No benchmark configured: status 3 (NOT_CONFIGURED) or absent; expectedBenchmark 0. */
export const cardValuesNotConfigured: CardValues = Object.fromEntries(
  Object.entries(cardValuesFavorable).map(([k, v]) => [k, mk(v.value, 0, NOT_CONFIGURED)]),
);

/** Per-KPI error text (store `kpiErrors[kpi.name]`) renders the red AlertCircle / "—" card. Wording invented. */
export const kpiErrors: Record<string, string> = { Revenue: "Unable to load Revenue" };

/** No-data: DashboardKpiCards shows the skeleton while loading and <InsightsEmptyState variant="no-data"|"no-permission"/> when no card is visible. */
export const cardValuesNoData: CardValues = {};
