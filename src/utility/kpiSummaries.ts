/**
 * Summary sentences for the KPI overview headers.
 *
 * Each builder returns renderer-agnostic parts so one wording feeds both
 * KpiOverviewPanel (coloured spans below the cards) and the PDF export adapters
 * (IPDFTextPart runs under the overview grid). Callers pass their own `format`,
 * which keeps decimals and units identical on screen and in the PDF.
 */

/** `value` parts take the benchmark-status colour; `neutral` parts stay plain. */
export type KpiSummaryEmphasis = 'value' | 'neutral';

export interface IKpiSummaryPart {
  text: string;
  /** Absent for plain connective text. */
  emphasis?: KpiSummaryEmphasis;
  /** True to render a line break after this part */
  break?: boolean;
}

/** Shared by every builder below. */
interface IKpiSummaryBaseArgs {
  actual: number;
  benchmark: number;
  /** Whether a benchmark was returned — 0 is a real benchmark. Defaults to `benchmark > 0`
   *  for callers that cannot tell a missing benchmark from zero. */
  hasBenchmark?: boolean;
  format: (value: number) => string;
}

/** Builders whose copy names the scope ("this district" / "the district benchmark"). */
interface IScopedSummaryArgs extends IKpiSummaryBaseArgs {
  /** True when the drawer/export is scoped to the whole district. */
  isDistrictView: boolean;
}

const value = (text: string, withBreak = false): IKpiSummaryPart => ({ text, emphasis: 'value', break: withBreak });
const neutral = (text: string, withBreak = false): IKpiSummaryPart => ({ text, emphasis: 'neutral', break: withBreak });
const plain = (text: string, withBreak = false): IKpiSummaryPart => ({ text, break: withBreak });

// ─── Breakfast / Lunch / Snack / Supper ──────────────────────────────────────

export interface IMealParticipationSummaryArgs extends IKpiSummaryBaseArgs {
  /** Meal type driving the copy, e.g. "Breakfast" */
  mealType: string;
  /** Total meals served for the period (Participation Overview API) */
  meals?: number;
  /** Students in average daily attendance (Participation Overview API) */
  totalADA?: number;
  /** Serving days for the period (Participation Overview API) */
  servingDays?: number;
  /** Attendance factor percentage (Participation Overview API) */
  attendanceFactor?: number;
}

/** Returns null when the Participation Overview counts are unavailable. */
export const buildMealParticipationSummary = ({
  mealType,
  actual,
  benchmark,
  meals,
  totalADA,
  servingDays,
  attendanceFactor,
  format,
  hasBenchmark = benchmark > 0,
}: IMealParticipationSummaryArgs): IKpiSummaryPart[] | null => {
  if (meals == null || totalADA == null) return null;

  const difference = actual - benchmark;

  return [
    plain(`${mealType} participation is currently `),
    value(format(actual)),
    plain('. A total of '),
    neutral(meals.toLocaleString()),
    plain(' meals were served'),
    // Serving days and attendance factor are only named when the API reported them
    ...(servingDays != null
      ? [plain(' across '), neutral(servingDays.toLocaleString()), plain(' serving days')]
      : []),
    plain(', representing '),
    value(format(actual)),
    plain(' of the '),
    neutral(totalADA.toLocaleString()),
    plain(' students in average daily attendance.'),
    ...(attendanceFactor != null
      ? [plain(' The attendance factor is '), neutral(format(attendanceFactor)), plain('.')]
      : []),
    ...(hasBenchmark
      ? [
          plain(' Participation is '),
          value(format(Math.abs(difference))),
          plain(` ${difference >= 0 ? 'higher' : 'lower'} than the target of `),
          neutral(format(benchmark)),
          plain('.'),
        ]
      : [plain(' No benchmark is configured for this KPI.')]),
  ];
};

// ─── Paid Not Applied ────────────────────────────────────────────────────────

