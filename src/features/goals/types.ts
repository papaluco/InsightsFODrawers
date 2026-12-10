/**
 * Insights Goals (NXT-78508) — data shapes for the UI-only prototype.
 *
 * This file is a handoff reference for the dev team. It follows the goals spec
 * (docs/goals/goals-spec.md §3) and the BRD logical model (§11.1).
 *
 * Two kinds of data live here:
 *  1. The goal itself: its saved definition and lifecycle (what the user configured).
 *  2. Precomputed display data (GoalResults): what the calculation engine would
 *     produce in production. In the prototype it is hardcoded in mock data, and the
 *     UI only formats it; it never calculates outcomes.
 *
 * Conventions:
 *  - No Data is `null`, never 0 (spec §1, BRD §6.2).
 *  - Values are in the measure's own units: percent as 29.4 (not 0.294), dollars as 1000.
 *  - Dates are calendar dates ("YYYY-MM-DD"); timestamps are local ISO date-times.
 */

import type { IsoDate } from '../../utils/dateOnly';
import type { SiteSelection } from '../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../types/kpiTypes';

/** Local date-time, e.g. "2026-12-09T05:30:00". */
export type IsoDateTime = string;

/** School year by its start year: SY 2026–27 → 2026 (same convention as BenchmarkRow). */
export type SchoolYear = number;

// ─── Definition: what the user configures (NXT-78516, BRD §5) ──────────────────

/**
 * How a KPI value is built for this goal, which decides how progress is shown (spec §2.3):
 *  - rate: a ratio over a period (participation %, Waste %, MPLH, turnover days)
 *  - total: a running sum (Revenue $, Meals)
 *  - snapshot: a point-in-time value (Inventory Value)
 */
export type MeasureAggregation = 'rate' | 'total' | 'snapshot';

export type MeasureUnit = 'percent' | 'dollars' | 'count' | 'mplh' | 'days';

export interface GoalMeasure {
  aggregation: MeasureAggregation;
  unit: MeasureUnit;
  /** Shown in the definition, e.g. "Participation rate (%)" or "Waste (% of food cost)". Waste can be dollars or percent (§5.2). */
  label: string;
}

/**
 * Target condition (§5.5): At least, At most, or Within a range.
 * A `null` value means "not entered yet" and only appears on Draft goals.
 */
export type TargetCondition =
  | { kind: 'atLeast'; value: number | null }
  | { kind: 'atMost'; value: number | null }
  | { kind: 'range'; min: number | null; max: number | null };

/** How often a recurring goal is checked (§7.1). The mock catalog uses weekly and monthly; setup offers all five. */
export type Cadence = 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'semester';

/** Recurring goals only (§7.1): every interval must meet the target, or at least N% of eligible intervals. */
export type SuccessRequirement =
  | { kind: 'everyInterval' }
  | { kind: 'percentOfIntervals'; percent: number };

/**
 * Measurement pattern (§7.1):
 *  - Recurring interval: the target is checked every week or month.
 *  - Final result: one result, over a measurement window (rate or cumulative total)
 *    or on an endpoint date (snapshot KPIs such as Inventory Value).
 */
export type MeasurementPattern =
  | { kind: 'recurring'; cadence: Cadence; successRequirement: SuccessRequirement }
  | { kind: 'final'; timing: { kind: 'window'; start: IsoDate; end: IsoDate } | { kind: 'endpoint'; date: IsoDate } };

/** Individual: each site must meet the target. Combined: the selected sites meet it together (§5.4). */
export type GoalScope = 'individual' | 'combined';

export interface GoalSites {
  /** The selection as the site picker emits it (0 = All, 101–105 = site types, 1–18 = sites). */
  selection: SiteSelection;
  /** Resolved site IDs, ascending. */
  siteIds: number[];
  /** Label in Sites wording, e.g. "All Sites", "Elementary Sites", "Roosevelt High". Never "Schools". */
  label: string;
}

export interface GoalDates {
  /** The smart-date preset chosen in setup, e.g. "Full school year", or "Custom" (§5.6). */
  smartDateLabel: string;
  start: IsoDate;
  end: IsoDate;
}

/** One baseline value: the whole group (combined or single site) or one site (individual goals). */
export interface BaselineValue {
  /** null = the group as a whole; a site ID for one site of an individual goal. */
  siteId: number | null;
  value: number | null;
}

/** Baseline (§6): the historical actual the target is set against. Unavailable shows "Unavailable", never 0 (§6.2). */
export type GoalBaseline =
  | {
      status: 'available';
      values: BaselineValue[];
      /** The historical period, e.g. "SY 2025–26" or "Oct 2025". */
      periodLabel: string;
      capturedAt: IsoDateTime;
    }
  | { status: 'unavailable'; periodLabel: string; reason: string };

