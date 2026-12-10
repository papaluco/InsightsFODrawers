// NXT-78511 §9 card progress by variant (goals spec §2.3). No generic percent-complete bar.
// Renders precomputed facts; wording comes from ui/goalCardView.ts.
import React from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, Clock, Hourglass, MinusCircle, XCircle, type LucideIcon } from 'lucide-react';
import { Pill } from '../../../onboarding/components/ui/primitives';
import type { Goal, GoalProgress, SiteAchievement } from '../../types';
import {
  describePattern,
  formatTargetCondition,
  getBaselineText,
  getBaselineValueText,
  getCannotMeetLine,
  getGapText,
  getIndividualHeadline,
  getRangeGapText,
  getRangeLine,
  getRecurringLines,
  getRequirementLine,
  perIntervalSuffix,
  shouldShowIntervalStrip,
  SITE_ACHIEVEMENT_LABELS,
  type CardVariant,
} from '../../ui/goalCardView';
import { formatGoalDate, formatGoalMonthDay, formatGoalTarget, formatGoalValue, formatNeeded } from '../../ui/goalFormat';
import { FactLine, GapLine, GoalScale, IntervalStripWithLegend } from './GoalCardParts';
import { formatTargetSummary, hasCompleteTarget } from '../../ui/goalTargets';

type ProgressOf<V extends GoalProgress['variant']> = Extract<GoalProgress, { variant: V }>;

function progressAs<V extends GoalProgress['variant']>(goal: Goal, variant: V): ProgressOf<V> {
  const p = goal.results.progress;
  if (p.variant !== variant) throw new Error(`${goal.id}: expected ${variant} progress, got ${p.variant}`);
  return p as ProgressOf<V>;
}

/** The target value of an At least / At most goal; null for ranges or unentered values. */
function targetValue(goal: Goal): number | null {
  const t = goal.definition.target;
  return t && t.kind !== 'range' ? t.value : null;
}

/** The group baseline (combined or single site); null for individual goals or no baseline. */
function groupBaseline(goal: Goal): number | null {
  const b = goal.definition.baseline;
  if (b?.status !== 'available') return null;
  return b.values.find(v => v.siteId === null)?.value ?? null;
}

/** "Target ≥ $1,000 per week · Baseline $940 (Same weeks, SY 2025–26)". Shown on every non-draft card (§9). */
const TargetAndBaseline: React.FC<{ goal: Goal }> = ({ goal }) => {
  const { target } = goal.definition;
  const perInterval = perIntervalSuffix(goal);
  const baseline = getBaselineText(goal);
  const reason = goal.definition.baseline?.status === 'unavailable' ? goal.definition.baseline.reason : undefined;
  return (
    <FactLine title={reason}>
      {target && (
        <>
          {/* "Target ≥ 60%", or "Target ≥ 58–62% by site" for per-site targets (Phase 10 review). */}
          Target {formatTargetSummary(goal.definition, perInterval)} ·{' '}
        </>
      )}
      {baseline}
    </FactLine>
  );
};

/** "2 more successful weeks needed · 3 weeks left", "Every week must meet the target", "Each site needs 8 of 10 months". None once ended. */
const RequirementLine: React.FC<{ goal: Goal }> = ({ goal }) => {
  const line = getRequirementLine(goal);
  if (!line) return null;
  return <p className={`text-xs ${line.favorable === false ? 'font-medium text-insightsUnfavorable' : 'text-gray-600'}`}>{line.text}</p>;
};

const MeasurementStarts: React.FC<{ date: string }> = ({ date }) => (
  <p className="flex items-center gap-1.5 text-base font-semibold text-gray-800">
    <CalendarClock className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
    Measurement starts {formatGoalDate(date)}
  </p>
);

const PartialTag: React.FC<{ through: string | null }> = ({ through }) => (
  <span className="inline-flex items-center gap-1.5">
    <Pill tone="amber">Partial</Pill>
    {through && <span className="text-xs text-gray-500">through {formatGoalMonthDay(through)}</span>}
  </span>
);

/** a. Final result, rate (G6, G8). */
const FinalRate: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'finalRate');
  const unit = goal.definition.measure.unit;
  const target = targetValue(goal);
  const gap = getGapText(p.differenceFromTarget, goal.definition.target, unit);
  return (
    <>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-2xl font-semibold text-gray-900">{p.actual === null ? '—' : formatGoalValue(p.actual, unit)}</span>
        {p.isPartial && <PartialTag through={p.throughDate} />}
      </div>
      <GoalScale
        baseline={groupBaseline(goal)}
        target={target === null ? undefined : { value: target, label: formatTargetCondition(goal.definition.target!, unit) }}
        actual={p.actual}
        actualFavorable={gap?.favorable ?? null}
      />
      {gap && <GapLine gap={gap} />}
    </>
  );
};

