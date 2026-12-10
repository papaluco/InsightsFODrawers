/**
 * Insights Goals mock catalog (NXT-78508, goals spec §3).
 *
 * PROTOTYPE ONLY. Every number, status, interval result, trend label, observation and
 * history entry below is precomputed: this file stands in for the calculation engine.
 * The small builders at the top only shape literal values into objects; they never
 * decide a result. goalsMockData.test.ts checks that the details agree with the card
 * numbers (counts, weighted group values, contributions, totals).
 *
 * The UI must not import this file. Read it through goalsMockService.
 *
 * Sites come from DEMO_SITES (src/data/siteRegistry.ts). Labels use Sites wording.
 * Demo "today" is Wed Dec 9, 2026 (goalsCalendar.ts).
 */

import { addDays, type IsoDate } from '../../../utils/dateOnly';
import { ALL_SITES_ID, DEMO_SITES, getSiteById, getSiteIdsForType, SITE_TYPE_IDS } from '../../../data/siteRegistry';
import type {
  BaselineValue,
  CombinedBreakdownPeriod,
  CombinedSiteRow,
  Goal,
  GoalDefinition,
  GoalMeasure,
  GoalTrend,
  HistoryEntry,
  IndividualSiteRow,
  IntervalResult,
  IntervalResultStatus,
  IntervalTarget,
  RecurringSummary,
  SiteAchievement,
  TrendLabel,
  TrendPoint,
} from '../types';

// ─── Builders (shape literals; no calculations) ──────────────────────────────

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function siteName(siteId: number): string {
  const site = getSiteById(siteId);
  if (!site) throw new Error(`Unknown demo site ${siteId}`);
  return site.siteName;
}

const ALL_SITE_IDS = DEMO_SITES.siteList.map(s => s.siteId).sort((a, b) => a - b);

const targetValue = (value: number): IntervalTarget => ({ kind: 'value', value });
const band = (min: number, max: number): IntervalTarget => ({ kind: 'range', min, max });

interface IntervalExtras {
  /** Prorated short week: [operating days, normal operating days]. */
  prorated?: [number, number];
  /** Excluded week (§7.4): no operating days out of this many normal ones. */
  noOperatingDaysOf?: number;
  partial?: boolean;
  note?: string;
}

/** A Monday–Friday week. Label "Week of Aug 17". */
function week(start: IsoDate, actual: number | null, target: number, result: IntervalResultStatus, extras: IntervalExtras = {}): IntervalResult {
  const [, month, day] = start.split('-').map(Number);
  return {
    label: `Week of ${MONTHS[month - 1]} ${day}`,
    start,
    end: addDays(start, 4),
    actual,
    target: targetValue(target),
    isProrated: extras.prorated !== undefined,
    operatingDays: extras.noOperatingDaysOf !== undefined ? 0 : (extras.prorated?.[0] ?? null),
    fullOperatingDays: extras.noOperatingDaysOf ?? extras.prorated?.[1] ?? null,
    isPartial: extras.partial ?? false,
    result,
    note: extras.note ?? null,
  };
}

/** A calendar month, clipped to the goal dates. Label "Aug 2026". Rates are flagged Partial, never prorated. */
function month(start: IsoDate, end: IsoDate, actual: number | null, target: IntervalTarget, result: IntervalResultStatus, extras: IntervalExtras = {}): IntervalResult {
  const [year, monthNumber] = start.split('-').map(Number);
  return {
    label: `${MONTHS[monthNumber - 1]} ${year}`,
    start,
    end,
    actual,
    target,
    isProrated: false,
    operatingDays: null,
    fullOperatingDays: null,
    isPartial: extras.partial ?? false,
    result,
    note: extras.note ?? null,
  };
}

/** Trend points from intervals that have an actual. */
/** Recurring goals: the chart plots the intervals themselves; points mirror the intervals with data. */
function trendFrom(intervals: IntervalResult[], label: TrendLabel, direction: GoalTrend['direction'], sentence: string): GoalTrend {
  const points: TrendPoint[] = intervals
    .filter(i => i.actual !== null)
    .map(i => ({ label: i.label.replace('Week of ', ''), actual: i.actual, target: i.target, isPartial: i.isPartial }));
  return { points, label, direction, sentence, isContextOnly: false };
}

type SiteTrendFacts = [TrendLabel, GoalTrend['direction'], string];

function recurringSummary(summary: RecurringSummary): RecurringSummary {
  return summary;
}

function individualRow(
  siteId: number,
  baseline: number | null,
  actual: number | null,
  metCount: number,
  evaluatedCount: number,
  requiredCount: number,
  eligibleCount: number,
  stillNeededCount: number | null,
  achievement: SiteAchievement,
): IndividualSiteRow {
  return { siteId, siteName: siteName(siteId), baseline, actual, metCount, evaluatedCount, requiredCount, eligibleCount, stillNeededCount, achievement };
}

const round = (value: number, decimals: number) => Number(value.toFixed(decimals));

/**
 * MOCK GENERATION ONLY: one combined-breakdown period from literal [siteId, volume, actual] rows.
 * Share, difference and contribution are derived here so the mock rows always add up; in production
 * the engine returns them. Totals goals (`totals: true`) have no per-site difference or contribution.
 */
function combinedPeriod(
  id: string,
  label: string,
  target: number,
  groupActual: number,
  rows: Array<[number, number, number]>,
  totals = false,
): CombinedBreakdownPeriod {
  const totalVolume = rows.reduce((sum, [, volume]) => sum + volume, 0);
  return {
    id,
    label,
    groupActual,
    target,
    rows: rows.map(([siteId, volume, actual]): CombinedSiteRow => ({
      siteId,
      siteName: siteName(siteId),
      volume,
      shareOfGroupPercent: round((volume / totalVolume) * 100, 1),
      actual,
      differenceFromTarget: totals ? null : round(actual - target, 2),
      contributionToGap: totals ? null : round((volume / totalVolume) * (actual - target), 2),
    })),
  };
}

function entry(
  at: string,
  actor: string,
  action: HistoryEntry['action'],
  changes: HistoryEntry['changes'] = [],
  note: string | null = null,
  relatedGoalId: string | null = null,
): HistoryEntry {
  return { at, actor, action, changes, note, relatedGoalId };
}

const groupBaseline = (value: number | null): BaselineValue[] => [{ siteId: null, value }];

// Measures (§5.2). Waste can be measured in dollars or as a percentage.
const PARTICIPATION: GoalMeasure = { aggregation: 'rate', unit: 'percent', label: 'Participation rate (%)' };
const REVENUE_DOLLARS: GoalMeasure = { aggregation: 'total', unit: 'dollars', label: 'Revenue ($)' };
const A_LA_CARTE_DOLLARS: GoalMeasure = { aggregation: 'total', unit: 'dollars', label: 'A la carte sales ($)' };
const WASTE_PERCENT: GoalMeasure = { aggregation: 'rate', unit: 'percent', label: 'Waste (% of food cost)' };
const MPLH_MEASURE: GoalMeasure = { aggregation: 'rate', unit: 'mplh', label: 'Meals per labor hour' };
const INVENTORY_VALUE: GoalMeasure = { aggregation: 'snapshot', unit: 'dollars', label: 'Inventory value ($)' };
const TURNOVER_DAYS: GoalMeasure = { aggregation: 'rate', unit: 'days', label: 'Inventory turnover (days)' };
const ENP_PERCENT: GoalMeasure = { aggregation: 'rate', unit: 'percent', label: 'Eligible not participating (%)' };
const MEALS_COUNT: GoalMeasure = { aggregation: 'total', unit: 'count', label: 'Meals served' };
const MEQS_COUNT: GoalMeasure = { aggregation: 'total', unit: 'count', label: 'Meal equivalents (MEQs)' };

// People in the demo district (fictional).
const DANA = 'Dana Whitfield';
const MARCUS = 'Marcus Lee';
const PRIYA = 'Priya Shah';
const SYSTEM = 'System';

