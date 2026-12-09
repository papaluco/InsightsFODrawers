// NXT-78517 drawer part 2: Observations (§10.5), Original vs Current (§8.3) and History (§11).
import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Ban, CheckCircle2, Copy, Database, Flag, History, Info, Layers, Pencil, PlayCircle, Plus, type LucideIcon } from 'lucide-react';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import type { Goal, GoalObservation, HistoryEntry } from '../../types';
import { getDefinitionAnswers } from '../../ui/goalDetailsView';
import {
  getDefinitionDiff,
  getHistoryItems,
  getHistorySummary,
  getRevisionHeader,
  getRevisionSummary,
  HISTORY_VISIBLE_COUNT,
} from '../../ui/goalDrawerView';
import { TD, TH } from './SitesBreakdownPanel';

/** One-line summary shown next to a collapsed section's title (Phase 6 review). */
export const CollapsedSummary: React.FC<{ text: string | null }> = ({ text }) =>
  text ? <span className="truncate text-sm text-gray-500">{text}</span> : null;

// ─── Observations ─────────────────────────────────────────────────────────────

const OBSERVATION_STYLE: Record<GoalObservation['tone'], { icon: LucideIcon; className: string }> = {
  favorable: { icon: CheckCircle2, className: 'text-insightsFavorable' },
  unfavorable: { icon: AlertTriangle, className: 'text-insightsUnfavorable' },
  neutral: { icon: Info, className: 'text-insightsNeutral' },
};

export const ObservationsPanel: React.FC<{ goal: Goal; defaultExpanded: boolean }> = ({ goal, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <CollapsiblePanel title="Observations" isExpanded={expanded} onToggle={() => setExpanded(e => !e)}>
      <ul className="flex flex-col gap-2.5">
        {goal.results.observations.map(o => {
          const { icon: Icon, className } = OBSERVATION_STYLE[o.tone];
          return (
            <li key={o.text} className="flex items-start gap-2 text-sm text-gray-800">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${className}`} aria-hidden="true" />
              {o.text}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
        How these are calculated
        <InfoTip label="About observations" text="Calculated from recorded results and targets. Not a prediction." />
      </p>
    </CollapsiblePanel>
  );
};

// ─── Original vs Current ──────────────────────────────────────────────────────

export const OriginalVsCurrentPanel: React.FC<{ goal: Goal; defaultExpanded: boolean }> = ({ goal, defaultExpanded }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showOriginal, setShowOriginal] = useState(false);
  const changes = getDefinitionDiff(goal);
  const original = goal.originalDefinition ? getDefinitionAnswers({ ...goal, definition: goal.originalDefinition }) : [];
  return (
    <CollapsiblePanel
      title="Original vs Current"
      isExpanded={expanded}
      onToggle={() => setExpanded(e => !e)}
      titleAddon={!expanded ? <CollapsedSummary text={getRevisionSummary(goal)} /> : undefined}
    >
      <div className="flex flex-col gap-3">
        <p className="text-sm text-gray-700">{getRevisionHeader(goal)}</p>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className={TH}>Field</th>
                <th className={TH}>Original</th>
                <th className={TH}>Current</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {changes.map(c => (
                <tr key={c.field}>
                  <td className={`${TD} text-gray-600`}>{c.field}</td>
                  <td className={`${TD} text-gray-500`}>{c.original}</td>
                  {/* The changed value is emphasized: weight and a marker, not color alone. */}
                  <td className={`${TD} font-semibold text-gray-900`}>
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 ring-1 ring-amber-200">{c.current}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={() => setShowOriginal(s => !s)}
          aria-expanded={showOriginal}
          className="self-start rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {showOriginal ? 'Hide full original definition' : 'Show full original definition'}
        </button>
        {showOriginal && (
          <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-lg border border-gray-100 bg-gray-50/60 p-3 text-sm sm:grid-cols-[minmax(0,14rem)_1fr]">
            {original.map(a => (
              <React.Fragment key={a.question}>
                <dt className="text-gray-500">{a.question}</dt>
                <dd className="text-gray-800">{a.answer}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
      </div>
    </CollapsiblePanel>
  );
};

// ─── History ──────────────────────────────────────────────────────────────────

const HISTORY_ICON: Record<HistoryEntry['action'], LucideIcon> = {
  Created: Plus,
  Activated: PlayCircle,
  Edited: Pencil,
  Revised: History,
  'Baseline changed': Database,
  'Cloned from': Copy,
  'Bulk updated': Layers,
  Cancelled: Ban,
  'Outcome updated': Flag,
};

interface HistoryPanelProps {
  goal: Goal;
  defaultExpanded: boolean;
  /** Opens a related goal in the drawer (e.g. the source of a clone). */
  onOpenGoal: (goalId: string) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({ goal, defaultExpanded, onOpenGoal }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showAll, setShowAll] = useState(false);
  const items = getHistoryItems(goal, showAll);
  const total = goal.results.history.length;
  return (
    <CollapsiblePanel
      title="History"
      isExpanded={expanded}
      onToggle={() => setExpanded(e => !e)}
      titleAddon={!expanded ? <CollapsedSummary text={getHistorySummary(goal)} /> : undefined}
    >
      <ol className="relative flex flex-col gap-4 border-l border-gray-200 pl-5">
        {items.map(item => {
          const Icon = HISTORY_ICON[item.action];
          return (
            <li key={item.key} className="relative">
              <span className="absolute -left-[31px] top-0 flex h-5 w-5 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500">
                <Icon className="h-3 w-3" aria-hidden="true" />
              </span>
              <p className="text-sm font-semibold text-gray-900">{item.label}</p>
              <p className="text-xs text-gray-500">
                {item.actor} · {item.when}
              </p>
              {item.changes.length > 0 && (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {item.changes.map(c => (
                    <li key={c.field} className="flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
                      <span>{c.field}:</span>
                      <span className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-600">{c.from}</span>
                      <ArrowRight className="h-3 w-3 text-gray-400" aria-label="changed to" />
                      <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-medium text-indigo-700">{c.to}</span>
                    </li>
                  ))}
                </ul>
              )}
              {item.relatedGoalId ? (
                <button
                  type="button"
                  onClick={() => onOpenGoal(item.relatedGoalId as string)}
                  className="mt-1 rounded text-left text-xs font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  {item.note ?? `Open goal ${item.relatedGoalId}`}
                </button>
              ) : (
                item.note && <p className="mt-1 text-xs text-gray-600">{item.note}</p>
              )}
            </li>
          );
        })}
      </ol>
      {total > HISTORY_VISIBLE_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll(s => !s)}
          aria-expanded={showAll}
          className="mt-3 rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          {showAll ? 'Show fewer' : `Show all ${total}`}
        </button>
      )}
    </CollapsiblePanel>
  );
};
