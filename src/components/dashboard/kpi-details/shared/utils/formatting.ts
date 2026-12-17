/**
 * Pure TypeScript formatting utilities - framework agnostic
 * Reusable across all KPI detail pages (MPLH, ENP, PNA)
 */

export function formatInteger(value: number | undefined): string {
  return Number(value ?? 0).toLocaleString("en-US");
}

export function formatDecimal(
  value: number | undefined,
  fractionDigits: number = 2
): string {
  return Number(value ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatPercentage(value: number | undefined): string {
  return `${Number(value ?? 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function formatCurrency(value: number | undefined): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value ?? 0));
}
