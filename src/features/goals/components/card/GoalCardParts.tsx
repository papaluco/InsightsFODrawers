// Small building blocks for goal cards (NXT-78511): interval strip, scale, and labeled lines.
// Status is never shown by color alone: every square has an icon or shape, every line has an icon or text (§15.2).
import React from 'react';
import { AlertTriangle, Check, CheckCircle2, Clock, Slash, X, type LucideIcon } from 'lucide-react';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import type { IntervalResult, IntervalResultStatus, MeasureUnit, TargetCondition } from '../../types';
import { getIntervalTooltip, getScaleDomain, scalePosition } from '../../ui/goalCardView';

const SQUARE_STYLE: Record<IntervalResultStatus, { className: string; icon: LucideIcon | null }> = {
  met: { className: 'border-insightsFavorable text-insightsFavorable', icon: Check },
  notMet: { className: 'border-insightsUnfavorable text-insightsUnfavorable', icon: X },
  awaitingData: { className: 'border-insightsNeutral text-insightsNeutral', icon: Clock },
  pending: { className: 'border-gray-300', icon: null },
  // In progress: dashed outline, half filled.
  inProgress: { className: 'border-dashed border-gray-400 overflow-hidden', icon: null },
  excluded: { className: 'border-gray-200 bg-gray-50 text-gray-400', icon: Slash },
};

interface IntervalStripProps {
  intervals: IntervalResult[];
  unit: MeasureUnit;
  condition: TargetCondition['kind'];
  /** 'lg' (about 20px squares) for the details drawer. */
  size?: 'sm' | 'lg';
  /** Drawer: squares become buttons that jump to their row in the interval table. */
  onSelect?: (intervalStart: string) => void;
}

/** One square per interval in date order (§2.3e). Each square's tooltip has the dates, actual vs target and proration. */
export const IntervalStrip: React.FC<IntervalStripProps> = ({ intervals, unit, condition, size = 'sm', onSelect }) => {
  const box = size === 'lg' ? 'h-5 w-5' : 'h-4 w-4';
  const icon = size === 'lg' ? 'h-3.5 w-3.5' : 'h-3 w-3';
  return (
    <ul className="flex flex-wrap gap-1" aria-label="Results by interval">
      {intervals.map(interval => {
        const { className, icon: Icon } = SQUARE_STYLE[interval.result];
        const tooltip = getIntervalTooltip(interval, unit, condition);
        const content = (
          <>
            {Icon && <Icon className={icon} strokeWidth={3} aria-hidden="true" />}
            {interval.result === 'inProgress' && <span className="absolute inset-y-0 left-0 w-1/2 bg-gray-300" aria-hidden="true" />}
          </>
        );
        const square = `relative flex ${box} items-center justify-center overflow-hidden rounded-[3px] border bg-white ${className}`;
        return onSelect ? (
          <li key={interval.start}>
            <button
              type="button"
              title={tooltip}
              aria-label={`${tooltip}. Show in table`}
              onClick={() => onSelect(interval.start)}
              className={`${square} transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50`}
            >
              {content}
            </button>
          </li>
        ) : (
          <li key={interval.start} title={tooltip} aria-label={tooltip} className={square}>
            {content}
          </li>
        );
      })}
    </ul>
  );
};

const LEGEND_ORDER: Array<[IntervalResultStatus, string]> = [
  ['met', 'Met'],
  ['notMet', 'Not met'],
  ['awaitingData', 'Awaiting data'],
  ['inProgress', 'In progress'],
  ['pending', 'Pending'],
  ['excluded', 'Excluded (no operating days)'],
];

/** One legend square, drawn exactly like the strip's. */
const LegendSquare: React.FC<{ status: IntervalResultStatus }> = ({ status }) => {
  const { className, icon: Icon } = SQUARE_STYLE[status];
  return (
    <span className={`relative flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border bg-white ${className}`} aria-hidden="true">
      {Icon && <Icon className="h-3 w-3" strokeWidth={3} />}
      {status === 'inProgress' && <span className="absolute inset-y-0 left-0 w-1/2 bg-gray-300" />}
    </span>
  );
};

/** Strip legend (Phase 5 review), shown behind an info icon so it never takes space on the card. */
export const IntervalLegend: React.FC = () => (
  <span className="grid grid-cols-2 gap-x-4 gap-y-1.5">
    {LEGEND_ORDER.map(([status, label]) => (
      <span key={status} className="flex items-center gap-1.5">
        <LegendSquare status={status} />
        {label}
      </span>
    ))}
  </span>
);

