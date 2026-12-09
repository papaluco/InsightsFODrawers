// NXT-78517 §10.3 Interval results (recurring goals only). Individual goals show the site chosen at the top of
// the drawer. Final-result goals don't have this section; the Summary shows their measurement window instead.
import React, { useEffect, useState } from 'react';
import { Ban, CheckCircle2, CircleDashed, Clock, Loader, XCircle, type LucideIcon } from 'lucide-react';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import { Pill } from '../../../onboarding/components/ui/primitives';
import type { Goal, IntervalResultStatus } from '../../types';
import { getIntervalTableRows, splitIntervalRows, type IntervalTableRow } from '../../ui/goalDetailsView';
import { cadenceNoun } from '../../ui/goalFormat';
import { IntervalStripWithLegend } from '../card/GoalCardParts';
import { GoalsExportMenu } from './GoalsExportMenu';
import { TD, TH } from './SitesBreakdownPanel';

const RESULT_STYLE: Record<IntervalResultStatus, { icon: LucideIcon; className: string }> = {
  met: { icon: CheckCircle2, className: 'text-insightsFavorable' },
  notMet: { icon: XCircle, className: 'text-insightsUnfavorable' },
  awaitingData: { icon: Clock, className: 'text-insightsNeutral' },
  inProgress: { icon: Loader, className: 'text-indigo-600' },
  pending: { icon: CircleDashed, className: 'text-gray-400' },
  excluded: { icon: Ban, className: 'text-gray-400' },
};

const HIGHLIGHT_MS = 1600;

const RowLink: React.FC<{ onClick: () => void; expanded: boolean; children: React.ReactNode }> = ({ onClick, expanded, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-expanded={expanded}
    className="self-start rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
  >
    {children}
  </button>
);

const IntervalRow: React.FC<{ row: IntervalTableRow; id: string; highlighted: boolean }> = ({ row, id, highlighted }) => {
  const { icon: Icon, className } = RESULT_STYLE[row.result];
  const excluded = row.result === 'excluded';
  return (
    <tr id={id} className={`transition-colors duration-500 ${highlighted ? 'bg-amber-100' : excluded ? 'bg-gray-50 text-gray-400' : ''}`}>
      <td className={TD}>
        <span className={excluded ? '' : 'font-medium text-gray-900'}>{row.label}</span>
        <span className="block whitespace-nowrap text-xs text-gray-400">{row.dates}</span>
      </td>
      {excluded ? (
        // Excluded rows say so once, across Target, Actual and Result.
        <td className={TD} colSpan={3}>
          <span className={`inline-flex items-center gap-1.5 font-medium ${className}`}>
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            {row.resultLabel}
          </span>
        </td>
      ) : (
        <>
          <td className={`${TD} text-gray-700`}>
            <span className="inline-flex flex-wrap items-center gap-1.5">
              {row.target}
              {row.proratedTag && (
                <span title={row.proratedNote ?? undefined} aria-label={`${row.proratedTag}. ${row.proratedNote}`}>
                  <Pill tone="blue">{row.proratedTag}</Pill>
                </span>
              )}
            </span>
          </td>
          <td className={`${TD} text-gray-700`}>{row.actual}</td>
          <td className={TD}>
            <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${className}`}>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {row.resultLabel}
            </span>
            {/* Data status only when it matters (Phase 6 review). */}
            {row.secondary && <span className="block text-xs text-gray-500">{row.secondary}</span>}
          </td>
        </>
      )}
    </tr>
  );
};

interface IntervalResultsPanelProps {
  goal: Goal;
  /** Individual goals: the site chosen at the top of the drawer. */
  siteId: number | null;
  defaultExpanded: boolean;
}

export const IntervalResultsPanel: React.FC<IntervalResultsPanelProps> = ({ goal, siteId, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showEarlier, setShowEarlier] = useState(false);
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [scrollKey, setScrollKey] = useState<string | null>(null);
  const pattern = goal.definition.pattern;
  const series = goal.results.siteSeries;
  const intervals = series ? ((series.find(s => s.siteId === siteId) ?? series[0])?.intervals ?? []) : (goal.results.intervals ?? []);
  const rows = getIntervalTableRows(goal, intervals);
  const split = splitIntervalRows(rows);
  const rowId = (key: string) => `interval-row-${goal.id}-${key}`;

  // Clicking a strip square: reveal its row if hidden, then scroll to it and highlight it briefly.
  useEffect(() => {
    if (!scrollKey) return;
    document.getElementById(rowId(scrollKey))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightKey(scrollKey);
    setScrollKey(null);
    const timer = setTimeout(() => setHighlightKey(null), HIGHLIGHT_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowId only depends on the goal id
  }, [scrollKey]);

  if (pattern?.kind !== 'recurring') return null;
  const noun = cadenceNoun(pattern.cadence);
  const plural = (n: number) => (n === 1 ? noun : `${noun}s`);

  const jumpTo = (key: string) => {
    setExpanded(true);
    if (split.earlier.some(r => r.key === key)) setShowEarlier(true);
    if (split.upcoming.some(r => r.key === key)) setShowUpcoming(true);
    setScrollKey(key);
  };

  const shown = [...(showEarlier ? split.earlier : []), ...split.recent, ...(showUpcoming ? split.upcoming : [])];
  const upcomingLabel = `${split.pendingCount} pending ${plural(split.pendingCount)}${split.upcomingExcludedCount ? ` · ${split.upcomingExcludedCount} excluded` : ''}`;

  return (
    <CollapsiblePanel title="Interval results" isExpanded={expanded} onToggle={() => setExpanded(e => !e)} actions={<GoalsExportMenu subject="Interval results" />}>
      <div className="flex flex-col gap-3">
        <IntervalStripWithLegend intervals={intervals} unit={goal.definition.measure.unit} condition={goal.definition.target?.kind ?? 'atLeast'} size="lg" onSelect={jumpTo} />
        {split.earlier.length > 0 && (
          <RowLink onClick={() => setShowEarlier(s => !s)} expanded={showEarlier}>
            {showEarlier ? `Hide earlier ${noun}s` : `Show ${split.earlierCount} earlier ${plural(split.earlierCount)}`}
          </RowLink>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className={TH}>Interval</th>
                <th className={TH}>Target</th>
                <th className={TH}>Actual</th>
                <th className={TH}>Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {shown.map(row => (
                <IntervalRow key={row.key} row={row} id={rowId(row.key)} highlighted={highlightKey === row.key} />
              ))}
            </tbody>
          </table>
        </div>
        {split.upcoming.length > 0 && (
          <RowLink onClick={() => setShowUpcoming(s => !s)} expanded={showUpcoming}>
            {showUpcoming ? `Hide pending ${noun}s` : `Show ${upcomingLabel}`}
          </RowLink>
        )}
      </div>
    </CollapsiblePanel>
  );
};