export interface IPnaSummaryArgs extends IScopedSummaryArgs {
  /** Signed gap as reported by the API — not re-derived, so it matches the cards. */
  difference: number;
}

export const buildPnaSummary = ({
  actual,
  benchmark,
  difference,
  isDistrictView,
  format,
}: IPnaSummaryArgs): IKpiSummaryPart[] => [
  plain('Currently, '),
  value(format(actual)),
  plain(` of students${isDistrictView ? '' : ' at this site'} are categorized as Paid by default, which is `),
  value(`${format(Math.abs(difference))} ${difference > 0 ? 'higher' : 'lower'}`),
  plain(` than the ${isDistrictView ? 'district ' : ''}benchmark of `),
  neutral(format(benchmark)),
  plain('.'),
];

// ─── Meals Per Labour Hour ───────────────────────────────────────────────────

export interface IMplhSummaryArgs extends IScopedSummaryArgs {
  difference: number;
}

export const buildMplhSummary = ({
  actual,
  benchmark,
  difference,
  isDistrictView,
  format,
}: IMplhSummaryArgs): IKpiSummaryPart[] => {
  if (difference === 0) {
    return [
      plain(`This ${isDistrictView ? 'district' : 'school'} produced `),
      value(format(actual)),
      plain(' meals for every hour worked, which is equal to the Benchmark of '),
      neutral(format(benchmark)),
      plain('.'),
    ];
  }

  const signedDifference = difference > 0
    ? `+${format(difference)}`
    : format(Math.abs(difference));

  return [
    plain(`This ${isDistrictView ? 'district' : 'school'} produced `),
    value(format(actual)),
    plain(' meals for every hour worked, which is '),
    value(signedDifference),
    plain(` ${difference > 0 ? 'higher' : 'lower'} than the Benchmark of `),
    neutral(format(benchmark)),
    plain('.'),
  ];
};

// ─── Economically Disadvantaged ──────────────────────────────────────────────

export interface IEcoDisSummaryArgs extends IKpiSummaryBaseArgs {
  /** Enrolled students, from the Eligibility Summary payload */
  totalEnrollment?: number;
  /** Free / Reduced eligible shares, from the same Eligibility Summary payload.
   *  Never the Eligibility by School grid — that breakdown is out of scope here. */
  freePercentage?: number;
  reducedPercentage?: number;
  /** Signed gap as the overview card shows it — not re-derived. */
  difference?: number;
}

/**
 * Assembles the narrative from values the Eco Dis Overview and Eligibility Summary
 * responses already return, so no KPI figure is recalculated client-side.
 */
export const buildEcoDisSummary = ({
  actual,
  benchmark,
  difference,
  totalEnrollment,
  freePercentage,
  reducedPercentage,
  format,
  hasBenchmark = benchmark > 0,
}: IEcoDisSummaryArgs): IKpiSummaryPart[] => {
  const gap = difference ?? actual - benchmark;

  return [
    // The eligibility shares come from the Eligibility Summary payload, which older
    // responses omit — the sentence then opens on the rate itself.
    ...(totalEnrollment != null && freePercentage != null && reducedPercentage != null
      ? [
          plain(`Of ${totalEnrollment.toLocaleString()} enrolled students, `),
          neutral(format(freePercentage)),
          plain(' are Free Eligible and '),
          neutral(format(reducedPercentage)),
          plain(' are Reduced Eligible, resulting in an Economically Disadvantaged rate of '),
        ]
      : [plain('The Economically Disadvantaged rate is ')]),
    value(format(actual)),
    ...(hasBenchmark
      ? [
          plain(', which is '),
          value(format(Math.abs(gap))),
          plain(` ${gap >= 0 ? 'higher' : 'lower'} than the benchmark of `),
          neutral(format(benchmark)),
          plain('.'),
        ]
      : [plain('. No benchmark is configured for this KPI.')]),
  ];
};

// ─── Meal Equivalents ────────────────────────────────────────────────────────

