import { parse, format } from "date-fns";
import { KPI } from "../types";
import { KPI_FORMATTERS } from "./kpiFormatStrategies";

export const formatCurrency = (value?: number) =>
  value?.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) ?? "0.00";

export const currencyFormate = (value: number) => {
  const formatted = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-$${formatted}` : `$${formatted}`;
};

const defaultFormatter = (value: number, kpi: KPI) => {
  if (kpi?.unitText === "Percentage") {
    return `${Math.round(value)}%`;
  }

  if (kpi?.unitText === "Currency") {
    return currencyFormate(value);
  }

  return value.toLocaleString("en-US");
};

export const formatKPIValue = (
  value: number | string | null | undefined,
  kpi: KPI,
): string => {
  if (value === null || value === undefined) {
    return "—";
  }

  const numValue = typeof value === "string" ? parseFloat(value) : value;
  if (!Number.isFinite(numValue)) {
    return "—";
  }

  const formatter = KPI_FORMATTERS[kpi?.benchmarkId];

  if (formatter) {
    return formatter(numValue);
  }

  return defaultFormatter(numValue, kpi);
};

export const formatLabelIfDashDate = (label?: string): string => {
  if (!label) return "";

  // Expect input like "Jan-01-2024" (MMM-dd-yyyy). Parse and return a human-friendly format.
  const parsed = parse(label, "MMM-dd-yyyy", new Date());
  if (isNaN(parsed.getTime())) {
    return label;
  }

  return format(parsed, "dd MMM yyyy");
};

export const toPercent = (value: number | undefined): string => {
  const safeValue = value ?? 0;
  return `${safeValue}%`;
};

export const formatCurrencyWithParentheses = (
  value: number | undefined,
): string => {
  const safeValue = value ?? 0;
  const absValue = Math.abs(safeValue);
  const formatted = absValue.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safeValue < 0 ? `($${formatted})` : `$${formatted}`;
};
