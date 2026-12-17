import { format } from "date-fns";
import { KPI_TYPES } from "../../constants";
import type { ComparisonKpiName } from "./comparisonKpis";
import type { ComparisonRow, ComparisonSideRow, ComparisonTargetStatus } from "./comparisonMapper";
import { formatComparisonValue } from "./comparisonDisplay";
import { getPeriodLengthNotice, ResolvedComparisonTimeframe } from "./comparisonTimeframes";

/**
 * Performance description for the KPI Comparison table (NXT-77210).
 *
 * Ported from the prototype (bolt/InsightsFODrawers
 * src/features/performanceComparison/engine/descriptions.ts, NXT-77217 §5.9): same sentences,
 * decision matrix and subjects. Adapted only for the data source — every fact (classification,
 * Met / Not Met per side, change, relative change, lower-is-better) comes from the
 * KpiComparison API; nothing is classified or evaluated here. Values and targets use the same
 * formatter as the table cells so the sentence always matches the row.
 *
 * Returned without the "<Classification> — " prefix, because the table shows the
 * classification as a badge next to it (prototype `descriptionBody`).
 */

/** Prototype kpiDefinitions `descriptionSubject`. */
const DESCRIPTION_SUBJECT: Record<ComparisonKpiName, string> = {
  [KPI_TYPES.BREAKFAST]: "Breakfast participation",
  [KPI_TYPES.LUNCH]: "Lunch participation",
  [KPI_TYPES.SNACK]: "Snack participation",
  [KPI_TYPES.SUPPER]: "Supper participation",
  [KPI_TYPES.MEALS]: "Meals",
  [KPI_TYPES.MEQS]: "MEQs",
  [KPI_TYPES.ECODIS]: "Eco Dis",
  [KPI_TYPES.PNA]: "PNA",
  [KPI_TYPES.ENP]: "ENP",
  [KPI_TYPES.MPLH]: "MPLH",
  [KPI_TYPES.REVENUE]: "Revenue",
  [KPI_TYPES.A_LA_CARTE]: "A La Carte sales",
  [KPI_TYPES.REIMBURSABLES]: "Reimbursement",
  [KPI_TYPES.WASTE]: "Waste",
  [KPI_TYPES.INVENTORY]: "Inventory value",
  [KPI_TYPES.INVENTORY_TURNOVER_RATE]: "Inventory turnover",
  [KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY]: "Physical inventory discrepancy",
};

/** Prototype `aggregation: 'sum'` KPIs: the only ones that get the partial-period note. */
const SUM_KPIS = new Set<ComparisonKpiName>([
  KPI_TYPES.MEALS,
  KPI_TYPES.MEQS,
  KPI_TYPES.REVENUE,
  KPI_TYPES.A_LA_CARTE,
  KPI_TYPES.REIMBURSABLES,
  KPI_TYPES.WASTE,
]);

export interface DescriptionSide {
  /** Generated label, e.g. "All Sites · This Month". */
  label: string;
  timeframe: ResolvedComparisonTimeframe;
}

type TargetTransition = "MetToMet" | "NotMetToMet" | "MetToNotMet" | "NotMetToNotMet";
type DirectionalClassification = "Improved" | "Declined" | "Comparable";
type TargetOutcome = "meets" | "doesNotMeet" | "remainsOutside";

interface MatrixRow {
  comparablePhrase?: string;
  connective: "and" | "but";
  outcome: TargetOutcome;
}

