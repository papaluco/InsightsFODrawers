// NXT-78517 §10.3 Interval results (recurring goals only). Individual goals pick a site first.
// Final-result goals don't have this section; the Summary shows their measurement window instead.
import React, { useId, useState } from 'react';
import { Ban, CheckCircle2, CircleDashed, Clock, Loader, XCircle, type LucideIcon } from 'lucide-react';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import { Pill } from '../../../onboarding/components/ui/primitives';
import { inputCls } from '../../../onboarding/components/ui/styles';
import type { Goal, IntervalResultStatus } from '../../types';
import { getDefaultIntervalSiteId, getIntervalTableRows } from '../../ui/goalDetailsView';
import { TD, TH } from './SitesBreakdownPanel';

const RESULT_STYLE: Record<IntervalResultStatus, { icon: LucideIcon; className: string }> = {
  met: { icon: CheckCircle2, className: 'text-insightsFavorable' },
  notMet: { icon: XCircle, className: 'text-insightsUnfavorable' },
  awaitingData: { icon: Clock, className: 'text-insightsNeutral' },
  inProgress: { icon: Loader, className: 'text-indigo-600' },
  pending: { icon: CircleDashed, className: 'text-gray-400' },
  excluded: { icon: Ban, className: 'text-gray-400' },
};

export const IntervalResultsPanel: React.FC<{ goal: Goal }> = ({ goal }) => {
  const [expanded, setExpanded] = useState(true);
  const [showPending, setShowPending] = useState(false);
  const [siteId, setSiteId] = useState<number | null>(() => getDefaultIntervalSiteId(goal));
  const selectId = useId();
  const pattern = goal.definition.pattern;
  if (pattern?.kind !== 'recurring') return null;

  const series = goal.results.siteSeries;
  const intervals = series ? (series.find(s => s.siteId === siteId) ?? series[0])?.intervals ?? [] : goal.results.intervals ?? [];
  const rows = getIntervalTableRows(goal, intervals);
  const pendingCount = rows.filter(r => r.result === 'pending').length;
  const shownRows = showPending ? rows : rows.filter(r => r.result !== 'pending');
  const noun = pattern.cadence === 'weekly' ? 'week' : 'month';

  return (
    <CollapsiblePanel title="Interval results" isExpanded={expanded} onToggle={() => setExpanded(e => !e)}>
      <div className="flex flex-col gap-3">
        {series && (
          <div className="flex items-center gap-2">
            <label htmlFor={selectId} className="text-sm text-gray-600">
              Site
            </label>
            <select id={selectId} value={siteId ?? ''} onChange={e => setSiteId(Number(e.target.value))} className={`${inputCls} !w-auto !py-1.5`}>
              {series.map(s => (
                <option key={s.siteId} value={s.siteId}>
                  {s.siteName}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className={TH}>Interval</th>
                <th className={TH}>Operating days</th>
                <th className={TH}>Target</th>
                <th className={TH}>Actual</th>
                <th className={TH}>Result</th>
                <th className={TH}>Data status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {shownRows.map(row => {
                const { icon: Icon, className } = RESULT_STYLE[row.result];
                const excluded = row.result === 'excluded';
                return (
                  <tr key={row.key} className={excluded ? 'bg-gray-50 text-gray-400' : ''}>
                    <td className={TD}>
                      <span className={excluded ? '' : 'font-medium text-gray-900'}>{row.label}</span>
                      <span className="block whitespace-nowrap text-xs text-gray-400">{row.dates}</span>
                    </td>
                    <td className={`${TD} ${excluded ? '' : 'text-gray-700'}`}>{row.operatingDays}</td>
                    <td className={`${TD} ${excluded ? '' : 'text-gray-700'}`}>
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        {row.target}
                        {row.proratedNote && (
                          <span title={row.proratedNote} aria-label={`Prorated: ${row.proratedNote}`}>
                            <Pill tone="blue">Prorated</Pill>
                          </span>
                        )}
                      </span>
                    </td>
                    <td className={`${TD} ${excluded ? '' : 'text-gray-700'}`}>{row.actual}</td>
                    {/* Excluded rows say so once, across Result and Data status. */}
                    <td className={TD} colSpan={excluded ? 2 : 1} title={excluded ? (row.note ?? undefined) : undefined}>
                      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium ${className}`}>
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {row.resultLabel}
                      </span>
                    </td>
                    {/* The interval's note (e.g. "Sales data not received yet") is on hover, to keep the table compact. */}
                    {!excluded && (
                      <td className={`${TD} text-gray-600`} title={row.note ?? undefined}>
                        {row.dataStatus}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {pendingCount > 0 && (
          <button
            type="button"
            onClick={() => setShowPending(s => !s)}
            aria-expanded={showPending}
            className="self-start rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            {showPending ? `Hide pending ${noun}s` : `Show ${pendingCount} pending ${pendingCount === 1 ? noun : `${noun}s`}`}
          </button>
        )}
      </div>
    </CollapsiblePanel>
  );
};
