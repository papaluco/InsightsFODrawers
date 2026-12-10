// NXT-78517 §10.4 Trend. Recharts ComposedChart with the shared Insights trend styles (as ComparisonTrendChart).
// Met / not met use the insights colors AND a shape difference (filled circle vs hollow diamond; solid vs hatched bar).
import React, { useId, useState } from 'react';
import { Clock } from 'lucide-react';
import { Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import TrendIndicator from '../../../../components/Common/TrendIndicator';
import {
  TREND_AXIS_TICK,
  TREND_GRID_PROPS,
  TREND_TARGET_LINE_COLOR,
  TREND_TOOLTIP_CONTENT_STYLE,
  TREND_TOOLTIP_CURSOR,
} from '../../../../components/Common/charts/trendChartStyles';
import { useInsightsPreferencesStore } from '../../../../store/useInsightsPreferencesStore';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import type { Goal, MeasureUnit } from '../../types';
import { getTrendChartModel, getTrendHeader, type TrendChartModel, type TrendChartRow } from '../../ui/goalTrendView';
import { GoalsExportMenu } from './GoalsExportMenu';

const NEUTRAL_LINE = '#4f46e5';
const WINDOW_FILL = '#eef2ff';
const GAP_FILL = '#f3f4f6';

function axisValue(value: number, unit: MeasureUnit): string {
  switch (unit) {
    case 'percent':
      return `${Number(value.toFixed(1))}%`;
    case 'dollars':
      return Math.abs(value) >= 10000 ? `$${Math.round(value / 1000)}k` : `$${Math.round(value).toLocaleString('en-US')}`;
    case 'count':
      return Math.abs(value) >= 10000 ? `${Math.round(value / 1000)}k` : Math.round(value).toLocaleString('en-US');
    case 'mplh':
      return value.toFixed(1);
    case 'days':
      return `${Number(value.toFixed(1))}`;
  }
}

interface DotProps {
  cx?: number;
  cy?: number;
  payload?: TrendChartRow;
}

const TrendChart: React.FC<{ model: TrendChartModel; label: string }> = ({ model, label }) => {
  const colors = useInsightsPreferencesStore(s => s.colors);
  const hatchId = `goal-hatch-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const manyTicks = model.rows.length > 12;
  const hasRecurringResults = model.rows.some(r => r.status === 'met' || r.status === 'notMet');
  // Context-only lines (G1 before its window) stay gray, so they never read as the result.
  const contextOnly = model.rows.every(r => r.actual === null || r.status === 'context');
  const lineColor = hasRecurringResults || contextOnly ? '#9ca3af' : NEUTRAL_LINE;

  // Recharts calls these for every row; rows without a value draw nothing.
  const renderDot = ({ cx, cy, payload }: DotProps) => {
    const key = `${payload?.key}-dot`;
    if (cx === undefined || cy === undefined || !payload || payload.actual === null) return <g key={key} />;
    if (payload.status === 'met') return <circle key={key} cx={cx} cy={cy} r={4.5} fill={colors.favorable} stroke="#fff" strokeWidth={1.5} />;
    if (payload.status === 'notMet') {
      return <path key={key} d={`M${cx},${cy - 6} L${cx + 6},${cy} L${cx},${cy + 6} L${cx - 6},${cy} Z`} fill="#fff" stroke={colors.unfavorable} strokeWidth={2} />;
    }
    if (payload.isPartial && payload.status === 'window') {
      return (
        <g key={key}>
          <circle cx={cx} cy={cy} r={4.5} fill="#fff" stroke={NEUTRAL_LINE} strokeWidth={2} />
          <text x={cx} y={cy - 10} textAnchor="middle" fontSize={10} fontWeight={600} fill={NEUTRAL_LINE}>
            Partial
          </text>
        </g>
      );
    }
    return <circle key={key} cx={cx} cy={cy} r={3.5} fill={payload.status === 'context' ? '#9ca3af' : NEUTRAL_LINE} />;
  };

  const renderAwaitingDot = ({ cx, cy, payload }: DotProps) => {
    const key = `${payload?.key}-awaiting`;
    if (cx === undefined || cy === undefined || payload?.awaitingY == null) return <g key={key} />;
    return <circle key={key} cx={cx} cy={cy - 6} r={5} fill="#fff" stroke={colors.neutral} strokeWidth={2} strokeDasharray="2 2" />;
  };

  const renderTooltip = ({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> }) => {
    const row = payload?.[0]?.payload as TrendChartRow | undefined;
    if (!active || !row) return null;
    return (
      <div style={TREND_TOOLTIP_CONTENT_STYLE} className="flex max-w-xs flex-col gap-1 bg-white px-3 py-2.5 text-xs text-gray-700">
        <span className="font-bold text-gray-900">{row.tooltip.title}</span>
        {row.tooltip.lines.map(line => (
          <span key={line} className="flex items-center gap-1">
            {line === 'Awaiting Data' && <Clock className="h-3.5 w-3.5 text-insightsNeutral" aria-hidden="true" />}
            {line}
          </span>
        ))}
      </div>
    );
  };

  const barFill = (row: TrendChartRow) => (row.status === 'met' ? colors.favorable : row.status === 'notMet' ? `url(#${hatchId})` : NEUTRAL_LINE);

  return (
    <div className="flex flex-col gap-2">
      <div className="h-[260px] w-full" role="img" aria-label={label}>
        {/* initialDimension avoids Recharts 3 logging width(-1) before the first measurement. */}
        <ResponsiveContainer width="100%" height="100%" debounce={1} initialDimension={{ width: 1, height: 1 }}>
          <ComposedChart data={model.rows} margin={{ top: 18, right: 16, left: 0, bottom: manyTicks ? 20 : 4 }}>
            <defs>
              <pattern id={hatchId} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#fff" />
                <line x1="0" y1="0" x2="0" y2="6" stroke={colors.unfavorable} strokeWidth="3" />
              </pattern>
            </defs>
            <CartesianGrid {...TREND_GRID_PROPS} />
            {model.shaded.map(area => (
              <ReferenceArea
                key={`${area.kind}-${area.x1}`}
                x1={area.x1}
                x2={area.x2}
                fill={area.kind === 'window' ? WINDOW_FILL : GAP_FILL}
                fillOpacity={0.9}
                // Right-aligned inside the area so a one-month window (G1 May) doesn't clip its label at the chart edge.
                label={{ value: area.label, position: area.kind === 'window' ? 'insideTopRight' : 'insideTop', fontSize: 10, fill: '#6b7280' }}
              />
            ))}
            {model.band && (
              <ReferenceArea y1={model.band.y1} y2={model.band.y2} fill="#e0e7ff" fillOpacity={0.6} label={{ value: model.band.label, position: 'insideTopLeft', fontSize: 10, fill: '#4338ca' }} />
            )}
            <XAxis
              dataKey="label"
              scale="band"
              axisLine={false}
              tickLine={false}
              tick={TREND_AXIS_TICK}
              interval={0}
              angle={manyTicks ? -45 : 0}
              textAnchor={manyTicks ? 'end' : 'middle'}
              height={manyTicks ? 48 : 30}
            />
            <YAxis domain={model.yDomain} ticks={model.yTicks} interval={0} axisLine={false} tickLine={false} tick={TREND_AXIS_TICK} tickFormatter={(v: number) => axisValue(v, model.unit)} width={56} />
            <Tooltip cursor={TREND_TOOLTIP_CURSOR} content={renderTooltip} />
            {model.referenceLine && (
              <ReferenceLine
                y={model.referenceLine.y}
                stroke={TREND_TARGET_LINE_COLOR}
                strokeDasharray="5 3"
                label={{ value: model.referenceLine.label, position: 'insideBottomRight', fontSize: 10, fill: TREND_TARGET_LINE_COLOR }}
              />
            )}
            {model.markerX && (
              <ReferenceLine x={model.markerX.x} stroke="#6b7280" strokeDasharray="2 2" label={{ value: model.markerX.label, position: 'insideTopRight', fontSize: 10, fill: '#374151' }} />
            )}
            {model.mode === 'bars' ? (
              <Bar dataKey="actual" maxBarSize={26} radius={[3, 3, 0, 0]} isAnimationActive={false}>
                {model.rows.map(row => (
                  <Cell key={row.key} fill={barFill(row)} stroke={row.status === 'notMet' ? colors.unfavorable : undefined} strokeWidth={row.status === 'notMet' ? 1.5 : 0} />
                ))}
              </Bar>
            ) : (
              <Line dataKey="actual" stroke={lineColor} strokeWidth={2} dot={renderDot} activeDot={false} connectNulls={false} isAnimationActive={false} />
            )}
            {model.showTargetStep && (
              <Line type="step" dataKey="target" stroke={TREND_TARGET_LINE_COLOR} strokeWidth={2} strokeDasharray="5 3" dot={false} activeDot={false} connectNulls={false} isAnimationActive={false} />
            )}
            <Line dataKey="awaitingY" stroke="none" dot={renderAwaitingDot} activeDot={false} legendType="none" isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <TrendLegend model={model} hatchId={hatchId} />
    </div>
  );
};

/** Legend: every mark is told apart by shape or pattern, not color alone. */
const TrendLegend: React.FC<{ model: TrendChartModel; hatchId: string }> = ({ model, hatchId }) => {
  const colors = useInsightsPreferencesStore(s => s.colors);
  const statuses = new Set(model.rows.map(r => r.status));
  const items: Array<[string, React.ReactNode]> = [];
  if (statuses.has('met')) {
    items.push([
      'Met',
      model.mode === 'bars' ? <rect width="12" height="10" y="1" fill={colors.favorable} rx="1.5" /> : <circle cx="6" cy="6" r="4.5" fill={colors.favorable} />,
    ]);
  }
  if (statuses.has('notMet')) {
    items.push([
      'Not met',
      model.mode === 'bars' ? (
        <rect width="12" height="10" y="1" fill={`url(#${hatchId})`} stroke={colors.unfavorable} strokeWidth="1.5" rx="1.5" />
      ) : (
        <path d="M6,0 L12,6 L6,12 L0,6 Z" fill="#fff" stroke={colors.unfavorable} strokeWidth="2" />
      ),
    ]);
  }
  if (statuses.has('awaitingData')) items.push(['Awaiting Data', <circle cx="6" cy="6" r="4.5" fill="#fff" stroke={colors.neutral} strokeWidth="2" strokeDasharray="2 2" />]);
  if (model.showTargetStep || model.referenceLine) {
    items.push([model.referenceLine?.label.startsWith('Limit') ? 'Limit' : 'Target', <line x1="0" y1="6" x2="12" y2="6" stroke={TREND_TARGET_LINE_COLOR} strokeWidth="2" strokeDasharray="4 2" />]);
  }
  if (model.band) items.push(['Target band', <rect width="12" height="10" y="1" fill="#e0e7ff" />]);
  if (statuses.has('context')) items.push(['Context (not part of the result)', <circle cx="6" cy="6" r="3.5" fill="#9ca3af" />]);
  for (const area of model.shaded) items.push([area.label, <rect width="12" height="10" y="1" fill={area.kind === 'window' ? WINDOW_FILL : GAP_FILL} stroke="#d1d5db" />]);
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
      {items.map(([text, swatch]) => (
        <li key={text} className="flex items-center gap-1.5">
          <svg width="12" height="12" aria-hidden="true">
            {swatch}
          </svg>
          {text}
        </li>
      ))}
    </ul>
  );
};

interface TrendPanelProps {
  goal: Goal;
  /** Individual goals: the site chosen at the top of the drawer. */
  siteId: number | null;
  defaultExpanded: boolean;
}

export const TrendPanel: React.FC<TrendPanelProps> = ({ goal, siteId, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const header = getTrendHeader(goal, siteId);
  const model = getTrendChartModel(goal, siteId);
  const siteName = goal.results.siteSeries?.find(s => s.siteId === siteId)?.siteName;
  // A goal with no results yet (new, or evaluating) keeps the sentence but not the "Not enough data" chip (Phase 10 review).
  const p = goal.results.progress.variant;
  const showChip = p !== 'noResults' && p !== 'evaluating';
  return (
    <CollapsiblePanel
      title="Trend"
      isExpanded={expanded}
      onToggle={() => setExpanded(e => !e)}
      titleAddon={<InfoTip label="About the trend" text="Based on completed, comparable periods. Not a forecast." />}
      actions={model ? <GoalsExportMenu subject="Trend" /> : undefined}
    >
      <div className="flex flex-col gap-3">
        {header && (
          <div className="flex flex-col gap-1.5">
            {showChip && (
              <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-gray-700">
                {header.direction && header.label !== 'notEnoughData' && <TrendIndicator direction={header.direction} status={header.status} size="small" />}
                {header.text}
                {siteName && <span className="font-normal text-gray-500">· {siteName}</span>}
              </span>
            )}
            <p className="text-sm text-gray-700">{header.sentence}</p>
          </div>
        )}
        {model && <TrendChart model={model} label={`Trend chart${siteName ? ` for ${siteName}` : ''}: ${header?.sentence ?? ''}`} />}
      </div>
    </CollapsiblePanel>
  );
};