/** Prototype DECISION_MATRIX (spec §5.9): "and" when the target outcome agrees with the change, "but" when it contrasts. */
const DECISION_MATRIX: Record<DirectionalClassification, Record<TargetTransition, MatrixRow>> = {
  Improved: {
    NotMetToMet: { connective: "and", outcome: "meets" },
    NotMetToNotMet: { connective: "but", outcome: "remainsOutside" },
    MetToMet: { connective: "and", outcome: "meets" },
    MetToNotMet: { connective: "but", outcome: "doesNotMeet" },
  },
  Declined: {
    MetToNotMet: { connective: "and", outcome: "doesNotMeet" },
    MetToMet: { connective: "but", outcome: "meets" },
    NotMetToNotMet: { connective: "and", outcome: "remainsOutside" },
    NotMetToMet: { connective: "but", outcome: "meets" },
  },
  Comparable: {
    MetToMet: { comparablePhrase: "remained relatively stable", connective: "and", outcome: "meets" },
    NotMetToNotMet: { comparablePhrase: "remained relatively stable", connective: "and", outcome: "doesNotMeet" },
    NotMetToMet: { comparablePhrase: "changed by less than the materiality threshold", connective: "but", outcome: "meets" },
    MetToNotMet: { comparablePhrase: "changed by less than the materiality threshold", connective: "and", outcome: "doesNotMeet" },
  },
};

/** API target statuses for both sides; null when either side has no evaluated target. */
const getTargetTransition = (left: ComparisonTargetStatus, right: ComparisonTargetStatus): TargetTransition | null =>
  left === "NotAvailable" || right === "NotAvailable" ? null : (`${left}To${right}` as TargetTransition);

const roundForComparison = (value: number) => Math.round(value * 1e4) / 1e4;

/** Prototype formatPoints: one decimal, two only when one would round a non-zero change to 0. */
const formatPoints = (magnitude: number): string => {
  const fmt = (decimals: number) =>
    Number(magnitude.toFixed(decimals)).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: decimals });
  const oneDecimal = fmt(1);
  return oneDecimal === "0" && magnitude > 0 ? fmt(2) : oneDecimal;
};