/**
 * A goal's saved answers (BRD §11.1). On Drafts, anything not answered yet is `null`.
 */
/** One site's own target on an individual goal (Phase 10 review). Same condition kind as the goal's `target`. */
export interface SiteTarget {
  siteId: number;
  target: TargetCondition;
}

export interface GoalDefinition {
  schoolYear: SchoolYear;
  kpi: ComparisonKpiKey;
  measure: GoalMeasure;
  /**
   * The target condition. On an individual goal with per-site targets (`siteTargets`), it carries the condition kind
   * and the value only when every site has the same target (otherwise the value is null; read `siteTargets`).
   */
  target: TargetCondition | null;
  /**
   * Individual goals (each site measured on its own): each site's own target (Phase 10 review). Absent or null for
   * combined and single-site goals, which have one target. Read through ui/goalTargets.ts.
   */
  siteTargets?: SiteTarget[] | null;
  pattern: MeasurementPattern | null;
  sites: GoalSites;
  /** null when one site is selected (the question isn't asked) or not answered yet. */
  scope: GoalScope | null;
  dates: GoalDates | null;
  /** "Why is this goal important?" */
  purpose: string | null;
  baseline: GoalBaseline | null;
}

// ─── Lifecycle (NXT-78520, BRD §8) ─────────────────────────────────────────────

export type GoalState =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'achieved'
  | 'notAchieved'
  | 'unableToEvaluate'
  | 'cancelled';

export interface GoalCancellation {
  cancelledOn: IsoDate;
  cancelledBy: string;
  reason: string | null;
}

export interface Goal {
  id: string;
  state: GoalState;
  definition: GoalDefinition;
  /** Shows the Revised badge (§8.3). */
  isRevised: boolean;
  /** The definition as first activated; only on revised goals (drawer "Original vs Current"). */
  originalDefinition: GoalDefinition | null;
  cancellation: GoalCancellation | null;
  /** Set on goals created by Clone (§12). */
  clonedFromGoalId: string | null;
  results: GoalResults;
}

// ─── Precomputed display data (NXT-78511 cards, NXT-78517 drawer) ──────────────

/**
 * Counts behind "13 of 15 evaluated weeks met · 87% achieved · 80% required" (§9), and
 * "15 of 18 needed" (requiredCount of eligibleCount), which the card shows so a goal like
 * G5 (80% achieved, 80% required, but 10 of 12 needed) doesn't read as met.
 */
export interface RecurringSummary {
  intervalNoun: 'week' | 'month';
  /** Intervals in the goal dates that have operating days. Excluded intervals don't count. */
  eligibleCount: number;
  /** Met intervals needed to achieve the goal. */
  requiredCount: number;
  /** 100 for "every interval". */
  requiredPercent: number;
  metCount: number;
  notMetCount: number;
  awaitingDataCount: number;
  /** metCount + notMetCount: completed intervals with data. */
  evaluatedCount: number;
  /** metCount / evaluatedCount, rounded; null before any interval is evaluated. */
  achievedPercent: number | null;
  /** Intervals still to come: in progress + pending. */
  remainingCount: number;
  /** More met intervals needed to achieve the goal; null once the goal has an outcome. */
  stillNeededCount: number | null;
}