/** The strip with its legend InfoTip first, so the tooltip opens across the card rather than past its edge. */
export const IntervalStripWithLegend: React.FC<IntervalStripProps> = props => (
  <div className="flex items-start gap-1.5">
    <span data-card-ignore className="inline-flex pt-px">
      <InfoTip label="What the squares mean">
        <IntervalLegend />
      </InfoTip>
    </span>
    <IntervalStrip {...props} />
  </div>
);

interface GoalScaleProps {
  baseline?: number | null;
  /** Target tick (value targets) and its label, e.g. "≥ 29.5%". */
  target?: { value: number; label: string };
  /** Shaded band (range targets) and its label, e.g. "10–14 days". */
  band?: { min: number; max: number; label: string };
  actual?: number | null;
  /** Colors the actual marker; null = neutral. */
  actualFavorable?: boolean | null;
}

/**
 * Compact horizontal scale (§2.3a, f): baseline tick, target tick or shaded band, actual marker.
 * Decorative (aria-hidden): the same facts are in the text around it.
 */
export const GoalScale: React.FC<GoalScaleProps> = ({ baseline, target, band, actual, actualFavorable }) => {
  const values = [baseline, target?.value, band?.min, band?.max, actual].filter((v): v is number => typeof v === 'number');
  if (values.length === 0) return null;
  const domain = getScaleDomain(values);
  const at = (v: number) => scalePosition(v, domain);
  const targetPos = target ? at(target.value) : null;
  const baselinePos = baseline != null ? at(baseline) : null;
  // Hide the baseline label when it would collide with the target or band label; the baseline line below still says it.
  const labelAnchor = targetPos ?? (band ? (at(band.min) + at(band.max)) / 2 : null);
  const showBaselineLabel = baselinePos !== null && (labelAnchor === null || Math.abs(baselinePos - labelAnchor) > 22);
  const markerColor = actualFavorable == null ? 'bg-insightsNeutral' : actualFavorable ? 'bg-insightsFavorable' : 'bg-insightsUnfavorable';

  return (
    <div className="relative mx-1 h-9" aria-hidden="true">
      <div className="absolute inset-x-0 top-2 h-1.5 rounded-full bg-gray-100" />
      {band && <div className="absolute top-2 h-1.5 bg-indigo-200" style={{ left: `${at(band.min)}%`, width: `${at(band.max) - at(band.min)}%` }} />}
      {baselinePos !== null && (
        <>
          <div className="absolute top-1 h-3.5 w-px bg-gray-400" style={{ left: `${baselinePos}%` }} />
          {showBaselineLabel && (
            <span className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[10px] text-gray-400" style={{ left: `${baselinePos}%` }}>
              Baseline
            </span>
          )}
        </>
      )}
      {targetPos !== null && target && (
        <>
          <div className="absolute top-0.5 h-4 w-0.5 -translate-x-1/2 bg-gray-700" style={{ left: `${targetPos}%` }} />
          <span className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-gray-700" style={{ left: `${targetPos}%` }}>
            {target.label}
          </span>
        </>
      )}
      {band && labelAnchor !== null && (
        <span className="absolute top-5 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-indigo-700" style={{ left: `${labelAnchor}%` }}>
          {band.label}
        </span>
      )}
      {actual != null && (
        <div className={`absolute top-1 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white shadow ${markerColor}`} style={{ left: `${at(actual)}%` }} />
      )}
    </div>
  );
};

/** Distance from target with an icon: favorable check or unfavorable warning, in the insights tokens. */
export const GapLine: React.FC<{ gap: { text: string; favorable: boolean }; suffix?: string }> = ({ gap, suffix }) => {
  const Icon = gap.favorable ? CheckCircle2 : AlertTriangle;
  return (
    <p className={`flex items-center gap-1.5 text-sm font-medium ${gap.favorable ? 'text-insightsFavorable' : 'text-insightsUnfavorable'}`}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>
        {gap.text}
        {suffix && <span className="font-normal text-gray-500"> {suffix}</span>}
      </span>
    </p>
  );
};

/** A muted fact line, e.g. "Target ≥ $1,000 per week · Baseline $940 (Same weeks, SY 2025–26)". */
export const FactLine: React.FC<{ children: React.ReactNode; title?: string }> = ({ children, title }) => (
  <p className="text-xs text-gray-500 leading-snug" title={title}>
    {children}
  </p>
);