export interface IMeqsSummaryArgs extends IKpiSummaryBaseArgs {
  /** Signed gap as the overview card shows it — not re-derived. */
  difference?: number;
}

/**
 * Built from the Actual / Benchmark / Difference the MEQ Overview response already
 * returns and the cards already display — nothing here is recalculated.
 *
 * `format` should print the bare count: the sentence says "meal equivalents" itself,
 * so a " MEQ" suffix would read twice.
 */
export const buildMeqsSummary = ({
  actual,
  benchmark,
  difference,
  format,
  hasBenchmark = benchmark > 0,
}: IMeqsSummaryArgs): IKpiSummaryPart[] => {
  const gap = difference ?? actual - benchmark;

  return [
    plain('There were a total of '),
    value(format(actual)),
    plain(' meal equivalents'),
    ...(hasBenchmark
      ? [
          plain(', which is '),
          value(format(Math.abs(gap))),
          plain(` ${gap >= 0 ? 'higher' : 'lower'} than the benchmark of `),
          neutral(format(benchmark)),
          plain('.'),
        ]
      : [plain('. No benchmark is configured for this KPI.')]),
  ];
};

// ─── Meals ───────────────────────────────────────────────────────────────────

export interface IMealsSummaryArgs extends IKpiSummaryBaseArgs {
  /** Free / Reduced / Paid shares of the actual meals, as returned by the API */
  freePercentage: number;
  reducedPercentage: number;
  paidPercentage: number;
  /** Prints a percentage exactly as the API returns it */
  formatPercent: (value: number) => string;
}

/**
 * Built from the Meals detail response the drawer already holds — nothing is recalculated
 * except the gap the Difference card shows.
 */
export const buildMealsSummary = ({
  actual,
  benchmark,
  freePercentage,
  reducedPercentage,
  paidPercentage,
  format,
  formatPercent,
  hasBenchmark = benchmark > 0,
}: IMealsSummaryArgs): IKpiSummaryPart[] => {
  const gap = actual - benchmark;

  return [
    plain('A total of '),
    value(format(actual)),
    plain(' meals were served, with '),
    neutral(formatPercent(freePercentage)),
    plain(' served to Free students, '),
    neutral(formatPercent(reducedPercentage)),
    plain(' to Reduced students, and '),
    neutral(formatPercent(paidPercentage)),
    plain(' to Paid students.'),
    ...(hasBenchmark
      ? [
          plain(' Total meals were '),
          value(format(Math.abs(gap))),
          plain(` ${gap >= 0 ? 'higher' : 'lower'} than the benchmark of `),
          neutral(format(benchmark)),
          plain('.'),
        ]
      : [plain(' No benchmark is configured for this KPI.')]),
  ];
};

// ─── Physical Inventory Discrepancy ──────────────────────────────────────────

export interface IPhysicalInventoryDiscrepancySummaryArgs {
  /** All six figures come from the Inventory Discrepancy Overview cards */
  reconciledPhysicalInventories?: number;
  positiveDiscrepancy?: number;
  negativeDiscrepancy?: number;
  totalNetDiscrepancy?: number;
  netDiscrepancyPercentage?: number;
  totalAbsoluteDiscrepancy?: number;
  absoluteDiscrepancyPercentage?: number;
  totalInventoryValue?: number;
  formatCurrency: (value?: number) => string;
  formatPercent: (value?: number) => string;
}