/** Card progress, by variant (spec §2.3). There is no generic percent-complete bar. */
export type GoalProgress =
  /** Final result, rate. Before the window there is no actual ("Measurement starts …"); during it the actual is Partial. */
  | {
      variant: 'finalRate';
      actual: number | null;
      isPartial: boolean;
      /** Last date with data in the window. */
      throughDate: IsoDate | null;
      /** actual − target in the measure's units; null when there is no actual. */
      differenceFromTarget: number | null;
    }
  /** Final result, cumulative total: running total, remaining amount, Partial until the window ends. */
  | {
      variant: 'finalTotal';
      runningTotal: number | null;
      /** Amount still needed to reach the target; 0 when reached; null before the window. */
      remainingToTarget: number | null;
      isPartial: boolean;
      throughDate: IsoDate | null;
    }
  /** Final result on an endpoint date (inventory): latest snapshot until the endpoint. */
  | {
      variant: 'finalEndpoint';
      latestSnapshot: { value: number; date: IsoDate } | null;
      differenceFromTarget: number | null;
    }
  /** Range target: latest actual against the band, plus the recurring counts. */
  | {
      variant: 'range';
      latestActual: number | null;
      latestPeriodLabel: string | null;
      isInsideBand: boolean | null;
      recurring: RecurringSummary;
    }
  /** Recurring, combined or single site. */
  | { variant: 'recurring'; recurring: RecurringSummary }
  /** Recurring, individual: sites meeting the requirement so far. Never a combined actual. */
  | {
      variant: 'recurringIndividual';
      siteCount: number;
      /** Sites currently on track (or, once ended, that met the requirement). */
      sitesMeetingCount: number;
      /** Sites that can no longer meet the requirement (flagged on the card). Always 0 once the goal ended. */
      sitesCannotMeetCount: number;
      intervalNoun: 'week' | 'month';
      requiredPercent: number;
      /** Each site needs requiredCountPerSite of eligibleCountPerSite intervals ("8 of 10 needed per site"); per-site counts are in the site rows. */
      requiredCountPerSite: number;
      eligibleCountPerSite: number;
    }
  /** Draft: configuration only, no achievement. */
  | { variant: 'draft'; missing: string[] }
  /** Activated or scheduled, but nothing recorded yet (a goal just created in setup). */
  | { variant: 'noResults'; expectedAfter: IsoDate | null }
  /**
   * Activated with dates already under way (§6.1 backdated) or already over (§8.2): the engine evaluates the
   * recorded data straight away. `ended` = the goal ended before it was activated.
   */
  | { variant: 'evaluating'; since: IsoDate; ended: boolean };

/**
 * Interval result labels (§7.2–7.4):
 *  met / notMet: evaluated · awaitingData: completed, data not yet received ·
 *  pending: future · inProgress: current, unfinished · excluded: no operating days.
 */
export type IntervalResultStatus = 'met' | 'notMet' | 'awaitingData' | 'pending' | 'inProgress' | 'excluded';

export type IntervalTarget = { kind: 'value'; value: number } | { kind: 'range'; min: number; max: number };

export interface IntervalResult {
  /** "Week of Aug 17" or "Aug 2026". */
  label: string;
  /** Clipped to the goal dates (Aug 17–31 for a goal that starts Aug 17). */
  start: IsoDate;
  end: IsoDate;
  actual: number | null;
  /** The target for this interval: the prorated value where applicable. */
  target: IntervalTarget;
  /** Totals targets are prorated for short weeks (§7.3). */
  isProrated: boolean;
  /** Operating days in the interval, and in a normal full interval, when prorated or excluded. */
  operatingDays: number | null;
  fullOperatingDays: number | null;
  /** The interval only partly falls in the goal dates (rates are not prorated, only flagged). */
  isPartial: boolean;
  result: IntervalResultStatus;
  /** Short reason, e.g. "Thanksgiving: 2 operating days" or "Sales data not received". */
  note: string | null;
}

export type TrendLabel = 'improving' | 'stable' | 'worsening' | 'notEnoughData';

export interface TrendPoint {
  label: string;
  actual: number | null;
  target: IntervalTarget | null;
  isPartial: boolean;
  /** Final-result goals: the point falls inside the measurement window (shaded on the chart). */
  inWindow?: boolean;
  /** Endpoint goals: the measurement date (marked on the chart; no actual yet). */
  isMeasurementDate?: boolean;
}

/**
 * Trend (§10.4). Recurring goals chart their intervals; `points` is for final-result goals
 * (monthly or weekly context, snapshots). The label, direction and sentence are precomputed.
 */
export interface GoalTrend {
  points: TrendPoint[];
  label: TrendLabel;
  /** Which way the values moved: drawn with TrendIndicator, colored by whether that is good for this goal. null when there isn't enough data. */
  direction: 'up' | 'down' | 'flat' | null;
  /** One plain-language sentence, e.g. "Down 1.6 pts from Sep to Nov over 3 completed months." */
  sentence: string;
  /** Points are context outside the measurement window, not part of the result (G1). */
  isContextOnly: boolean;
}

/** One precomputed observation (§10.5), shown with an icon for its tone. */
export interface GoalObservation {
  tone: 'favorable' | 'unfavorable' | 'neutral';
  text: string;
}

/** Per-site series for individual goals: the drawer asks for one site first (§10). */
export interface SiteSeries {
  siteId: number;
  siteName: string;
  intervals: IntervalResult[];
  trend: GoalTrend;
}

/**
 * Where a site stands against an individual goal's requirement:
 * on track or below-but-achievable while running; met / not met once ended.
 */
export type SiteAchievement = 'meeting' | 'belowStillAchievable' | 'cannotMeet' | 'met' | 'notMet';