/** b. Final result before its window (G1). Baseline and target, no actual. */
const FinalRateBeforeWindow: React.FC<{ goal: Goal }> = ({ goal }) => {
  const pattern = goal.definition.pattern;
  const start = pattern?.kind === 'final' ? (pattern.timing.kind === 'window' ? pattern.timing.start : pattern.timing.date) : null;
  const target = targetValue(goal);
  return (
    <>
      {start && <MeasurementStarts date={start} />}
      <GoalScale
        baseline={groupBaseline(goal)}
        target={target === null ? undefined : { value: target, label: formatTargetCondition(goal.definition.target!, goal.definition.measure.unit) }}
      />
    </>
  );
};

/** c. Final result, cumulative total (G9, G14): totals genuinely accumulate, so a fill bar from 0 to target. */
const FinalTotal: React.FC<{ goal: Goal; beforeWindow: boolean }> = ({ goal, beforeWindow }) => {
  const p = progressAs(goal, 'finalTotal');
  const unit = goal.definition.measure.unit;
  const target = targetValue(goal);
  const reached = p.remainingToTarget === 0;
  const fill = target && p.runningTotal !== null ? Math.min(100, (p.runningTotal / target) * 100) : 0;
  const pattern = goal.definition.pattern;
  const start = pattern?.kind === 'final' && pattern.timing.kind === 'window' ? pattern.timing.start : null;
  return (
    <>
      {beforeWindow && start ? (
        <MeasurementStarts date={start} />
      ) : (
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="text-2xl font-semibold text-gray-900">{p.runningTotal === null ? '—' : formatGoalValue(p.runningTotal, unit)}</span>
          {target !== null && <span className="text-sm text-gray-500">of {formatGoalTarget(target, unit)}</span>}
          {p.isPartial && <PartialTag through={p.throughDate} />}
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full bg-gray-100" aria-hidden="true">
        <div className={`h-full rounded-full ${reached ? 'bg-insightsFavorable' : 'bg-indigo-500'}`} style={{ width: `${fill}%` }} />
      </div>
      {!beforeWindow &&
        (reached ? (
          <GapLine gap={{ text: 'Target reached', favorable: true }} />
        ) : (
          p.remainingToTarget !== null && <p className="text-sm font-medium text-gray-700">Remaining {formatGoalValue(p.remainingToTarget, unit)}</p>
        ))}
    </>
  );
};

/** d. Final result on an endpoint date (G10). */
const FinalEndpoint: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'finalEndpoint');
  const unit = goal.definition.measure.unit;
  const pattern = goal.definition.pattern;
  const date = pattern?.kind === 'final' && pattern.timing.kind === 'endpoint' ? pattern.timing.date : null;
  const target = goal.definition.target;
  const gap = getGapText(p.differenceFromTarget, target, unit);
  const condition = target && target.kind !== 'range' && target.value !== null ? `(${target.kind === 'atLeast' ? 'at least' : 'at most'} ${formatGoalTarget(target.value, unit)})` : undefined;
  return (
    <>
      {date && (
        <p className="flex items-center gap-1.5 text-base font-semibold text-gray-800">
          <CalendarClock className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
          Measured on {formatGoalDate(date)}
        </p>
      )}
      {p.latestSnapshot && (
        <p className="text-sm text-gray-700">
          Latest snapshot <span className="font-semibold">{formatGoalValue(p.latestSnapshot.value, unit)}</span> · {formatGoalMonthDay(p.latestSnapshot.date)}
        </p>
      )}
      {gap && <GapLine gap={gap} suffix={condition} />}
    </>
  );
};

/** e. Recurring, combined or single site (G3, G4, G5, G7, G13, G17). */
const Recurring: React.FC<{ goal: Goal }> = ({ goal }) => {
  const r = progressAs(goal, 'recurring').recurring;
  const lines = getRecurringLines(r);
  const intervals = goal.results.intervals;
  return (
    <>
      {shouldShowIntervalStrip(intervals) && (
        <IntervalStripWithLegend intervals={intervals!} unit={goal.definition.measure.unit} condition={goal.definition.target?.kind ?? 'atLeast'} />
      )}
      <p className="flex flex-wrap items-center gap-x-2 text-sm font-medium text-gray-800">
        <span>{lines.evaluated}</span>
        {lines.awaiting && (
          <span className="inline-flex items-center gap-1 text-xs font-normal text-insightsNeutral">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {lines.awaiting}
          </span>
        )}
      </p>
      <RequirementLine goal={goal} />
    </>
  );
};