export const buildPhysicalInventoryDiscrepancySummary = ({
  reconciledPhysicalInventories = 0,
  positiveDiscrepancy,
  negativeDiscrepancy,
  totalNetDiscrepancy,
  netDiscrepancyPercentage,
  totalAbsoluteDiscrepancy,
  absoluteDiscrepancyPercentage,
  totalInventoryValue,
  formatCurrency,
  formatPercent,
}: IPhysicalInventoryDiscrepancySummaryArgs): IKpiSummaryPart[] => [
  plain(`Across `),
  neutral(reconciledPhysicalInventories.toLocaleString()),
  plain(
    ` reconciled physical ${reconciledPhysicalInventories === 1 ? 'inventory' : 'inventories'}, positive discrepancies totaled `,
  ),
  neutral(formatCurrency(positiveDiscrepancy)),
  plain(' and negative discrepancies totaled '),
  neutral(formatCurrency(negativeDiscrepancy)),
  plain(', resulting in a net discrepancy of '),
  value(formatCurrency(totalNetDiscrepancy)),
  plain(' ('),
  value(formatPercent(netDiscrepancyPercentage)),
  plain(' of inventory value). Total absolute discrepancy was '),
  neutral(formatCurrency(totalAbsoluteDiscrepancy)),
  plain(' ('),
  neutral(formatPercent(absoluteDiscrepancyPercentage)),
  plain(' of inventory value), against a total inventory value of '),
  neutral(formatCurrency(totalInventoryValue)),
  plain('.'),
];

// ─── Revenue ─────────────────────────────────────────────────────────────────

export interface IRevenueSummaryArgs extends IKpiSummaryBaseArgs {
  /** Signed gap from the Revenue Overview response — not re-derived */
  difference: number;
  /** Section totals already shown in the drawer's Meals / ALC / Other tables */
  totalMeals?: number;
  totalAlaCarte?: number;
  totalOther?: number;
}

export const buildRevenueSummary = ({
  actual,
  benchmark,
  difference,
  totalMeals,
  totalAlaCarte,
  totalOther,
  format,
}: IRevenueSummaryArgs): IKpiSummaryPart[] => [
  plain('Total revenue is '),
  value(format(actual)),
  plain(', which is '),
  value(format(Math.abs(difference))),
  plain(` ${difference >= 0 ? 'higher' : 'lower'} than the expected revenue of `),
  neutral(format(benchmark)),
  plain('. Revenue includes '),
  neutral(format(totalMeals ?? 0)),
  plain(' from meals, '),
  neutral(format(totalAlaCarte ?? 0)),
  plain(' from a la carte sales, and '),
  neutral(format(totalOther ?? 0)),
  plain(' from other revenue.'),
];

// ─── Waste ───────────────────────────────────────────────────────────────────

export interface IWasteSummaryArgs {
  /** Production Overview figures, exactly as the table displays them. */
  producedPortions?: number;
  servedPortions?: number;
  returnedPortions?: number;
  wastePortions?: number;
  wastePercentage?: number;
  /** Waste Overview cards: actual, expected, and the signed gap from the API. */
  actualWaste?: number;
  expectedWaste?: number;
  difference?: number;
  /** District Waste setting: expected and difference are in % instead of $ */
  isPercent?: boolean;
  formatCurrency: (value?: number) => string;
  formatPercent: (value?: number) => string;
  formatCount: (value?: number) => string;
}

/**
 * Assembles the narrative from the values already returned and displayed — no waste
 * figure is recalculated here, so the sentence can never disagree with the cards or
 * the Production Breakdown table above it.
 */
export const buildWasteSummary = ({
  producedPortions,
  servedPortions,
  returnedPortions,
  wastePortions,
  wastePercentage,
  actualWaste,
  expectedWaste,
  difference,
  isPercent = false,
  formatCurrency,
  formatPercent,
  formatCount,
}: IWasteSummaryArgs): IKpiSummaryPart[] => {
  const formatWaste = isPercent ? formatPercent : formatCurrency;
  const comparison = [
    value(formatWaste(Math.abs(difference ?? 0))),
    plain(` ${(difference ?? 0) >= 0 ? 'higher' : 'lower'} than the expected waste of `),
    neutral(formatWaste(expectedWaste)),
    plain('.'),
  ];
  return [
    plain('A total of '),
    neutral(formatCount(producedPortions)),
    plain(' portions were produced, of which '),
    neutral(formatCount(servedPortions)),
    plain(' were served and '),
    neutral(formatCount(returnedPortions)),
    plain(' were returned to stock, resulting in '),
    value(formatCount(wastePortions)),
    plain(' wasted portions ('),
    value(formatPercent(wastePercentage)),
    // In % mode the waste rate above is the actual, so compare it directly
    ...(isPercent
      ? [plain(' of production), which is '), ...comparison]
      : [
          plain(' of production). The total value of wasted food was '),
          value(formatCurrency(actualWaste)),
          plain(', which is '),
          ...comparison,
        ]),
  ];
};

