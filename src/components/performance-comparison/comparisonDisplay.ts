import { currencyFormate } from "../../utility/helper";
import type {
  ComparisonClassification,
  ComparisonRow,
  ComparisonSideAttainment,
  ComparisonSideRow,
} from "./comparisonMapper";
import type { KpiComparisonUnitText } from "./comparisonTypes";

/**
 * Performance Comparison display rules (NXT-77208 / NXT-77210, prototype spec §8, §12).
 * Wording and formatting only: every classification, target status, Needs Attention flag and
 * count comes from the KpiComparison API through comparisonMapper. Nothing here compares values.
 */

export const NO_DATA_TEXT = "No Data";
export const DASH = "—";

// ─── Values ────────────────────────────────────────────────────────────────

const formatNumber = (value: number, maxFractionDigits = 2) =>
  value.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: maxFractionDigits });

/** One value in its KPI unit. 0 is a real value; null is handled by the caller (No Data / no target). */
export const formatComparisonValue = (value: number, unit: KpiComparisonUnitText): string => {
  if (unit === "Currency") return currencyFormate(value);
  if (unit === "Percentage") return `${formatNumber(value)}%`;
  return formatNumber(value);
};

/** Sign from the number at the shown precision; a value that rounds to zero gets no sign. */
const signOf = (value: number, fractionDigits: number) => {
  if (Number(Math.abs(value).toFixed(fractionDigits)) === 0) return "";
  return value > 0 ? "+" : "-";
};

const formatFixed = (value: number, fractionDigits: number) =>
  value.toLocaleString("en-US", { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits });

/**
 * Change column text (NXT-77210), straight from the API's `changePercentage` and `change`:
 * - Currency: "-100.0% (-$735.60)" (app currency formatter).
 * - Number: "-100.0% (-335.00)".
 * - Percentage: relative change only, "+17.0%".
 * No `change` or no `changePercentage` from the API: null (shown as a dash). The API sends a null
 * `changePercentage` for No Data KPIs, including a zero starting value (NXT-79250); never "0.0%".
 */
export const formatChange = (row: Pick<ComparisonRow, "change" | "changePercentage" | "unit">): string | null => {
  const { change, unit } = row;
  if (change === null || change === undefined) return null;
  if (row.changePercentage === null || row.changePercentage === undefined) return null;
  const percentage = row.changePercentage;
  const percentText = `${signOf(percentage, 1)}${formatFixed(Math.abs(percentage), 1)}%`;
  if (unit === "Percentage") return percentText;
  const amount = unit === "Currency" ? currencyFormate(Math.abs(change)) : formatFixed(Math.abs(change), 2);
  return `${percentText} (${signOf(change, 2)}${amount})`;
};

/** Second line of a side's value cell: "Target $1.00", "Target —", or for Informational KPIs "Context …" / "No target". */
export const formatTargetLine = (side: ComparisonSideRow, unit: KpiComparisonUnitText, isInformational: boolean): string => {
  if (side.benchmark === null || side.benchmark === undefined) return isInformational ? "No target" : `Target ${DASH}`;
  return `${isInformational ? "Context" : "Target"} ${formatComparisonValue(side.benchmark, unit)}`;
};

// ─── Classification and target status ──────────────────────────────────────

export type ComparisonTone = "favorable" | "unfavorable" | "neutral";
export type ChangeDirection = "up" | "down" | "flat";

export interface ClassificationDisplay {
  label: string;
  /** null = No Data (gray, no icon). */
  tone: ComparisonTone | null;
  /** Arrow for Improved/Declined (follows the change's sign) and Comparable (flat); null otherwise. */
  direction: ChangeDirection | null;
}

const CLASSIFICATION_TONE: Record<ComparisonClassification, ComparisonTone> = {
  Improved: "favorable",
  Declined: "unfavorable",
  Comparable: "neutral",
  Informational: "neutral",
};

/**
 * Badge for the API's performance status. Improved/Declined arrows follow the change's sign and
 * take their colour from the classification, so a decrease can be Improved on lower-is-better KPIs.
 */
export const getClassificationDisplay = (row: Pick<ComparisonRow, "classification" | "change">): ClassificationDisplay => {
  const { classification, change } = row;
  if (!classification) return { label: NO_DATA_TEXT, tone: null, direction: null };
  if (classification === "Informational") return { label: "Informational", tone: "neutral", direction: null };
  if (classification === "Comparable") return { label: "Comparable", tone: "neutral", direction: "flat" };
  const direction: ChangeDirection = (change ?? 0) > 0 ? "up" : (change ?? 0) < 0 ? "down" : "flat";
  return { label: classification, tone: CLASSIFICATION_TONE[classification], direction };
};

export type TargetStatusTone = "met" | "notMet" | "none";

export interface TargetStatusDisplay {
  text: string;
  tone: TargetStatusTone;
}

/** One side's target status. Informational KPIs are never Met/Not Met; a missing benchmark or no data is never a missed target. */
export const getTargetStatusDisplay = (
  side: Pick<ComparisonSideRow, "targetStatus" | "hasData">,
  isInformational: boolean,
): TargetStatusDisplay => {
  if (isInformational) return { text: "Not evaluated", tone: "none" };
  if (side.targetStatus === "Met") return { text: "Met", tone: "met" };
  if (side.targetStatus === "NotMet") return { text: "Not Met", tone: "notMet" };
  return { text: side.hasData ? "No target" : NO_DATA_TEXT, tone: "none" };
};

// ─── Side names ────────────────────────────────────────────────────────────

export interface SideNameSource {
  label: string;
  siteLabel: string;
  timeframeLabel: string;
}

/**
 * Compact side names: the part of each generated label that differs. Only timeframes differ →
 * timeframe; only sites differ → site; both differ or identical → full labels.
 */
export const getSideShortNames = (left: SideNameSource, right: SideNameSource): [string, string] => {
  const timeframesDiffer = left.timeframeLabel !== right.timeframeLabel;
  const sitesDiffer = left.siteLabel !== right.siteLabel;
  if (timeframesDiffer && !sitesDiffer) return [left.timeframeLabel, right.timeframeLabel];
  if (sitesDiffer && !timeframesDiffer) return [left.siteLabel, right.siteLabel];
  return [left.label, right.label];
};

// ─── Summary ───────────────────────────────────────────────────────────────

/** "14 KPIs compared", "1 KPI compared". */
export const getKpisComparedText = (count: number): string => `${count} ${count === 1 ? "KPI" : "KPIs"} compared`;

/** After the counts sentence (NXT-77208, NXT-79250): "2 with no data." */
export const getNoDataText = (count: number): string => `${count} with no data.`;

export const NO_ATTAINMENT_TEXT = "No KPIs with data and a target";

export interface AttainmentText {
  /** Bold part: "8 of 13". */
  count: string;
  rest: string;
  /** API percentage, whole percent: "62%". */
  percent: string;
}

/** "8 of 13 KPIs meeting target · 62%" in parts; null when no KPI in scope has data and a target on the side. */
export const getAttainmentText = ({ meetingTarget, kpisWithTarget, percentage }: ComparisonSideAttainment): AttainmentText | null => {
  if (!kpisWithTarget) return null;
  return {
    count: `${meetingTarget} of ${kpisWithTarget}`,
    rest: `${kpisWithTarget === 1 ? "KPI" : "KPIs"} meeting target`,
    percent: `${Math.round(percentage)}%`,
  };
};
