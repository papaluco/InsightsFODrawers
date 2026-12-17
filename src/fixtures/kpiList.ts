import type { KPI } from "../types";
import { KPI_METRIC_INFO } from "../constants/kpiConstants";

// KPI names are the KPI_TYPES values; benchmarkIds come from src/constants/kpiRegistry.ts.
// `benchmarkDescription` here is the legacy client copy KPI_METRIC_INFO[benchmarkId]; the production
// API field of the same name was not observable from this repo (see HANDOVER.md).
const defs: Array<[number, string, string]> = [
  [1, "Revenue", "Currency"],
  [18, "Revenue per MEQ", "Currency"], // NXT-80220
  [2, "Supper", "Percentage"],
  [3, "Breakfast", "Percentage"],
  [4, "Lunch", "Percentage"],
  [5, "MPLH", "Number"],
  [6, "Snack", "Percentage"],
  [7, "Waste", "Currency"],
  [8, "Meals", "Number"],
  [9, "MEQs", "Number"],
  [10, "Eco Dis", "Percentage"],
  [11, "Inventory Value", "Currency"],
  [12, "Inventory Turnover Rate", "Number"],
  [13, "Physical Inventory Discrepancy", "Percentage"],
  [14, "PNA", "Percentage"],
  [15, "ENP", "Percentage"],
  [16, "A La Carte", "Currency"],
  [17, "Reimbursement", "Currency"],
];
// unitText values are INFERRED from src/components/dashboard/kpi-cards/formatStrategies.ts (Percentage | Currency | Number);
// the real strings per KPI come from the API.
export const kpiList: KPI[] = defs.map(([benchmarkId, name, unitText], i) => ({
  preferenceId: `fake-pref-${benchmarkId}`,
  name,
  benchmarkDescription: KPI_METRIC_INFO[benchmarkId],
  unitText,
  benchmarkId,
  goal: name === "Revenue per MEQ" ? 8.92 : 0, // NXT-80220 configured benchmark ($ per MEQ)
  isActive: true,
  displayOrder: i + 1,
  userId: 5001,
  isFeatureEnabled: true,
  isBenchmarkConfigRequired: true,
}));