// ─── Inventory Turnover Rate ─────────────────────────────────────────────────

export interface IInventoryTurnoverSummaryArgs {
  /** Rate exactly as the Turnover Rate card renders it, e.g. "4.2" */
  turnoverRate: string;
  /** Target exactly as the Target Turnover Rate card renders it, e.g. "4.0" */
  targetTurnoverRate: string;
  /** Reporting period length from the KPI Overview API */
  days?: number;
  beginningInventory: string;
  purchases: string;
  usage: string;
  endingInventory: string;
}

/**
 * Values arrive pre-formatted from the caller's own overview cards — the copy repeats
 * what the cards show and recalculates none of the turnover business logic.
 */
export const buildInventoryTurnoverSummary = ({
  turnoverRate,
  targetTurnoverRate,
  days,
  beginningInventory,
  purchases,
  usage,
  endingInventory,
}: IInventoryTurnoverSummaryArgs): IKpiSummaryPart[] => [
  plain('Inventory turnover is currently '),
  value(turnoverRate),
  // The period is only named when the API reported one
  plain(days ? ` over ${days} days` : ' over the reporting period'),
  plain(', compared with a target turnover rate of '),
  neutral(targetTurnoverRate),
  plain('. Beginning inventory was '),
  neutral(beginningInventory),
  plain(', purchases totaled '),
  neutral(purchases),
  plain(', usage totaled '),
  neutral(usage),
  plain(', and ending inventory was '),
  neutral(endingInventory),
  plain('.'),
];

// ─── Inventory Value ─────────────────────────────────────────────────────────

export interface IInventoryValueSummaryArgs {
  inventoryValue?: number;
  foodInventoryPercentage?: number;
  commodityInventoryValue?: number;
  nonCommodityInventoryValue?: number;
  nonFoodInventoryPercentage?: number;
  formatCurrency: (value?: number) => string;
  formatPercent: (value?: number) => string;
}

/** No benchmark exists for this KPI, so every emphasised figure stays neutral. */
export const buildInventoryValueSummary = ({
  inventoryValue,
  foodInventoryPercentage,
  commodityInventoryValue,
  nonCommodityInventoryValue,
  nonFoodInventoryPercentage,
  formatCurrency,
  formatPercent,
}: IInventoryValueSummaryArgs): IKpiSummaryPart[] => [
  plain('Total inventory value is currently '),
  neutral(formatCurrency(inventoryValue)),
  plain('. Food inventory accounts for '),
  neutral(formatPercent(foodInventoryPercentage)),
  plain(' of the total, including '),
  neutral(formatCurrency(commodityInventoryValue)),
  plain(' in commodities and '),
  neutral(formatCurrency(nonCommodityInventoryValue)),
  plain(' in non-commodity inventory. Non-food inventory accounts for '),
  neutral(formatPercent(nonFoodInventoryPercentage)),
  plain(' of the total.'),
];

// ─── Eligible Not Participating ──────────────────────────────────────────────

export interface IEnpSummaryArgs extends IScopedSummaryArgs {
  avgEnrollment: number;
  avgFreeReducedEnrollment?: number;
  /** Students eligible but not participating */
  enpCount: number;
  servingDays?: number;
  actual: number;
  difference: number;
}