const REFRESHED_TODAY = '2026-12-09T05:30:00';

// Site groups used below (DEMO_SITES).
const ELEMENTARY_FIVE = [1, 2, 3, 4, 5]; // Lincoln, Jefferson, Monroe, Arbutus, Franklin (Garfield not selected)
const ELEMENTARY_ALL = getSiteIdsForType(SITE_TYPE_IDS.elementary); // 1–6
const MIDDLE_ALL = getSiteIdsForType(SITE_TYPE_IDS.middle); // 7–11
const HIGH_ALL = getSiteIdsForType(SITE_TYPE_IDS.high); // 12–16
const HIGH_THREE = [12, 13, 14]; // Roosevelt, Madison, Hamilton
const ROOSEVELT_HIGH = 12;
const HAMILTON_HIGH = 14;
const ADAMS_MIDDLE = 8;
const JACKSON_MIDDLE = 9;
const CENTRAL_OFFICE = 17;
const CHILD_CARE = 18;
const GARFIELD_ELEMENTARY = 6;

// SY 2026–27 monthly intervals, Aug 17, 2026 – May 28, 2027 (10 eligible months).
const SY2627_MONTHS: Array<[IsoDate, IsoDate]> = [
  ['2026-08-17', '2026-08-31'],
  ['2026-09-01', '2026-09-30'],
  ['2026-10-01', '2026-10-31'],
  ['2026-11-01', '2026-11-30'],
  ['2026-12-01', '2026-12-31'],
  ['2027-01-01', '2027-01-31'],
  ['2027-02-01', '2027-02-28'],
  ['2027-03-01', '2027-03-31'],
  ['2027-04-01', '2027-04-30'],
  ['2027-05-01', '2027-05-28'],
];

// SY 2025–26 monthly intervals, Aug 18, 2025 – May 29, 2026 (10 eligible months).
const SY2526_MONTHS: Array<[IsoDate, IsoDate]> = [
  ['2025-08-18', '2025-08-31'],
  ['2025-09-01', '2025-09-30'],
  ['2025-10-01', '2025-10-31'],
  ['2025-11-01', '2025-11-30'],
  ['2025-12-01', '2025-12-31'],
  ['2026-01-01', '2026-01-31'],
  ['2026-02-01', '2026-02-28'],
  ['2026-03-01', '2026-03-31'],
  ['2026-04-01', '2026-04-30'],
  ['2026-05-01', '2026-05-29'],
];

const WINTER_BREAK_NOTE = 'Winter break Dec 21 – Jan 1: no operating days';
const SPRING_BREAK_NOTE = 'Spring break Mar 15–19: no operating days';

/**
 * SY 2026–27 monthly intervals for a rate goal: the given completed months, then Dec In Progress
 * and Jan–May Pending. Aug and May are partial months (the goal starts Aug 17 and ends May 28).
 */
function sy2627MonthlyRate(target: number, completed: Array<[number, IntervalResultStatus]>): IntervalResult[] {
  return SY2627_MONTHS.map(([start, end], i) => {
    const partial = i === 0 || i === 9;
    const note = i === 4 ? WINTER_BREAK_NOTE : i === 7 ? SPRING_BREAK_NOTE : undefined;
    if (i < completed.length) {
      const [actual, result] = completed[i];
      return month(start, end, actual, targetValue(target), result, { partial, note });
    }
    const result: IntervalResultStatus = i === completed.length ? 'inProgress' : 'pending';
    return month(start, end, null, targetValue(target), result, { partial, note });
  });
}

/** SY 2025–26 monthly intervals for a completed rate goal (all 10 evaluated). */
function sy2526MonthlyRate(target: number, actuals: number[]): IntervalResult[] {
  return SY2526_MONTHS.map(([start, end], i) => {
    const actual = actuals[i];
    return month(start, end, actual, targetValue(target), actual >= target ? 'met' : 'notMet', { partial: i === 0 || i === 9 });
  });
}

// ─── SY 2026–27 ───────────────────────────────────────────────────────────────

const G1_STATEMENT = 'Increase Lunch participation from 29.4% to at least 30% during May 3–28, 2027 across All Sites';