/** Prototype formatPercent (1 dp) for the relative change, which the API sends in percent units. */
const formatRelativePercent = (percent: number): string =>
  `${Math.abs(percent).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

const value = (row: ComparisonRow, n: number) => formatComparisonValue(n, row.unit);

/** "increased by 2 percentage points", "decreased by $500", "increased by $4,000 (4.0%)". */
const describeChange = (row: ComparisonRow, includeRelativePercent: boolean): string => {
  const delta = row.change ?? 0;
  const magnitude = Math.abs(delta);

  // Percentage KPIs change in percentage points (prototype materiality 'percentagePoints').
  if (row.unit === "Percentage") {
    const points = formatPoints(magnitude);
    if (points === "0") return "did not change";
    return `${delta > 0 ? "increased" : "decreased"} by ${points} percentage point${points === "1" ? "" : "s"}`;
  }

  const amount = value(row, magnitude);
  if (amount === value(row, 0)) return "did not change";
  const percent =
    includeRelativePercent && row.changePercentage !== null && row.changePercentage !== undefined
      ? ` (${formatRelativePercent(row.changePercentage)})`
      : "";
  return `${delta > 0 ? "increased" : "decreased"} by ${amount}${percent}`;
};

/** "below" for higher-is-better KPIs, "above" for lower-is-better (API isLowerBetter). */
const outsideWord = (row: ComparisonRow) => (row.isLowerBetter ? "above" : "below");

const describeOutcome = (outcome: TargetOutcome, row: ComparisonRow, targetText: string, possessive: "the" | "its"): string => {
  switch (outcome) {
    case "meets":
      return `meets ${possessive} ${targetText} target`;
    case "doesNotMeet":
      return `is ${outsideWord(row)} ${possessive} ${targetText} target`;
    case "remainsOutside":
      return `remains ${outsideWord(row)} ${possessive} ${targetText} target`;
  }
};

/** "; High Schools · SY 2025–26 is below its 65% target" — names the right side when its own target matters. */
const describeRightTargetByLabel = (row: ComparisonRow, right: DescriptionSide): string => {
  const side = row.right;
  if (side.benchmark === null || side.targetStatus === "NotAvailable") return "";
  const outcome: TargetOutcome = side.targetStatus === "Met" ? "meets" : "doesNotMeet";
  return `; ${right.label} ${describeOutcome(outcome, row, value(row, side.benchmark), "its")}`;
};

const describeNoData = (row: ComparisonRow, subject: string, left: DescriptionSide, right: DescriptionSide): string => {
  const missing = Array.from(
    new Set(
      [
        [row.left, left],
        [row.right, right],
      ]
        .filter(([sideRow]) => !(sideRow as ComparisonSideRow).hasData)
        .map(([, side]) => (side as DescriptionSide).label),
    ),
  );
  return missing.length > 0
    ? `${subject} could not be compared because data is unavailable for ${missing.join(" and ")}.`
    : `${subject} could not be compared because data is unavailable.`;
};

/** Informational KPIs state the values only (no classification, no target status). */
const describeInformational = (row: ComparisonRow, subject: string): string => {
  const from = value(row, row.left.actual as number);
  const to = value(row, row.right.actual as number);
  const suffix =
    row.kpi === KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY && row.unit === "Percentage" ? " of total inventory value" : "";

  if (from === to) return `${subject} remained at ${from}${suffix}.`;
  if (row.kpi === KPI_TYPES.INVENTORY) {
    const verb = (row.change ?? 0) > 0 ? "increased" : "decreased";
    return `${subject} ${verb} from ${from} to ${to}, a change of ${value(row, row.change ?? 0)}.`;
  }
  return `${subject} changed from ${from} to ${to}${suffix}.`;
};

const describeDirectional = (
  row: ComparisonRow,
  classification: DirectionalClassification,
  subject: string,
  right: DescriptionSide,
): string => {
  const transition = getTargetTransition(row.left.targetStatus, row.right.targetStatus);
  const rightTarget = row.right.benchmark;

  // No transition (a side lacks a target): omit target commentary.
  if (!transition || rightTarget === null) {
    const change = classification === "Comparable" ? "remained relatively stable" : describeChange(row, true);
    return `${subject} ${change}.`;
  }

  const matrixRow = DECISION_MATRIX[classification][transition];
  const targetText = value(row, rightTarget);

  // Comparable with a status change while the targets differ: the change may come from the
  // target itself, so state the actual change and name the side with its own target.
  const leftTarget = row.left.benchmark;
  const targetsDiffer = leftTarget !== null && roundForComparison(leftTarget) !== roundForComparison(rightTarget);
  const statusChanged = transition === "NotMetToMet" || transition === "MetToNotMet";
  if (classification === "Comparable" && targetsDiffer && statusChanged) {
    return `${subject} ${describeChange(row, false)}${describeRightTargetByLabel(row, right)}.`;
  }

  const change = matrixRow.comparablePhrase ?? describeChange(row, false);
  return `${subject} ${change} ${matrixRow.connective} ${describeOutcome(matrixRow.outcome, row, targetText, "the")}.`;
};

/** "High Schools · SY 2025–26 includes data through April 16, 2026." — sum KPIs only, when the period lengths differ. */
const buildPartialNote = (row: ComparisonRow, left: DescriptionSide, right: DescriptionSide): string | null => {
  if (!SUM_KPIS.has(row.kpi) || getPeriodLengthNotice(left.timeframe, right.timeframe) === null) return null;
  const partialSide = [right, left].find((side) => side.timeframe.isPartial && side.timeframe.throughDate);
  if (!partialSide?.timeframe.throughDate) return null;
  return `${partialSide.label} includes data through ${format(partialSide.timeframe.throughDate, "MMMM d, yyyy")}.`;
};

/**
 * The row's description (prototype `descriptionBody`): main sentence plus the partial-period
 * note when it's material.
 */
export const buildPerformanceDescription = (row: ComparisonRow, left: DescriptionSide, right: DescriptionSide): string => {
  const subject = DESCRIPTION_SUBJECT[row.kpi] ?? row.name;
  let main: string;
  if (!row.classification || !row.left.hasData || !row.right.hasData) {
    main = describeNoData(row, subject, left, right);
  } else if (row.classification === "Informational") {
    main = describeInformational(row, subject);
  } else {
    main = describeDirectional(row, row.classification, subject, right);
  }
  const partialNote = buildPartialNote(row, left, right);
  return partialNote ? `${main} ${partialNote}` : main;
};