export const buildEnpSummary = ({
  actual,
  benchmark,
  difference,
  avgEnrollment,
  avgFreeReducedEnrollment,
  enpCount,
  servingDays,
  format,
}: IEnpSummaryArgs): IKpiSummaryPart[] => [
  plain(`Over the selected timeframe, the average enrollment was `),
  neutral(avgEnrollment.toLocaleString()),
  plain(` students, of which `),
  neutral((avgFreeReducedEnrollment ?? 0).toLocaleString()),
  plain(` were receiving free or reduced benefits.`, true),
  plain(`Within the `),
  neutral((servingDays ?? 0).toLocaleString()),
  plain(` serving days, `),
  neutral(enpCount.toLocaleString()),
  plain(` meal opportunities were considered as eligible but with no participation (ENP).`, true),
  plain('This indicates that '),
  value(format(actual)),
  plain(' of possible free/reduced meal opportunities were not served.', true),
  plain('This is '),
  value(format(Math.abs(difference))),
  plain(` ${difference > 0 ? 'higher' : 'lower'} than the expected configured benchmark of `),
  neutral(format(benchmark)),
  plain('.'),
];

// ─── Revenue per MEQ (NXT-80220) ─────────────────────────────────────────────

export interface IRevenuePerMeqSummaryArgs {
  /** Revenue ÷ MEQs; null when it cannot be calculated (no MEQs) */
  actual: number | null;
  benchmark: number;
  /** A benchmark of 0 means none is configured */
  hasBenchmark: boolean;
  totalRevenue: number;
  /** The two sources combined in the breakdown's "Student Meals" row */
  studentMealSales: number;
  studentMealReimbursement: number;
  totalMeqs: number;
  formatCurrency: (value: number) => string;
  formatCount: (value: number) => string;
}

export const buildRevenuePerMeqSummary = ({
  actual,
  benchmark,
  hasBenchmark,
  totalRevenue,
  studentMealSales,
  studentMealReimbursement,
  totalMeqs,
  formatCurrency,
  formatCount,
}: IRevenuePerMeqSummaryArgs): IKpiSummaryPart[] => {
  // No data
  if (totalRevenue === 0 && totalMeqs === 0) {
    return [plain('No revenue or meal equivalents were recorded for the selected period.')];
  }
  // Revenue but zero MEQs
  if (actual === null) {
    return [plain("Revenue per MEQ can't be calculated because no meal equivalents were recorded.")];
  }

  // Explains the breakdown's combined "Student Meals" row; left out when there is no such revenue
  const studentMeals = studentMealSales + studentMealReimbursement;
  const studentMealSources =
    studentMeals !== 0
      ? [
          plain(' Student Meals revenue of '),
          neutral(formatCurrency(studentMeals)),
          plain(' combines '),
          neutral(formatCurrency(studentMealSales)),
          plain(' in meal sales and '),
          neutral(formatCurrency(studentMealReimbursement)),
          plain(' in reimbursement.'),
        ]
      : [];

  const earned = [
    plain(' Total revenue of '),
    neutral(formatCurrency(totalRevenue)),
    plain(' was earned across '),
    neutral(formatCount(totalMeqs)),
    plain(' MEQs.'),
    ...studentMealSources,
  ];

  // Not specified by the story: no benchmark states the value and its context only.
  if (!hasBenchmark) return [plain('Revenue per MEQ is '), value(formatCurrency(actual)), plain('.'), ...earned];

  // Compare at the displayed precision so "meets the benchmark" never reads "$0.00 higher".
  const difference = Math.round(actual * 100) / 100 - benchmark;
  if (Math.abs(difference) < 0.005) {
    return [
      plain('Revenue per MEQ is '),
      value(formatCurrency(actual)),
      plain(', which meets the benchmark of '),
      neutral(formatCurrency(benchmark)),
      plain('.'),
      ...earned,
    ];
  }
  return [
    plain('Revenue per MEQ is '),
    value(formatCurrency(actual)),
    plain(', which is '),
    value(formatCurrency(Math.abs(difference))),
    plain(` ${difference > 0 ? 'higher' : 'lower'} than the benchmark of `),
    neutral(formatCurrency(benchmark)),
    plain('.'),
    ...earned,
  ];
};