/** G1 (spec §3, BRD §14.1): Lunch, Final result, measurement window May 3–28, 2027. Active, window not started. */
const G1: Goal = {
  id: 'G1',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Lunch',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 30 },
    pattern: { kind: 'final', timing: { kind: 'window', start: '2027-05-03', end: '2027-05-28' } },
    sites: { selection: [ALL_SITES_ID], siteIds: ALL_SITE_IDS, label: 'All Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Full school year', start: '2026-08-17', end: '2027-05-28' },
    purpose: 'Grow end-of-year lunch participation district-wide to strengthen reimbursement for next year’s budget.',
    baseline: { status: 'available', values: groupBaseline(29.4), periodLabel: 'SY 2025–26', capturedAt: '2026-08-03T10:12:00' },
  },
  results: {
    health: 'notMeasured', // measured in May
    // Before the window: "Measurement starts May 3, 2027", never a zero actual (§9).
    progress: { variant: 'finalRate', actual: null, isPartial: false, throughDate: null, differenceFromTarget: null },
    intervals: null,
    siteSeries: null,
    siteBreakdown: { kind: 'notYetAvailable', reason: 'Available when measurement starts (May 3, 2027).' },
    // Monthly context Aug–Nov, then empty months up to the measurement window (May, shaded on the chart).
    trend: {
      isContextOnly: true,
      label: 'notEnoughData',
      direction: null,
      sentence: 'Not enough data to assess a trend: the measurement window starts May 3, 2027. Earlier months are context only.',
      points: [
        { label: 'Aug 2026', actual: 28.9, target: targetValue(30), isPartial: true },
        { label: 'Sep 2026', actual: 29.6, target: targetValue(30), isPartial: false },
        { label: 'Oct 2026', actual: 30.2, target: targetValue(30), isPartial: false },
        { label: 'Nov 2026', actual: 29.8, target: targetValue(30), isPartial: false },
        { label: 'Dec 2026', actual: null, target: targetValue(30), isPartial: false },
        { label: 'Jan 2027', actual: null, target: targetValue(30), isPartial: false },
        { label: 'Feb 2027', actual: null, target: targetValue(30), isPartial: false },
        { label: 'Mar 2027', actual: null, target: targetValue(30), isPartial: false },
        { label: 'Apr 2027', actual: null, target: targetValue(30), isPartial: false },
        { label: 'May 2027', actual: null, target: targetValue(30), isPartial: false, inWindow: true },
      ],
    },
    observations: [
      { tone: 'neutral', text: 'Observations will be available once measurement starts.' },
    ],
    history: [
      entry('2026-08-10T09:05:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-03T10:12:00', DANA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

// G2/G3 monthly Lunch participation by site, Aug–Nov 2026 (Aug partial). Same data for both goals.
// Weighted by eligible students (Lincoln 420, Jefferson 380, Monroe 210, Arbutus 450, Franklin 640),
// these give G3's combined 61.2 / 62.5 / 59.4 / 60.8.
const G2_SITE_MONTHS: Record<number, Array<[number, IntervalResultStatus]>> = {
  1: [[62.4, 'met'], [63.6, 'met'], [61.4, 'met'], [62.1, 'met']],
  2: [[61.8, 'met'], [63.0, 'met'], [60.6, 'met'], [61.5, 'met']],
  3: [[60.1, 'met'], [60.4, 'met'], [53.5, 'notMet'], [60.0, 'met']],
  4: [[62.6, 'met'], [64.3, 'met'], [62.7, 'met'], [61.5, 'met']],
  5: [[59.4, 'notMet'], [60.9, 'met'], [57.0, 'notMet'], [59.3, 'notMet']],
};
const G2_SITE_TRENDS: Record<number, SiteTrendFacts> = {
  // Labels compare across all completed months (BRD §10.4), never from one best or worst month.
  1: ['stable', 'flat', 'Between 61.4% and 63.6% over 4 completed months, at or above target in all 4.'],
  2: ['stable', 'flat', 'Between 60.6% and 63.0% over 4 completed months, at or above target in all 4.'],
  3: ['stable', 'flat', 'Between 53.5% and 60.4% over 4 completed months, below target in 1.'],
  4: ['stable', 'flat', 'Between 61.5% and 64.3% over 4 completed months, at or above target in all 4.'],
  5: ['stable', 'flat', 'Between 57.0% and 60.9% over 4 completed months, below target in 3.'],
};

/** G3 site rows for a period: eligible students × operating days (Aug 11, Sep 21, Oct 22, Nov 18; 72 to date), and the sites' actuals in site order 1–5. */
const G3_STUDENTS: Record<number, number> = { 1: 420, 2: 380, 3: 210, 4: 450, 5: 640 };
function g3Rows(operatingDays: number, actuals: number[]): Array<[number, number, number]> {
  return ELEMENTARY_FIVE.map((siteId, i) => [siteId, G3_STUDENTS[siteId] * operatingDays, actuals[i]]);
}

/** G2 (spec §3, BRD §14.2): Lunch ≥ 60% in ≥ 80% of months, 5 Elementary Sites, Individual. Active. */
const G2: Goal = {
  id: 'G2',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Lunch',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 60 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'percentOfIntervals', percent: 80 } },
    sites: { selection: ELEMENTARY_FIVE, siteIds: ELEMENTARY_FIVE, label: 'Selected Elementary Sites' },
    scope: 'individual',
    // Individual goal: each site has its own target (Phase 10 review); the spec gives every site 60%.
    siteTargets: ELEMENTARY_FIVE.map(siteId => ({ siteId, target: { kind: 'atLeast' as const, value: 60 } })),
    dates: { smartDateLabel: 'Full school year', start: '2026-08-17', end: '2027-05-28' },
    purpose: 'Every elementary site in the pilot should sustain strong lunch participation, not just the group average.',
    baseline: {
      status: 'available',
      values: [
        { siteId: 1, value: 61.8 },
        { siteId: 2, value: 60.9 },
        { siteId: 3, value: 57.2 },
        { siteId: 4, value: 63.1 },
        { siteId: 5, value: 58.4 },
      ],
      periodLabel: 'SY 2025–26',
      capturedAt: '2026-08-04T14:30:00',
    },
  },
  results: {
    health: 'cannotSucceed', // one site can no longer reach 8 of 10 months
    // "3 of 5 sites meeting requirement so far · 1 site can no longer meet it" (§9).
    progress: {
      variant: 'recurringIndividual',
      siteCount: 5,
      sitesMeetingCount: 3,
      sitesCannotMeetCount: 1,
      intervalNoun: 'month',
      requiredPercent: 80,
      requiredCountPerSite: 8,
      eligibleCountPerSite: 10,
    },
    intervals: null,
    siteSeries: ELEMENTARY_FIVE.map(siteId => {
      const intervals = sy2627MonthlyRate(60, G2_SITE_MONTHS[siteId]);
      return { siteId, siteName: siteName(siteId), intervals, trend: trendFrom(intervals, ...G2_SITE_TRENDS[siteId]) };
    }),
    siteBreakdown: {
      kind: 'individual',
      rows: [
        individualRow(1, 61.8, 62.4, 4, 4, 8, 10, 4, 'meeting'),
        individualRow(2, 60.9, 61.7, 4, 4, 8, 10, 4, 'meeting'),
        // 3 of 4 (75%) is below 80% so far, but 5 of the 6 remaining months still gets to 8 of 10.
        individualRow(3, 57.2, 58.1, 3, 4, 8, 10, 5, 'belowStillAchievable'),
        individualRow(4, 63.1, 62.9, 4, 4, 8, 10, 4, 'meeting'),
        // 1 of 4: at most 7 of 10 months, so it can no longer reach 8.
        individualRow(5, 58.4, 59.1, 1, 4, 8, 10, 7, 'cannotMeet'),
      ],
    },
    trend: null,
    observations: [
      { tone: 'unfavorable', text: 'Franklin Elementary can no longer reach 8 of 10 months, so the goal can\'t be achieved for all sites.' },
      { tone: 'neutral', text: 'Monroe Elementary needs 5 of the remaining 6 months.' },
      { tone: 'favorable', text: 'Lincoln, Jefferson and Arbutus Elementary have met all 4 months so far.' },
    ],
    history: [
      entry('2026-09-02T13:10:00', DANA, 'Edited', [], 'Updated the purpose.'),
      entry('2026-08-07T11:20:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-04T14:30:00', DANA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

const G3_INTERVALS = sy2627MonthlyRate(60, [
  [61.2, 'met'],
  [62.5, 'met'],
  [59.4, 'notMet'],
  [60.8, 'met'],
]);

/** G3 (spec §3, BRD §14.3): same sites and target as G2, Combined. Active. */
const G3: Goal = {
  id: 'G3',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Lunch',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 60 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'percentOfIntervals', percent: 80 } },
    sites: { selection: ELEMENTARY_FIVE, siteIds: ELEMENTARY_FIVE, label: 'Selected Elementary Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Full school year', start: '2026-08-17', end: '2027-05-28' },
    purpose: 'Track the pilot elementary group as a whole for the participation grant report.',
    baseline: { status: 'available', values: groupBaseline(60.4), periodLabel: 'SY 2025–26', capturedAt: '2026-08-04T14:45:00' },
  },
  results: {
    health: 'notMeeting', // 3 of 4 months met, 80% required
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'month',
        eligibleCount: 10,
        requiredCount: 8,
        requiredPercent: 80,
        metCount: 3,
        notMetCount: 1,
        awaitingDataCount: 0,
        evaluatedCount: 4,
        achievedPercent: 75,
        remainingCount: 6,
        stillNeededCount: 5,
      }),
    },
    intervals: G3_INTERVALS,
    siteSeries: null,
    // Contributions weighted by volume: Franklin contributes most to the gap even though Monroe has the lowest %.
    // Contributions weighted by volume (eligible students × operating days): in October, Franklin contributes
    // most to the gap even though Monroe has the lowest %. Goal to date is shown first.
    siteBreakdown: {
      kind: 'combined',
      volumeLabel: 'Eligible student-days',
      defaultPeriodId: 'to-date',
      periods: [
        combinedPeriod('to-date', 'Goal to date (Aug 17 – Nov 30, 2026)', 60, 60.9, g3Rows(72, [62.4, 61.7, 58.1, 62.9, 59.1])),
        combinedPeriod('2026-08', 'Aug 2026 (partial)', 60, 61.2, g3Rows(11, [62.4, 61.8, 60.1, 62.6, 59.4])),
        combinedPeriod('2026-09', 'Sep 2026', 60, 62.5, g3Rows(21, [63.6, 63.0, 60.4, 64.3, 60.9])),
        combinedPeriod('2026-10', 'Oct 2026 (not met)', 60, 59.4, g3Rows(22, [61.4, 60.6, 53.5, 62.7, 57.0])),
        combinedPeriod('2026-11', 'Nov 2026', 60, 60.8, g3Rows(18, [62.1, 61.5, 60.0, 61.5, 59.3])),
      ],
    },
    trend: trendFrom(G3_INTERVALS, 'stable', 'flat', 'Between 59.4% and 62.5% over 4 completed months, close to the 60% target.'),
    observations: [
      { tone: 'unfavorable', text: 'Franklin Elementary has the largest negative effect on the group result because it serves 30% of volume.' },
      { tone: 'neutral', text: '5 more successful months are needed in the remaining 6.' },
    ],
    history: [
      entry('2026-08-07T11:25:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-04T14:45:00', DANA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

// G4 weekly Revenue at Roosevelt High. 16 completed weeks: 13 met, 2 not met, 1 awaiting data.
const G4_INTERVALS: IntervalResult[] = [
  week('2026-08-17', 1085, 1000, 'met'),
  week('2026-08-24', 1120, 1000, 'met'),
  week('2026-08-31', 1042, 1000, 'met'),
  week('2026-09-07', 842, 800, 'met', { prorated: [4, 5], note: 'Labor Day: 4 operating days' }),
  week('2026-09-14', 1096, 1000, 'met'),
  week('2026-09-21', 935, 1000, 'notMet'),
  week('2026-09-28', 1058, 1000, 'met'),
  week('2026-10-05', 1133, 1000, 'met'),
  week('2026-10-12', 1071, 1000, 'met'),
  week('2026-10-19', 1024, 1000, 'met'),
  week('2026-10-26', 968, 1000, 'notMet'),
  week('2026-11-02', 1110, 1000, 'met'),
  week('2026-11-09', 1047, 1000, 'met'),
  week('2026-11-16', 1089, 1000, 'met'),
  week('2026-11-23', 455, 400, 'met', { prorated: [2, 5], note: 'Thanksgiving: 2 operating days' }),
  week('2026-11-30', null, 1000, 'awaitingData', { note: 'Sales data not received yet' }),
  week('2026-12-07', null, 1000, 'inProgress'),
  week('2026-12-14', null, 1000, 'pending'),
];

/** G4 (spec §3, BRD §14.4): Revenue ≥ $1,000/week in ≥ 80% of 18 weeks, Roosevelt High. Active. */
const G4: Goal = {
  id: 'G4',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Revenue',
    measure: REVENUE_DOLLARS,
    target: { kind: 'atLeast', value: 1000 },
    pattern: { kind: 'recurring', cadence: 'weekly', successRequirement: { kind: 'percentOfIntervals', percent: 80 } },
    sites: { selection: [ROOSEVELT_HIGH], siteIds: [ROOSEVELT_HIGH], label: siteName(ROOSEVELT_HIGH) },
    scope: null,
    dates: { smartDateLabel: 'First semester', start: '2026-08-17', end: '2026-12-18' },
    purpose: 'Keep weekly revenue steady after the new grab-and-go line opened.',
    baseline: { status: 'available', values: groupBaseline(940), periodLabel: 'same weeks, SY 2025–26', capturedAt: '2026-08-05T09:40:00' },
  },
  results: {
    health: 'meeting', // 13 of 15 weeks, 87% ≥ 80%
    // "13 of 15 evaluated weeks met · 87% achieved · 80% required" plus "1 awaiting data".
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'week',
        eligibleCount: 18,
        requiredCount: 15,
        requiredPercent: 80,
        metCount: 13,
        notMetCount: 2,
        awaitingDataCount: 1,
        evaluatedCount: 15,
        achievedPercent: 87,
        remainingCount: 2,
        stillNeededCount: 2,
      }),
    },
    intervals: G4_INTERVALS,
    siteSeries: null,
    siteBreakdown: null,
    trend: trendFrom(G4_INTERVALS, 'stable', 'flat', 'Between $935 and $1,133 in full weeks over 15 evaluated weeks.'),
    observations: [
      { tone: 'neutral', text: '2 more successful weeks are needed in the last 3 weeks, including 1 week still awaiting data.' },
      { tone: 'neutral', text: 'Short weeks were prorated: Labor Day week ($800) and Thanksgiving week ($400, met with $455).' },
    ],
    history: [
      entry('2026-08-05T09:52:00', MARCUS, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-05T09:40:00', MARCUS, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

// G5 weekly A la Carte at Adams Middle. 12 eligible weeks: 8 met, 2 not met, 2 awaiting data.
const G5_INTERVALS: IntervalResult[] = [
  week('2026-08-17', 528, 500, 'met'),
  week('2026-08-24', 541, 500, 'met'),
  week('2026-08-31', 476, 500, 'notMet'),
  week('2026-09-07', 418, 400, 'met', { prorated: [4, 5], note: 'Labor Day: 4 operating days' }),
  week('2026-09-14', 533, 500, 'met'),
  week('2026-09-21', 512, 500, 'met'),
  week('2026-09-28', 489, 500, 'notMet'),
  week('2026-10-05', 547, 500, 'met'),
  week('2026-10-12', null, 500, 'awaitingData', { note: 'Point-of-sale data not received' }),
  week('2026-10-19', 521, 500, 'met'),
  week('2026-10-26', null, 500, 'awaitingData', { note: 'Point-of-sale data not received' }),
  week('2026-11-02', 509, 500, 'met'),
];

/** G5 (spec §3, BRD §14.5): A la Carte ≥ $500/week in ≥ 80% of 12 weeks, Adams Middle. Unable to Evaluate. */
const G5: Goal = {
  id: 'G5',
  state: 'unableToEvaluate',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'A La Carte',
    measure: A_LA_CARTE_DOLLARS,
    target: { kind: 'atLeast', value: 500 },
    pattern: { kind: 'recurring', cadence: 'weekly', successRequirement: { kind: 'percentOfIntervals', percent: 80 } },
    sites: { selection: [ADAMS_MIDDLE], siteIds: [ADAMS_MIDDLE], label: siteName(ADAMS_MIDDLE) },
    scope: null,
    dates: { smartDateLabel: 'First grading period', start: '2026-08-17', end: '2026-11-06' },
    purpose: 'Test whether the new snack cart lifts a la carte sales through the first grading period.',
    baseline: { status: 'available', values: groupBaseline(462), periodLabel: 'same weeks, SY 2025–26', capturedAt: '2026-08-06T13:15:00' },
  },
  results: {
    health: null,
    // 8 of 10 evaluated (80%) but 10 met weeks are needed; the 2 missing weeks could change the outcome.
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'week',
        eligibleCount: 12,
        requiredCount: 10,
        requiredPercent: 80,
        metCount: 8,
        notMetCount: 2,
        awaitingDataCount: 2,
        evaluatedCount: 10,
        achievedPercent: 80,
        remainingCount: 0,
        stillNeededCount: null,
      }),
    },
    intervals: G5_INTERVALS,
    siteSeries: null,
    siteBreakdown: null,
    trend: trendFrom(G5_INTERVALS, 'stable', 'flat', 'Between $476 and $547 in full weeks over 10 evaluated weeks.'),
    observations: [
      { tone: 'neutral', text: 'Unable to evaluate: 2 weeks are missing data, and 10 met weeks were needed.' },
    ],
    history: [
      entry('2026-11-20T05:30:00', SYSTEM, 'Outcome updated', [{ field: 'Status', from: 'Active', to: 'Unable to Evaluate' }], '2 weeks still awaiting data could change the outcome.'),
      entry('2026-08-06T13:20:00', PRIYA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-06T13:15:00', PRIYA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

/** G6 (spec §3): Waste (%) at most 8.0% during Oct 1–30, 2026, Middle Sites, Combined. Achieved. */
const G6: Goal = {
  id: 'G6',
  state: 'achieved',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Waste',
    measure: WASTE_PERCENT,
    target: { kind: 'atMost', value: 8 },
    pattern: { kind: 'final', timing: { kind: 'window', start: '2026-10-01', end: '2026-10-30' } },
    sites: { selection: [SITE_TYPE_IDS.middle], siteIds: MIDDLE_ALL, label: 'Middle Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Custom', start: '2026-10-01', end: '2026-10-30' },
    purpose: 'October waste challenge for the middle sites after the new production records rollout.',
    baseline: { status: 'available', values: groupBaseline(8.6), periodLabel: 'Oct 2025', capturedAt: '2026-09-14T15:00:00' },
  },
  results: {
    health: null,
    progress: { variant: 'finalRate', actual: 7.1, isPartial: false, throughDate: '2026-10-30', differenceFromTarget: -0.9 },
    intervals: null,
    siteSeries: null,
    siteBreakdown: {
      kind: 'combined',
      volumeLabel: 'Food cost ($)',
      defaultPeriodId: 'window',
      periods: [
        combinedPeriod('window', 'Measurement window (Oct 1–30, 2026)', 8, 7.1, [
          [7, 38200, 6.8],
          [8, 31500, 7.9],
          [9, 29800, 6.4],
          [10, 35600, 7.2],
          [11, 24900, 7.2],
        ]),
      ],
    },
    trend: {
      isContextOnly: false,
      label: 'improving',
      direction: 'down',
      sentence: 'Down in each of the 5 weeks of the window, from 7.6% to 6.8%; lower is better for Waste.',
      points: [
        { label: 'Oct 1', actual: 7.6, target: { kind: 'value', value: 8 }, isPartial: true, inWindow: true },
        { label: 'Oct 5', actual: 7.3, target: { kind: 'value', value: 8 }, isPartial: false, inWindow: true },
        { label: 'Oct 12', actual: 7.0, target: { kind: 'value', value: 8 }, isPartial: false, inWindow: true },
        { label: 'Oct 19', actual: 6.9, target: { kind: 'value', value: 8 }, isPartial: false, inWindow: true },
        { label: 'Oct 26', actual: 6.8, target: { kind: 'value', value: 8 }, isPartial: false, inWindow: true },
      ],
    },
    observations: [
      { tone: 'favorable', text: 'Achieved: 7.1% finished 0.9 pts under the 8% limit, down from 8.6% last October.' },
    ],
    history: [
      entry('2026-11-04T05:30:00', SYSTEM, 'Outcome updated', [{ field: 'Status', from: 'Active', to: 'Achieved' }]),
      entry('2026-09-15T08:30:00', MARCUS, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-09-14T15:00:00', MARCUS, 'Created'),
    ],
    dataRefreshedAt: '2026-11-04T05:30:00',
  },
};

const G7_INTERVALS: IntervalResult[] = [
  month('2026-08-17', '2026-08-31', 16.4, targetValue(16), 'met', { partial: true }),
  month('2026-09-01', '2026-09-30', 16.8, targetValue(16), 'met'),
  month('2026-10-01', '2026-10-31', 15.6, targetValue(16), 'notMet'),
  month('2026-11-01', '2026-11-30', 16.2, targetValue(16), 'met'),
];

/** G7 (spec §3): MPLH ≥ 16.0 every month, Hamilton High, Aug 17 – Nov 30, 2026. Not Achieved. */
const G7: Goal = {
  id: 'G7',
  state: 'notAchieved',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'MPLH',
    measure: MPLH_MEASURE,
    target: { kind: 'atLeast', value: 16 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'everyInterval' } },
    sites: { selection: [HAMILTON_HIGH], siteIds: [HAMILTON_HIGH], label: siteName(HAMILTON_HIGH) },
    scope: null,
    dates: { smartDateLabel: 'Custom', start: '2026-08-17', end: '2026-11-30' },
    purpose: 'Hold labor productivity while the kitchen runs with two open positions.',
    baseline: { status: 'available', values: groupBaseline(15.8), periodLabel: 'SY 2025–26', capturedAt: '2026-08-10T10:00:00' },
  },
  results: {
    health: null,
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'month',
        eligibleCount: 4,
        requiredCount: 4,
        requiredPercent: 100,
        metCount: 3,
        notMetCount: 1,
        awaitingDataCount: 0,
        evaluatedCount: 4,
        achievedPercent: 75,
        remainingCount: 0,
        stillNeededCount: null,
      }),
    },
    intervals: G7_INTERVALS,
    siteSeries: null,
    siteBreakdown: null,
    trend: trendFrom(G7_INTERVALS, 'stable', 'flat', 'Between 15.60 and 16.80 over 4 completed months; only October fell below 16.00.'),
    observations: [
      { tone: 'unfavorable', text: 'Not achieved: October (15.60) missed the 16.00 target, and every month was required.' },
    ],
    history: [
      entry('2026-12-02T05:30:00', SYSTEM, 'Outcome updated', [{ field: 'Status', from: 'Active', to: 'Not Achieved' }]),
      entry('2026-08-10T10:10:00', MARCUS, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-10T10:00:00', MARCUS, 'Created'),
    ],
    dataRefreshedAt: '2026-12-02T05:30:00',
  },
};

const G8_BASE_DEFINITION: Omit<GoalDefinition, 'target'> = {
  schoolYear: 2026,
  kpi: 'Breakfast',
  measure: PARTICIPATION,
  pattern: { kind: 'final', timing: { kind: 'window', start: '2026-11-02', end: '2027-01-29' } },
  sites: { selection: [SITE_TYPE_IDS.elementary], siteIds: ELEMENTARY_ALL, label: 'Elementary Sites' },
  scope: 'combined',
  dates: { smartDateLabel: 'Custom', start: '2026-11-02', end: '2027-01-29' },
  purpose: 'Measure the breakfast-in-the-classroom pilot across all elementary sites over the winter.',
  baseline: { status: 'available', values: groupBaseline(28.2), periodLabel: 'Nov 2025 – Jan 2026', capturedAt: '2026-10-14T09:00:00' },
};

/** G8 (spec §3, BRD §14.6): Breakfast ≥ 29.5% (originally 30%) during Nov 2, 2026 – Jan 29, 2027, Elementary Sites. Active, Revised. */
const G8: Goal = {
  id: 'G8',
  state: 'active',
  isRevised: true,
  originalDefinition: { ...G8_BASE_DEFINITION, target: { kind: 'atLeast', value: 30 } },
  cancellation: null,
  clonedFromGoalId: null,
  definition: { ...G8_BASE_DEFINITION, target: { kind: 'atLeast', value: 29.5 } },
  results: {
    health: 'notMeeting', // 29.1% (partial), 0.4 pts short
    progress: { variant: 'finalRate', actual: 29.1, isPartial: true, throughDate: '2026-12-08', differenceFromTarget: -0.4 },
    intervals: null,
    siteSeries: null,
    siteBreakdown: {
      kind: 'combined',
      volumeLabel: 'Eligible student-days',
      defaultPeriodId: 'window-to-date',
      periods: [
        combinedPeriod('window-to-date', 'Measurement window to date (Nov 2 – Dec 8, 2026)', 29.5, 29.1, [
          [1, 10080, 30.4],
          [2, 9120, 29.8],
          [3, 5040, 27.1],
          [4, 10800, 30.9],
          [5, 15360, 27.5],
          [6, 7200, 28.6],
        ]),
      ],
    },
    trend: {
      isContextOnly: false,
      label: 'notEnoughData',
      direction: null,
      sentence: 'Not enough data to assess a trend: 1 completed month in the window so far.',
      points: [
        { label: 'Nov 2026', actual: 29.0, target: targetValue(29.5), isPartial: false, inWindow: true },
        { label: 'Dec 2026', actual: 29.4, target: targetValue(29.5), isPartial: true, inWindow: true },
        { label: 'Jan 2027', actual: null, target: targetValue(29.5), isPartial: false, inWindow: true },
      ],
    },
    observations: [
      { tone: 'neutral', text: 'The group needs to average about 29.8% for the rest of the window to finish at 29.5%.' },
      { tone: 'unfavorable', text: 'Franklin Elementary has the largest negative effect (−0.53 pts) because it serves 27% of volume.' },
    ],
    history: [
      entry(
        '2026-12-01T16:40:00',
        DANA,
        'Revised',
        [{ field: 'Target', from: 'At least 30%', to: 'At least 29.5%' }],
        'Results from Nov 2 were recalculated against the revised target.',
      ),
      entry('2026-11-18T10:05:00', DANA, 'Edited', [], 'Updated the purpose.'),
      entry('2026-10-20T08:15:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-10-16T14:30:00', DANA, 'Edited', [{ field: 'Sites', from: 'Selected Elementary Sites (5)', to: 'Elementary Sites (6)' }]),
      entry('2026-10-14T09:20:00', DANA, 'Baseline changed', [{ field: 'Baseline period', from: 'SY 2025–26', to: 'Nov 2025 – Jan 2026' }]),
      entry('2026-10-14T09:00:00', DANA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

/** G9 (spec §3): Revenue, final cumulative ≥ $50,000, Jan 4 – May 28, 2027, Jackson Middle. Scheduled. */
const G9: Goal = {
  id: 'G9',
  state: 'scheduled',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Revenue',
    measure: REVENUE_DOLLARS,
    target: { kind: 'atLeast', value: 50000 },
    pattern: { kind: 'final', timing: { kind: 'window', start: '2027-01-04', end: '2027-05-28' } },
    sites: { selection: [JACKSON_MIDDLE], siteIds: [JACKSON_MIDDLE], label: siteName(JACKSON_MIDDLE) },
    scope: null,
    dates: { smartDateLabel: 'Second semester', start: '2027-01-04', end: '2027-05-28' },
    purpose: 'Second-semester revenue goal for the remodeled serving line.',
    baseline: { status: 'available', values: groupBaseline(47320), periodLabel: 'Jan 4 – May 28, SY 2025–26', capturedAt: '2026-11-18T13:00:00' },
  },
  results: {
    health: 'notMeasured', // starts Jan 4
    progress: { variant: 'finalTotal', runningTotal: null, remainingToTarget: null, isPartial: false, throughDate: null },
    intervals: null,
    siteSeries: null,
    siteBreakdown: null,
    trend: { isContextOnly: false, label: 'notEnoughData', direction: null, sentence: 'Available once measurement starts.', points: [] },
    observations: [
      { tone: 'neutral', text: 'Observations will be available once measurement starts.' },
    ],
    history: [
      entry('2026-11-25T14:00:00', MARCUS, 'Bulk updated', [{ field: 'Target', from: 'At least $48,000', to: 'At least $50,000' }], 'Updated with 2 other Revenue goals.'),
      entry('2026-11-19T10:05:00', PRIYA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-11-18T13:00:00', PRIYA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

/** G10 (spec §3): Inventory Value at most $25,000 on Dec 18, 2026, Central Office. Active. No benchmark exists for this KPI. */
const G10: Goal = {
  id: 'G10',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Inventory Value',
    measure: INVENTORY_VALUE,
    target: { kind: 'atMost', value: 25000 },
    pattern: { kind: 'final', timing: { kind: 'endpoint', date: '2026-12-18' } },
    sites: { selection: [CENTRAL_OFFICE], siteIds: [CENTRAL_OFFICE], label: siteName(CENTRAL_OFFICE) },
    scope: null,
    dates: { smartDateLabel: 'First semester', start: '2026-08-17', end: '2026-12-18' },
    purpose: 'Bring warehouse stock down before winter break to reduce spoilage.',
    baseline: { status: 'available', values: groupBaseline(28400), periodLabel: 'May 29, 2026, end of SY 2025–26', capturedAt: '2026-08-12T11:00:00' },
  },
  results: {
    health: 'notMeeting', // $26,850, $1,850 over the limit
    progress: { variant: 'finalEndpoint', latestSnapshot: { value: 26850, date: '2026-11-30' }, differenceFromTarget: 1850 },
    intervals: null,
    siteSeries: null,
    siteBreakdown: null,
    trend: {
      isContextOnly: false,
      label: 'improving',
      direction: 'down',
      sentence: 'Down in every snapshot, $2,250 in all from Aug 31 to Nov 30; lower is better here.',
      points: [
        { label: 'Aug 31', actual: 29100, target: targetValue(25000), isPartial: false },
        { label: 'Sep 30', actual: 28250, target: targetValue(25000), isPartial: false },
        { label: 'Oct 31', actual: 27400, target: targetValue(25000), isPartial: false },
        { label: 'Nov 30', actual: 26850, target: targetValue(25000), isPartial: false },
        { label: 'Dec 18', actual: null, target: targetValue(25000), isPartial: false, isMeasurementDate: true },
      ],
    },
    observations: [
      { tone: 'unfavorable', text: 'Inventory needs to drop $1,850 by Dec 18.' },
    ],
    history: [
      entry('2026-08-12T11:10:00', PRIYA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-12T11:00:00', PRIYA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

const G11_INTERVALS: IntervalResult[] = [
  month('2026-08-17', '2026-08-31', 12.1, band(10, 14), 'met', { partial: true }),
  month('2026-09-01', '2026-09-30', 13.4, band(10, 14), 'met'),
  month('2026-10-01', '2026-10-31', 13.9, band(10, 14), 'met'),
  month('2026-11-01', '2026-11-30', 11.8, band(10, 14), 'met'),
  month('2026-12-01', '2026-12-18', null, band(10, 14), 'inProgress', { partial: true }),
];

/** G11 (spec §3): Inventory Turnover within 10–14 days every month, Central Office. Active. Range: ineligible for Bulk Update. */
const G11: Goal = {
  id: 'G11',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Inventory Turnover Rate',
    measure: TURNOVER_DAYS,
    target: { kind: 'range', min: 10, max: 14 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'everyInterval' } },
    sites: { selection: [CENTRAL_OFFICE], siteIds: [CENTRAL_OFFICE], label: siteName(CENTRAL_OFFICE) },
    scope: null,
    dates: { smartDateLabel: 'First semester', start: '2026-08-17', end: '2026-12-18' },
    purpose: 'Keep stock moving: not so slow that it spoils, not so fast that sites run out.',
    baseline: { status: 'available', values: groupBaseline(15.2), periodLabel: 'SY 2025–26', capturedAt: '2026-08-12T11:30:00' },
  },
  results: {
    health: 'meeting', // 11.8 days, inside 10–14, 4 of 4
    progress: {
      variant: 'range',
      latestActual: 11.8,
      latestPeriodLabel: 'Nov 2026',
      isInsideBand: true,
      recurring: recurringSummary({
        intervalNoun: 'month',
        eligibleCount: 5,
        requiredCount: 5,
        requiredPercent: 100,
        metCount: 4,
        notMetCount: 0,
        awaitingDataCount: 0,
        evaluatedCount: 4,
        achievedPercent: 100,
        remainingCount: 1,
        stillNeededCount: 1,
      }),
    },
    intervals: G11_INTERVALS,
    siteSeries: null,
    siteBreakdown: null,
    trend: trendFrom(G11_INTERVALS, 'stable', 'flat', 'Inside the 10–14 day band in all 4 completed months, between 11.8 and 13.9 days.'),
    observations: [
      { tone: 'favorable', text: 'All 4 completed months were inside the 10–14 day band; December also needs to land inside it.' },
    ],
    history: [
      entry('2026-08-12T11:35:00', PRIYA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-12T11:30:00', PRIYA, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

/**
 * G12 (spec §3): ENP, at most, High Sites. Draft: measurement pattern and target not set.
 * The spec says both "at most 5%" and "target not set"; the condition is chosen, the value is not entered.
 */
const G12: Goal = {
  id: 'G12',
  state: 'draft',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'ENP',
    measure: ENP_PERCENT,
    target: { kind: 'atMost', value: null },
    pattern: null,
    sites: { selection: [SITE_TYPE_IDS.high], siteIds: HIGH_ALL, label: 'High Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Full school year', start: '2026-08-17', end: '2027-05-28' },
    purpose: 'Reach more eligible students at the high sites who are not eating with us.',
    baseline: null,
  },
  results: {
    health: null,
    progress: { variant: 'draft', missing: ['Measurement pattern', 'Target'] },
    intervals: null,
    siteSeries: null,
    siteBreakdown: { kind: 'notYetAvailable', reason: 'Available once the goal is active.' },
    trend: null,
    observations: [],
    history: [
      entry('2026-12-07T09:45:00', PRIYA, 'Edited', [{ field: 'Sites', from: 'Hamilton High', to: 'High Sites' }]),
      entry('2026-12-04T14:20:00', PRIYA, 'Created', [], 'Saved as draft.'),
    ],
    dataRefreshedAt: null,
  },
};

/**
 * G13 (spec §3): Snack ≥ 15% every month, Child Care Sites. Cancelled Oct 15, 2026; Aug and Sep results retained.
 * The spec says Combined, but DEMO_SITES has one child care site, so the scope question is not asked (null).
 */
const G13: Goal = {
  id: 'G13',
  state: 'cancelled',
  isRevised: false,
  originalDefinition: null,
  cancellation: { cancelledOn: '2026-10-15', cancelledBy: DANA, reason: 'Snack program paused at child care sites.' },
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'Snack',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 15 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'everyInterval' } },
    sites: { selection: [SITE_TYPE_IDS.childCare], siteIds: [CHILD_CARE], label: 'Child Care Sites' },
    scope: null,
    dates: { smartDateLabel: 'Full school year', start: '2026-08-17', end: '2027-05-28' },
    purpose: 'Grow afternoon snack participation at child care sites.',
    baseline: { status: 'available', values: groupBaseline(13.8), periodLabel: 'SY 2025–26', capturedAt: '2026-08-05T10:00:00' },
  },
  results: {
    health: null,
    // Counts as of cancellation. Months after cancellation are not evaluated, so remaining is 0.
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'month',
        eligibleCount: 10,
        requiredCount: 10,
        requiredPercent: 100,
        metCount: 1,
        notMetCount: 1,
        awaitingDataCount: 0,
        evaluatedCount: 2,
        achievedPercent: 50,
        remainingCount: 0,
        stillNeededCount: null,
      }),
    },
    intervals: [
      month('2026-08-17', '2026-08-31', 14.2, targetValue(15), 'notMet', { partial: true }),
      month('2026-09-01', '2026-09-30', 15.6, targetValue(15), 'met'),
    ],
    siteSeries: null,
    siteBreakdown: null,
    trend: {
      isContextOnly: false,
      label: 'notEnoughData',
      direction: null,
      sentence: 'Not enough data to assess a trend: 2 months were recorded before the goal was cancelled.',
      points: [
        { label: 'Aug 2026', actual: 14.2, target: targetValue(15), isPartial: true },
        { label: 'Sep 2026', actual: 15.6, target: targetValue(15), isPartial: false },
      ],
    },
    observations: [
      { tone: 'neutral', text: 'Cancelled Oct 15, 2026: evaluation stopped, and the August and September results are kept on record.' },
    ],
    history: [
      entry('2026-10-15T13:45:00', DANA, 'Cancelled', [{ field: 'Status', from: 'Active', to: 'Cancelled' }], 'Snack program paused at child care sites.'),
      entry('2026-08-06T08:00:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-08-05T10:00:00', DANA, 'Created'),
    ],
    dataRefreshedAt: '2026-10-15T13:45:00',
  },
};

// G17 weekly MEQs at Garfield Elementary, Nov 2, 2026 – Jan 29, 2027: 13 weeks, 2 excluded (winter break) = 11 eligible.
const G17_INTERVALS: IntervalResult[] = [
  week('2026-11-02', 2085, 2000, 'met'),
  week('2026-11-09', 2142, 2000, 'met'),
  week('2026-11-16', 2031, 2000, 'met'),
  week('2026-11-23', 845, 800, 'met', { prorated: [2, 5], note: 'Thanksgiving: 2 operating days' }),
  week('2026-11-30', 2064, 2000, 'met'),
  week('2026-12-07', null, 2000, 'inProgress'),
  week('2026-12-14', null, 2000, 'pending'),
  week('2026-12-21', null, 2000, 'excluded', { noOperatingDaysOf: 5, note: 'Winter break: no operating days' }),
  week('2026-12-28', null, 2000, 'excluded', { noOperatingDaysOf: 5, note: 'Winter break: no operating days' }),
  week('2027-01-04', null, 2000, 'pending'),
  week('2027-01-11', null, 2000, 'pending'),
  week('2027-01-18', null, 2000, 'pending'),
  week('2027-01-25', null, 2000, 'pending'),
];

/** G17 (added in review, Dec 2026; BRD §7.3–7.4): MEQs ≥ 2,000/week every week, Garfield Elementary. Active. Exercises Excluded weeks. */
const G17: Goal = {
  id: 'G17',
  state: 'active',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2026,
    kpi: 'MEQs',
    measure: MEQS_COUNT,
    target: { kind: 'atLeast', value: 2000 },
    pattern: { kind: 'recurring', cadence: 'weekly', successRequirement: { kind: 'everyInterval' } },
    sites: { selection: [GARFIELD_ELEMENTARY], siteIds: [GARFIELD_ELEMENTARY], label: siteName(GARFIELD_ELEMENTARY) },
    scope: null,
    dates: { smartDateLabel: 'Custom', start: '2026-11-02', end: '2027-01-29' },
    purpose: 'Keep meal production steady through the winter menu change.',
    baseline: { status: 'available', values: groupBaseline(1960), periodLabel: 'same weeks, SY 2025–26', capturedAt: '2026-10-26T10:30:00' },
  },
  results: {
    health: 'meeting', // 5 of 5 weeks
    progress: {
      variant: 'recurring',
      recurring: recurringSummary({
        intervalNoun: 'week',
        eligibleCount: 11,
        requiredCount: 11,
        requiredPercent: 100,
        metCount: 5,
        notMetCount: 0,
        awaitingDataCount: 0,
        evaluatedCount: 5,
        achievedPercent: 100,
        remainingCount: 6,
        stillNeededCount: 6,
      }),
    },
    intervals: G17_INTERVALS,
    siteSeries: null,
    siteBreakdown: null,
    trend: trendFrom(G17_INTERVALS, 'stable', 'flat', 'Between 2,031 and 2,142 MEQs in full weeks over 5 completed weeks.'),
    observations: [
      { tone: 'neutral', text: 'All 6 remaining weeks must reach 2,000 MEQs; the 2 winter-break weeks are excluded.' },
      { tone: 'favorable', text: 'All 5 completed weeks met the target, including prorated Thanksgiving week.' },
    ],
    history: [
      entry('2026-10-26T10:40:00', MARCUS, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2026-10-26T10:30:00', MARCUS, 'Created'),
    ],
    dataRefreshedAt: REFRESHED_TODAY,
  },
};

// ─── SY 2025–26 (past) ────────────────────────────────────────────────────────

/** G14 (spec §3): Meals, final cumulative ≥ 1,200,000, Aug 18, 2025 – May 29, 2026, All Sites. Achieved (1,236,410). */
const G14: Goal = {
  id: 'G14',
  state: 'achieved',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2025,
    kpi: 'Meals',
    measure: MEALS_COUNT,
    target: { kind: 'atLeast', value: 1200000 },
    pattern: { kind: 'final', timing: { kind: 'window', start: '2025-08-18', end: '2026-05-29' } },
    sites: { selection: [ALL_SITES_ID], siteIds: ALL_SITE_IDS, label: 'All Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Full school year', start: '2025-08-18', end: '2026-05-29' },
    purpose: 'Serve 1.2 million meals this school year.',
    baseline: { status: 'available', values: groupBaseline(1174880), periodLabel: 'SY 2024–25', capturedAt: '2025-08-04T09:00:00' },
  },
  results: {
    health: null,
    progress: { variant: 'finalTotal', runningTotal: 1236410, remainingToTarget: 0, isPartial: false, throughDate: '2026-05-29' },
    intervals: null,
    siteSeries: null,
    // Totals: share of the group total; no per-site gap or contribution.
    siteBreakdown: {
      kind: 'combined',
      volumeLabel: 'Meals served',
      defaultPeriodId: 'window',
      periods: [
        combinedPeriod(
          'window',
          'Measurement window (Aug 18, 2025 – May 29, 2026)',
          1200000,
          1236410,
          [
            [1, 76660, 76660],
            [2, 71710, 71710],
            [3, 42040, 42040],
            [4, 81600, 81600],
            [5, 110040, 110040],
            [6, 58110, 58110],
            [7, 75420, 75420],
            [8, 64290, 64290],
            [9, 60580, 60580],
            [10, 70480, 70480],
            [11, 50690, 50690],
            [12, 103860, 103860],
            [13, 77890, 77890],
            [14, 87790, 87790],
            [15, 72950, 72950],
            [16, 79130, 79130],
            [17, 19780, 19780],
            [18, 33390, 33390],
          ],
          true,
        ),
      ],
    },
    // Monthly meals served (no per-month target for a cumulative goal).
    trend: {
      isContextOnly: false,
      label: 'stable',
      direction: 'flat',
      sentence: 'Between 104,330 and 149,220 meals in full months; the total finished at 1,236,410.',
      points: [
        { label: 'Aug 2025', actual: 64120, target: null, isPartial: true, inWindow: true },
        { label: 'Sep 2025', actual: 139880, target: null, isPartial: false, inWindow: true },
        { label: 'Oct 2025', actual: 149220, target: null, isPartial: false, inWindow: true },
        { label: 'Nov 2025', actual: 124460, target: null, isPartial: false, inWindow: true },
        { label: 'Dec 2025', actual: 104330, target: null, isPartial: false, inWindow: true },
        { label: 'Jan 2026', actual: 131770, target: null, isPartial: false, inWindow: true },
        { label: 'Feb 2026', actual: 133050, target: null, isPartial: false, inWindow: true },
        { label: 'Mar 2026', actual: 125960, target: null, isPartial: false, inWindow: true },
        { label: 'Apr 2026', actual: 139540, target: null, isPartial: false, inWindow: true },
        { label: 'May 2026', actual: 124080, target: null, isPartial: true, inWindow: true },
      ],
    },
    observations: [
      { tone: 'favorable', text: 'Achieved: 1,236,410 meals, 36,410 above the 1,200,000 target.' },
    ],
    history: [
      entry('2026-06-05T05:30:00', SYSTEM, 'Outcome updated', [{ field: 'Status', from: 'Active', to: 'Achieved' }]),
      entry('2025-08-05T08:00:00', DANA, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2025-08-04T09:00:00', DANA, 'Created'),
    ],
    dataRefreshedAt: '2026-06-05T05:30:00',
  },
};

// G15 monthly Lunch participation by site, SY 2025–26. Met months: Roosevelt 9, Madison 8, Hamilton 6 (8 needed).
const G15_SITE_ACTUALS: Record<number, number[]> = {
  12: [56.2, 57.8, 58.1, 54.6, 56.9, 57.4, 58.0, 57.2, 56.8, 57.5],
  13: [55.4, 56.1, 54.2, 55.8, 53.9, 55.6, 56.3, 55.1, 56.0, 55.7],
  14: [53.8, 55.9, 54.4, 55.2, 52.7, 54.1, 55.6, 55.0, 56.2, 55.3],
};
const G15_SITE_TRENDS: Record<number, SiteTrendFacts> = {
  12: ['stable', 'flat', 'Between 54.6% and 58.1% over 10 months.'],
  13: ['stable', 'flat', 'Between 53.9% and 56.3% over 10 months.'],
  // First half of the year (Aug–Dec) averaged 54.4%, the second (Jan–May) 55.2%: compared across periods, not Aug vs May.
  14: ['improving', 'up', 'Up about 0.8 pts from the first half of the year (54.4% average) to the second (55.2%); below 55% in 4 of 10 months.'],
};

/** G15 (spec §3): Lunch ≥ 55% in ≥ 80% of months, 3 High Sites, Individual, SY 2025–26. Not Achieved (2 of 3 sites met). */
const G15: Goal = {
  id: 'G15',
  state: 'notAchieved',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: null,
  definition: {
    schoolYear: 2025,
    kpi: 'Lunch',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 55 },
    pattern: { kind: 'recurring', cadence: 'monthly', successRequirement: { kind: 'percentOfIntervals', percent: 80 } },
    sites: { selection: HIGH_THREE, siteIds: HIGH_THREE, label: 'Selected High Sites' },
    scope: 'individual',
    // Individual goal: each site has its own target (Phase 10 review); the spec gives every site 55%.
    siteTargets: HIGH_THREE.map(siteId => ({ siteId, target: { kind: 'atLeast' as const, value: 55 } })),
    dates: { smartDateLabel: 'Full school year', start: '2025-08-18', end: '2026-05-29' },
    purpose: 'Each of these high sites should keep lunch participation above 55%.',
    baseline: {
      status: 'available',
      values: [
        { siteId: 12, value: 55.9 },
        { siteId: 13, value: 54.8 },
        { siteId: 14, value: 53.6 },
      ],
      periodLabel: 'SY 2024–25',
      capturedAt: '2025-08-06T10:30:00',
    },
  },
  results: {
    health: null,
    progress: {
      variant: 'recurringIndividual',
      siteCount: 3,
      sitesMeetingCount: 2,
      sitesCannotMeetCount: 0,
      intervalNoun: 'month',
      requiredPercent: 80,
      requiredCountPerSite: 8,
      eligibleCountPerSite: 10,
    },
    intervals: null,
    siteSeries: HIGH_THREE.map(siteId => {
      const intervals = sy2526MonthlyRate(55, G15_SITE_ACTUALS[siteId]);
      return { siteId, siteName: siteName(siteId), intervals, trend: trendFrom(intervals, ...G15_SITE_TRENDS[siteId]) };
    }),
    siteBreakdown: {
      kind: 'individual',
      rows: [
        individualRow(12, 55.9, 57.1, 9, 10, 8, 10, null, 'met'),
        individualRow(13, 54.8, 55.4, 8, 10, 8, 10, null, 'met'),
        individualRow(14, 53.6, 54.8, 6, 10, 8, 10, null, 'notMet'),
      ],
    },
    trend: null,
    observations: [
      { tone: 'unfavorable', text: 'Not achieved: Hamilton High met 6 of 10 months, 2 short of the 8 required.' },
    ],
    history: [
      entry('2026-06-05T05:30:00', SYSTEM, 'Outcome updated', [{ field: 'Status', from: 'Active', to: 'Not Achieved' }]),
      entry('2025-08-08T09:00:00', MARCUS, 'Activated', [{ field: 'Status', from: 'Draft', to: 'Scheduled' }]),
      entry('2025-08-06T10:30:00', MARCUS, 'Created'),
    ],
    dataRefreshedAt: '2026-06-05T05:30:00',
  },
};

// ─── SY 2027–28 (future) ──────────────────────────────────────────────────────

/** G16 (spec §3): Lunch ≥ 31% during May 2028, All Sites, Combined. Draft cloned from G1; baseline Unavailable. */
const G16: Goal = {
  id: 'G16',
  state: 'draft',
  isRevised: false,
  originalDefinition: null,
  cancellation: null,
  clonedFromGoalId: 'G1',
  definition: {
    schoolYear: 2027,
    kpi: 'Lunch',
    measure: PARTICIPATION,
    target: { kind: 'atLeast', value: 31 },
    pattern: { kind: 'final', timing: { kind: 'window', start: '2028-05-01', end: '2028-05-26' } },
    sites: { selection: [ALL_SITES_ID], siteIds: ALL_SITE_IDS, label: 'All Sites' },
    scope: 'combined',
    dates: { smartDateLabel: 'Full school year', start: '2027-08-16', end: '2028-05-26' },
    purpose: 'Grow end-of-year lunch participation district-wide to strengthen reimbursement for next year’s budget.',
    baseline: { status: 'unavailable', periodLabel: 'May 2027', reason: 'SY 2026–27 May results are not recorded yet.' },
  },
  results: {
    health: null,
    progress: { variant: 'draft', missing: [] },
    intervals: null,
    siteSeries: null,
    siteBreakdown: { kind: 'notYetAvailable', reason: 'Available when measurement starts (May 1, 2028).' },
    trend: null,
    observations: [],
    history: [
      entry('2026-12-07T15:10:00', DANA, 'Cloned from', [{ field: 'Target', from: 'At least 30%', to: 'At least 31%' }], G1_STATEMENT, 'G1'),
    ],
    dataRefreshedAt: null,
  },
};

/** All mock goals, in catalog order. Read through goalsMockService, not directly. */
export const MOCK_GOALS: readonly Goal[] = [G1, G2, G3, G4, G5, G6, G7, G8, G9, G10, G11, G12, G13, G17, G14, G15, G16];