/** f. Range target (G11): strip, band text, and the latest value on a scale with the band shaded. */
const Range: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'range');
  const { target, pattern, measure } = goal.definition;
  const intervals = goal.results.intervals;
  const band = target?.kind === 'range' && target.min !== null && target.max !== null ? { min: target.min, max: target.max } : null;
  const bandGap = band && p.latestActual !== null ? getRangeGapText(p.latestActual, band.min, band.max, measure.unit) : null;
  return (
    <>
      {shouldShowIntervalStrip(intervals) && <IntervalStripWithLegend intervals={intervals!} unit={measure.unit} condition="range" />}
      {target && <p className="text-sm font-medium text-gray-800">{getRangeLine(target, pattern, p.recurring, measure.unit)}</p>}
      {p.latestActual !== null && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-gray-600">
          <span>
            Latest {formatGoalValue(p.latestActual, measure.unit)}
            {p.latestPeriodLabel && ` (${p.latestPeriodLabel})`}
          </span>
          {bandGap && (
            <span className={`inline-flex items-center gap-1 font-medium ${bandGap.favorable ? 'text-insightsFavorable' : 'text-insightsUnfavorable'}`}>
              {bandGap.favorable ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <XCircle className="h-3.5 w-3.5" aria-hidden="true" />}
              {bandGap.text}
            </span>
          )}
        </p>
      )}
      {band && (
        <GoalScale
          baseline={groupBaseline(goal)}
          band={{ ...band, label: formatTargetCondition(target!, measure.unit) }}
          actual={p.latestActual}
          actualFavorable={bandGap?.favorable ?? null}
        />
      )}
      <RequirementLine goal={goal} />
    </>
  );
};

const SITE_CHIP: Record<SiteAchievement, { icon: LucideIcon; className: string }> = {
  meeting: { icon: CheckCircle2, className: 'border-insightsFavorable text-insightsFavorable' },
  met: { icon: CheckCircle2, className: 'border-insightsFavorable text-insightsFavorable' },
  belowStillAchievable: { icon: MinusCircle, className: 'border-insightsNeutral text-insightsNeutral' },
  cannotMeet: { icon: XCircle, className: 'border-insightsUnfavorable text-insightsUnfavorable' },
  notMet: { icon: XCircle, className: 'border-insightsUnfavorable text-insightsUnfavorable' },
};

/** g. Recurring, individual (G2, G15): sites meeting the requirement. Never a combined actual. */
const RecurringIndividual: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'recurringIndividual');
  const rows = goal.results.siteBreakdown?.kind === 'individual' ? goal.results.siteBreakdown.rows : [];
  const cannot = getCannotMeetLine(p.sitesCannotMeetCount);
  return (
    <>
      <p className="text-sm font-semibold text-gray-800">{getIndividualHeadline(p.sitesMeetingCount, p.siteCount, goal.state)}</p>
      <ul className="flex flex-wrap gap-1.5" aria-label="Sites">
        {rows.map(row => {
          const { icon: Icon, className } = SITE_CHIP[row.achievement];
          const tip = `${row.siteName}: ${SITE_ACHIEVEMENT_LABELS[row.achievement]} (${row.metCount} of ${row.evaluatedCount} ${p.intervalNoun}s met; ${formatNeeded(row.requiredCount, row.eligibleCount)})`;
          return (
            <li key={row.siteId} title={tip} aria-label={tip} className={`flex h-6 w-6 items-center justify-center rounded-md border bg-white ${className}`}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            </li>
          );
        })}
      </ul>
      {cannot && (
        <p className="flex items-center gap-1 text-xs font-medium text-insightsUnfavorable">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          {cannot}
        </p>
      )}
      <RequirementLine goal={goal} />
    </>
  );
};