export interface IndividualSiteRow {
  siteId: number;
  siteName: string;
  baseline: number | null;
  /** Goal-to-date actual. */
  actual: number | null;
  metCount: number;
  evaluatedCount: number;
  /** Met intervals this site needs, of its eligible intervals: "8 of 10 needed". */
  requiredCount: number;
  eligibleCount: number;
  /** More met intervals this site needs while the goal runs; null once it has ended. */
  stillNeededCount: number | null;
  achievement: SiteAchievement;
}

/** Combined goals show each site's part in the group result, never per-site pass/fail (§10). */
export interface CombinedSiteRow {
  siteId: number;
  siteName: string;
  /** The weight behind the group result (eligible student-days, food cost $, …); see volumeLabel. */
  volume: number;
  /** Share of the group's volume (rates) or of the group total (totals), in %. */
  shareOfGroupPercent: number;
  actual: number | null;
  /** Site actual − target, in the measure's units (percentage points for %). null for totals. */
  differenceFromTarget: number | null;
  /**
   * The site's part of the group's distance from the target, in the measure's units:
   * share × (site actual − target). Rows add up to the group's difference. null for totals.
   */
  contributionToGap: number | null;
}

/** One period of a combined breakdown: goal to date, one completed interval, or the measurement window (§10.2). */
export interface CombinedBreakdownPeriod {
  id: string;
  /** "Goal to date (Aug 17 – Nov 30)", "Oct 2026", "Measurement window (Oct 1–30, 2026)". */
  label: string;
  groupActual: number;
  target: number;
  rows: CombinedSiteRow[];
}

export type SiteBreakdown =
  | { kind: 'individual'; rows: IndividualSiteRow[] }
  | {
      kind: 'combined';
      /** What a row's volume is, e.g. "Eligible student-days", "Food cost ($)", "Meals served". */
      volumeLabel: string;
      /** The period the drawer shows first. */
      defaultPeriodId: string;
      periods: CombinedBreakdownPeriod[];
    }
  /** Multi-site goals without results yet (before the window, Drafts). */
  | { kind: 'notYetAvailable'; reason: string };

export type HistoryAction =
  | 'Created'
  | 'Activated'
  | 'Edited'
  | 'Revised'
  | 'Baseline changed'
  | 'Cloned from'
  | 'Bulk updated'
  | 'Cancelled'
  | 'Outcome updated';

export interface HistoryChange {
  field: string;
  from: string;
  to: string;
}

/** One history entry (spec §4, BRD §11). Newest first in the drawer. */
export interface HistoryEntry {
  at: IsoDateTime;
  /** User name, or "System" for automated outcome changes. */
  actor: string;
  action: HistoryAction;
  changes: HistoryChange[];
  note: string | null;
  /** Another goal this entry refers to, e.g. the source of "Cloned from" (links in the drawer). */
  relatedGoalId: string | null;
}

/**
 * How a running goal (Active or Scheduled) is doing today, from its current results against its target. Not a
 * forecast: it never says whether the goal will succeed, only where it stands now (Phase 10 review).
 *  - meeting: currently meeting the target or the requirement so far
 *  - notMeeting: currently short of the target or the requirement, but it can still succeed
 *  - cannotSucceed: the requirement can no longer be met (e.g. a site of an individual goal can't reach it)
 *  - notMeasured: nothing to judge yet (before the measurement window or start, or no results recorded)
 * PRODUCTION NOTE: the engine sets this from the same facts the cards show; the exact rule needs product sign-off.
 */
export type GoalHealth = 'meeting' | 'notMeeting' | 'cannotSucceed' | 'notMeasured';

/** Everything the engine would calculate, precomputed for the prototype. */
export interface GoalResults {
  /** Running goals only; null for Drafts, finished, cancelled and evaluating goals. */
  health: GoalHealth | null;
  progress: GoalProgress;
  /** Recurring combined/single-site goals. null otherwise. */
  intervals: IntervalResult[] | null;
  /** Individual goals: one series per site. null otherwise. */
  siteSeries: SiteSeries[] | null;
  /** Multi-site goals. null for single-site goals. */
  siteBreakdown: SiteBreakdown | null;
  /** Combined/single-site goals. Individual goals use siteSeries[].trend. */
  trend: GoalTrend | null;
  /** 1–3 precomputed observations (§10.5): remaining gap, required performance, successes still needed, top contributors, or the outcome. */
  observations: GoalObservation[];
  /** Newest first. */
  history: HistoryEntry[];
  /** null for Drafts. */
  dataRefreshedAt: IsoDateTime | null;
}
