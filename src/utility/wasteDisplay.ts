import type { ExceptionDetails, WasteMetrics } from "../types";

/**
 * The Waste API echoes the isWasteBenchmarkPercentage it was called with (from
 * DateFilter's insightsSettings); when true, benchmark and difference are in %.
 */
export const isWasteInPercent = (metrics?: WasteMetrics | ExceptionDetails | null): boolean =>
  !!metrics && "isWasteBenchmarkPercentage" in metrics && metrics.isWasteBenchmarkPercentage === true;

/** Actual Waste in the same unit as its benchmark */
export const getWasteActual = (metrics?: WasteMetrics | null): number | undefined =>
  isWasteInPercent(metrics) ? metrics?.totalWastePercentage : metrics?.totalWasteValueDecimal;