/** h. Draft (G12, G16): configuration so far, what's missing, Continue setup. No achievement. */
const Draft: React.FC<{ goal: Goal; onContinueSetup: () => void }> = ({ goal, onContinueSetup }) => {
  const p = progressAs(goal, 'draft');
  const { measure, target, pattern } = goal.definition;
  const hasTargetValue = hasCompleteTarget(goal.definition);
  return (
    <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-gray-500">Measure</dt>
        <dd className="text-gray-800">{measure.label}</dd>
        {target && hasTargetValue && (
          <>
            <dt className="text-gray-500">Target</dt>
            <dd className="text-gray-800">{formatTargetSummary(goal.definition)}</dd>
          </>
        )}
        {pattern && (
          <>
            <dt className="text-gray-500">Measurement</dt>
            <dd className="text-gray-800">{describePattern(pattern)}</dd>
          </>
        )}
        <dt className="text-gray-500">Baseline</dt>
        <dd className="text-gray-800">{getBaselineValueText(goal)}</dd>
      </dl>
      {p.missing.length > 0 && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-insightsNeutral">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Missing: {p.missing.join(', ')}
        </p>
      )}
      {/* A cancelled Draft keeps its configuration on record but can't be continued (§8.4). */}
      {goal.state === 'draft' && (
        <button
          type="button"
          data-card-ignore
          onClick={onContinueSetup}
          className="self-start rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          Continue setup
        </button>
      )}
    </>
  );
};

/** j. Cancelled: the reason stays readable (the date is in the footer); the results through cancellation are muted. */
const CancelReason: React.FC<{ goal: Goal }> = ({ goal }) =>
  goal.cancellation?.reason ? (
    <p className="line-clamp-1 text-xs text-gray-600" title={goal.cancellation.reason}>
      Reason: {goal.cancellation.reason}
    </p>
  ) : null;

interface GoalCardProgressProps {
  goal: Goal;
  variant: CardVariant;
  beforeWindow: boolean;
  onContinueSetup: () => void;
}

/** k. A goal just activated: nothing recorded yet (Phase 8). */
const NoResults: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'noResults');
  return (
    <>
      <p className="flex items-center gap-1.5 text-base font-semibold text-gray-800">
        <Clock className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
        No results yet
      </p>
      {p.expectedAfter && <p className="text-sm text-gray-600">First results expected after {formatGoalMonthDay(p.expectedAfter)}</p>}
    </>
  );
};

/**
 * l. Activated after its first interval or window had finished (backdated, BRD §6.1) or after it ended (§8.2):
 * the engine evaluates the recorded data straight away (Phase 9 review).
 */
const Evaluating: React.FC<{ goal: Goal }> = ({ goal }) => {
  const p = progressAs(goal, 'evaluating');
  return (
    <p className="flex items-center gap-1.5 text-base font-semibold text-gray-800">
      <Hourglass className="h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
      {p.ended ? 'Evaluating results…' : `Evaluating results since ${formatGoalMonthDay(p.since)}…`}
    </p>
  );
};

export const GoalCardProgress: React.FC<GoalCardProgressProps> = ({ goal, variant, beforeWindow, onContinueSetup }) => {
  if (variant === 'draft') {
    return (
      <>
        {goal.state === 'cancelled' && <CancelReason goal={goal} />}
        <Draft goal={goal} onContinueSetup={onContinueSetup} />
      </>
    );
  }
  if (variant === 'noResults' || variant === 'evaluating') {
    return (
      <>
        <div className="flex flex-col gap-2">
          {variant === 'noResults' ? <NoResults goal={goal} /> : <Evaluating goal={goal} />}
        </div>
        <TargetAndBaseline goal={goal} />
      </>
    );
  }

  const body = (() => {
    switch (variant) {
      case 'finalRate':
        return <FinalRate goal={goal} />;
      case 'finalRateBeforeWindow':
        return <FinalRateBeforeWindow goal={goal} />;
      case 'finalTotal':
        return <FinalTotal goal={goal} beforeWindow={beforeWindow} />;
      case 'finalEndpoint':
        return <FinalEndpoint goal={goal} />;
      case 'recurring':
        return <Recurring goal={goal} />;
      case 'range':
        return <Range goal={goal} />;
      case 'recurringIndividual':
        return <RecurringIndividual goal={goal} />;
    }
  })();

  const cancelled = goal.state === 'cancelled';
  return (
    <>
      {cancelled && <CancelReason goal={goal} />}
      {/* i. Completed goals carry their outcome on the status chip (Phase 5 review), so no outcome line here. */}
      <div className={`flex flex-col gap-2 ${cancelled ? 'opacity-60' : ''}`}>{body}</div>
      <TargetAndBaseline goal={goal} />
    </>
  );
};
