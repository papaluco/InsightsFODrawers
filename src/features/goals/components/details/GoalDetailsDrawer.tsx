// NXT-78517 goal details drawer (BRD §4.4, §10). Follows the SiteDriversDrawer pattern: portaled to the body at
// z-[55] above the Goals overlay (z-50), slides in from the right, Escape closes it before the page sees it
// (capture phase), focus moves to the drawer. The page underneath keeps its year, filters, selection and scroll.
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, CalendarDays, Copy, MapPin, Pencil, X } from 'lucide-react';
import { CollapsiblePanel } from '../../../../components/Common/CollapsiblePanel';
import { useCloseOnEscape } from '../../../../components/Common/useFloatingDropdown';
import { getKpiDefinition } from '../../../../constants/kpiDefinitions';
import { btnSecondary, btnSm } from '../../../onboarding/components/ui/styles';
import type { Goal } from '../../types';
import { getCardActions, getRevisionNote, getScopeLine, getUnableToEvaluateNote, type GoalCardAction } from '../../ui/goalCardView';
import { formatGoalDateRange } from '../../ui/goalFormat';
import { buildGoalStatement } from '../../ui/goalStatement';
import { getGoalTimingLabel } from '../../ui/goalTiming';
import { RevisedBadge } from '../card/GoalCard';
import { GoalStatusChip } from '../GoalStatusChip';
import { DetailsDefinition, DetailsSummary } from './DetailsSummary';
import { IntervalResultsPanel } from './IntervalResultsPanel';
import { SitesBreakdownPanel } from './SitesBreakdownPanel';

const HEADER_ACTIONS: Array<{ action: Exclude<GoalCardAction, 'view'>; label: string; icon: typeof Pencil }> = [
  { action: 'edit', label: 'Edit', icon: Pencil },
  { action: 'clone', label: 'Clone', icon: Copy },
  { action: 'cancel', label: 'Cancel Goal', icon: Ban },
];

/** Sections that come in the next phase (NXT-78517 §10.4–10.6). */
const PlaceholderPanel: React.FC<{ title: string; defaultExpanded?: boolean }> = ({ title, defaultExpanded = true }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  return (
    <CollapsiblePanel title={title} isExpanded={expanded} onToggle={() => setExpanded(e => !e)}>
      <p className="text-sm text-gray-500">Coming in the next phase.</p>
    </CollapsiblePanel>
  );
};

const DrawerBody: React.FC<{ goal: Goal; onAction: (action: GoalCardAction) => void }> = ({ goal, onAction }) => {
  const canEdit = getCardActions(goal.state).includes('edit');
  return (
    <div className="flex flex-col gap-5">
      <DetailsSummary goal={goal} />
      <DetailsDefinition goal={goal} onEdit={canEdit ? () => onAction('edit') : null} />
      <SitesBreakdownPanel goal={goal} />
      <IntervalResultsPanel goal={goal} />
      <PlaceholderPanel title="Trend" />
      <PlaceholderPanel title="Observations" />
      {goal.isRevised && <PlaceholderPanel title="Original vs Current" />}
      <PlaceholderPanel title="History" defaultExpanded={false} />
    </div>
  );
};

interface GoalDetailsDrawerProps {
  /** The goal shown; null = closed. */
  goal: Goal | null;
  onClose: () => void;
  onAction: (goal: Goal, action: GoalCardAction) => void;
}

export const GoalDetailsDrawer: React.FC<GoalDetailsDrawerProps> = ({ goal, onClose, onAction }) => {
  const isOpen = goal !== null;
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Keep showing the last goal while the drawer slides out.
  const [shownGoal, setShownGoal] = useState<Goal | null>(goal);
  useEffect(() => {
    if (goal) setShownGoal(goal);
  }, [goal]);

  // Escape closes this drawer before the Goals page sees it (capture phase, like the dropdowns).
  useCloseOnEscape(isOpen, onClose);

  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus();
  }, [isOpen, goal?.id]);

  const g = goal ?? shownGoal;
  const actions = g ? HEADER_ACTIONS.filter(a => getCardActions(g.state).includes(a.action)) : [];
  const timing = g ? getGoalTimingLabel(g) : null;
  const revisionNote = g ? getRevisionNote(g) : null;

  return createPortal(
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={`fixed inset-0 z-[55] bg-black/30 transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <div
        role="dialog"
        data-goal-details
        aria-modal="true"
        aria-labelledby={titleId}
        aria-hidden={!isOpen}
        // Visibility flips at once on open (so focus can move in) and only after the slide on close.
        className={`fixed inset-y-0 right-0 z-[55] flex w-full flex-col bg-white shadow-2xl duration-300 ease-in-out md:w-[720px] ${
          isOpen ? 'visible translate-x-0 transition-transform' : 'invisible translate-x-full transition-[transform,visibility]'
        }`}
      >
        {g && (
          <>
            {/* Header (stays put while the body scrolls) */}
            <div className="shrink-0 border-b border-gray-200 px-4 py-4 sm:px-6">
              <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-xs font-semibold text-gray-700">{getKpiDefinition(g.definition.kpi).name}</span>
                <GoalStatusChip state={g.state} info={g.state === 'unableToEvaluate' ? getUnableToEvaluateNote(g) : null} />
                {revisionNote && <RevisedBadge note={revisionNote} />}
                <div className="ml-auto flex shrink-0 items-center gap-1.5">
                  {actions.map(({ action, label, icon: Icon }) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() => onAction(g, action)}
                      className={`${btnSecondary} ${btnSm} ${action === 'cancel' ? '!text-red-700' : ''}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">{label}</span>
                      <span className="sr-only sm:hidden">{label}</span>
                    </button>
                  ))}
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={onClose}
                    title="Close"
                    aria-label="Close goal details"
                    className="ml-1 rounded-full p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    <X size={20} />
                  </button>
                </div>
              </div>
              <h2 id={titleId} className="mt-2 text-lg font-semibold leading-snug text-gray-900">
                {buildGoalStatement(g.definition)}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  {getScopeLine(g)}
                </span>
                {g.definition.dates && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatGoalDateRange(g.definition.dates.start, g.definition.dates.end)}
                    {timing && <span className="font-medium text-gray-700"> · {timing}</span>}
                  </span>
                )}
              </div>
            </div>

            {/* Body. Keyed by goal so sections start expanded and sorted by default for each goal. */}
            <div data-goal-details-body className="flex-1 overflow-y-auto bg-gray-50/30 px-4 py-5 sm:px-6">
              <DrawerBody key={g.id} goal={g} onAction={action => onAction(g, action)} />
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
};
