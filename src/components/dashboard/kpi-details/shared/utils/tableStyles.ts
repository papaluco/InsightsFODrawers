/** Shared table tokens for the KPI detail drawers, matching MPLH / PNA. */
export interface KpiTableStyles {
  border: string;
  headerBg: string;
  textMuted: string;
  textBody: string;
  divide: string;
  rowHover: string;
  aggregateRow: string;
  sectionHeading: string;
}

export const KPI_TABLE_TH =
  "h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap";

export const KPI_TABLE_TD = "px-4 py-3 text-sm";

export function getKpiTableStyles(darkMode: boolean): KpiTableStyles {
  return {
    border: darkMode ? "border-gray-700" : "border-gray-200",
    headerBg: darkMode ? "bg-gray-800" : "bg-gray-100",
    textMuted: darkMode ? "text-gray-400" : "text-gray-500",
    textBody: darkMode ? "text-gray-200" : "text-gray-800",
    divide: darkMode ? "divide-gray-700" : "divide-gray-200",
    rowHover: darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50",
    aggregateRow: darkMode ? "bg-gray-700/50" : "bg-gray-50",
    sectionHeading: darkMode ? "text-gray-200" : "text-gray-700",
  };
}
