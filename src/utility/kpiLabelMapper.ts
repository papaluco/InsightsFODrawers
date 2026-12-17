/**
 * Centralized mapping from backend/API KPI labels to display labels.
 * This ensures consistent UI label rendering across all screens.
 */

const KPI_LABEL_MAPPING: Record<string, string> = {
  "Inventory Value": "Inv. Value",
  "Inventory Turnover Rate": "Turnover",
  "Physical Inventory Discrepancy": "Inv. Discr.",
  "A La Carte": "A La Carte",
  "Reimbursables": "Reimbursement",
};

const KPI_PANEL_DISPLAY_NAMES: Record<string, string> = {
  "MPLH": "Meals Per Labor Hour",
  "PNA": "Paid Not Applied",
  "ENP": "Eligible Not Participating",
};

/**
 * Maps a backend KPI label to its display label.
 * If no mapping exists, returns the original label unchanged.
 */
export const getKpiDisplayLabel = (label: string | undefined): string => {
  if (!label) return "";
  return KPI_LABEL_MAPPING[label] ?? label;
};

/**
 * Check if a KPI label has a custom display mapping.
 */
export const hasKpiDisplayMapping = (label: string | undefined): boolean => {
  if (!label) return false;
  return label in KPI_LABEL_MAPPING;
};

/**
 * Maps a backend KPI label to its full display name for detail panels.
 * Used where longer, more descriptive names are appropriate.
 * If no mapping exists, falls back to getKpiDisplayLabel().
 */
export const getKpiPanelDisplayName = (label: string | undefined): string => {
  if (!label) return "";
  return KPI_PANEL_DISPLAY_NAMES[label] ?? getKpiDisplayLabel(label);
};
