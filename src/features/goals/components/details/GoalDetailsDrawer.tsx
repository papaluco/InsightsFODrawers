// NXT-78517 goal details drawer (BRD §4.4, §10). Follows the SiteDriversDrawer pattern: portaled to the body at
// z-[55] above the Goals overlay (z-50), slides in from the right, focus moves to the drawer. The page underneath
// keeps its year, filters, selection and scroll. Sections follow getDrawerSections (order and default expansion).
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Ban, CalendarDays, Copy, MapPin, Pencil, X } from 'lucide-react';
import { getKpiDefinition } from '../../../../constants/kpiDefinitions';
import { btnSecondary, btnSm, inputCls } from '../../../onboarding/components/ui/styles';
import type { Goal } from '../../types';
import { getCardActions, getRevisionNote, getScopeLine, getUnableToEvaluateNote, isEvaluatingEndedGoal, type GoalCardAction } from '../../ui/goalCardView';
import { formatGoalDateRange } from '../../ui/goalFormat';
import { buildGoalStatement } from '../../ui/goalStatement';
import { getGoalTimingLabel } from '../../ui/goalTiming';
import { RevisedBadge } from '../card/GoalCard';
import { GoalStatusChip } from '../GoalStatusChip';
import { GoalHealthBadge } from '../GoalHealthBadge';
import { getGoalHealth } from '../../ui/goalList';
import { getDefaultIntervalSiteId } from '../../ui/goalDetailsView';
import { getDrawerSections, type DrawerSectionId } from '../../ui/goalDrawerView';
import { HistoryPanel, ObservationsPanel, OriginalVsCurrentPanel } from './DetailsPart2Panels';
import { DetailsDefinition, DetailsSummary } from './DetailsSummary';
import { IntervalResultsPanel } from './IntervalResultsPanel';
import { SitesBreakdownPanel } from './SitesBreakdownPanel';
import { TrendPanel } from './TrendPanel';

const HEADER_ACTIONS: Array<{ action: Exclude<GoalCardAction, 'view'>; label: string; icon: typeof Pencil }> = [
  { action: 'edit', label: 'Edit', icon: Pencil },
  { action: 'clone', label: 'Clone', icon: Copy },
  { action: 'cancel', label: 'Cancel Goal', icon: Ban },
];

/** Individual goals (G2, G15): one site choice under the Summary drives Trend and Interval results (Phase 6 review). */
const SiteSelector: React.FC<{ goal: Goal; siteId: number | null; onChange: (siteId: number) => void }> = ({ goal, siteId, onChange }) => {
  const id = useId();
  const series = goal.results.siteSeries ?? [];
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        Site
      </label>
      <select id={id} value={siteId ?? ''} onChange={e => onChange(Number(e.target.value))} className={`${inputCls} !w-auto !py-1.5`}>
        {series.map(s => (
          <option key={s.siteId} value={s.siteId}>
            {s.siteName}
          </option>
        ))}
      </select>
      <span className="text-xs text-gray-500">Trend and Interval results show this site.</span>
    </div>
  );
};

interface DrawerBodyProps {
  goal: Goal;
  onAction: (action: GoalCardAction) => void;
  onOpenGoal: (goalId: string) => void;
}

const DrawerBody: React.FC<DrawerBodyProps> = ({ goal, onAction, onOpenGoal }) => {
  const canEdit = getCardActions(goal).includes('edit');
  const [siteId, setSiteId] = useState<number | null>(() => (goal.results.siteSeries ? getDefaultIntervalSiteId(goal) : null));
  const sections = getDrawerSections(goal);
  const render = (id: DrawerSectionId, defaultExpanded: boolean): React.ReactNode => {
    switch (id) {
      case 'summary':
        return (
          <React.Fragment key={id}>
            <DetailsSummary goal={goal} />
            {goal.results.siteSeries && <SiteSelector goal={goal} siteId={siteId} onChange={setSiteId} />}
          </React.Fragment>
        );
      case 'observations':
        return <ObservationsPanel key={id} goal={goal} defaultExpanded={defaultExpanded} />;
      case 'trend':
        return <TrendPanel key={id} goal={goal} siteId={siteId} defaultExpanded={defaultExpanded} />;
      case 'sitesBreakdown':
        return <SitesBreakdownPanel key={id} goal={goal} defaultExpanded={defaultExpanded} />;
      case 'intervals':
        // Keyed by site so its show-earlier / show-pending state starts fresh for each site.
        return <IntervalResultsPanel key={`${id}-${siteId}`} goal={goal} siteId={siteId} defaultExpanded={defaultExpanded} />;
      case 'definition':
        return <DetailsDefinition key={id} goal={goal} defaultExpanded={defaultExpanded} onEdit={canEdit ? () => onAction('edit') : null} />;
      case 'originalVsCurrent':
        return <OriginalVsCurrentPanel key={id} goal={goal} defaultExpanded={defaultExpanded} />;
      case 'history':
        return <HistoryPanel key={id} goal={goal} defaultExpanded={defaultExpanded} onOpenGoal={onOpenGoal} />;
    }
  };
  return <div className="flex flex-col gap-5">{sections.map(s => render(s.id, s.defaultExpanded))}</div>;
};

interface GoalDetailsDrawerProps {
  /** The goal shown; null = closed. */
  goal: Goal | null;
  onClose: () => void;
  onAction: (goal: Goal, action: GoalCardAction) => void;
  /** Opens another goal in the drawer (History links, e.g. "Cloned from"). */
  onOpenGoal: (goalId: string) => void;
  /** The goal the drawer came from via a link; shows "Back to previous goal". */
  previousGoal: Goal | null;
  onBack: () => void;
}

export const GoalDetailsDrawer: React.FC<GoalDetailsDrawerProps> = ({ goal, onClose, onAction, onOpenGoal, previousGoal, onBack }) => {
  const isOpen = goal !== null;
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Keep showing the last goal while the drawer slides out.
  const [shownGoal, setShownGoal] = useState<Goal | null>(goal);
  useEffect(() => {
    if (goal) setShownGoal(goal);
  }, [goal]);

  // Escape closes this drawer, not the Goals page. Listened to in the bubble phase on the document and stopped
  // there: open menus inside the drawer (CopyMenu, dropdowns) handle Escape first in the capture phase, and the
  // page's own listener on window never sees it.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // The guided setup can open above the drawer (Edit on a Draft); it handles Escape itself.
      if (document.querySelector('[data-goal-setup-open]')) return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) closeButtonRef.current?.focus();
  }, [isOpen, goal?.id]);

  const g = goal ?? shownGoal;
  const actions = g ? HEADER_ACTIONS.filter(a => getCardActions(g).includes(a.action)) : [];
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
              {previousGoal && (
                <button
                  type="button"
                  onClick={onBack}
                  className="mb-2 inline-flex items-center gap-1 rounded text-xs font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to previous goal ({getKpiDefinition(previousGoal.definition.kpi).name}, {previousGoal.definition.sites.label})
                </button>
              )}
              <div className="flex items-center gap-2">
                <span className="min-w-0 truncate text-xs font-semibold text-gray-700">{getKpiDefinition(g.definition.kpi).name}</span>
                <GoalStatusChip state={g.state} info={g.state === 'unableToEvaluate' ? getUnableToEvaluateNote(g) : null} evaluating={isEvaluatingEndedGoal(g)} />
                {g && getGoalHealth(g) && <GoalHealthBadge health={getGoalHealth(g)!} />}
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
              <DrawerBody key={g.id} goal={g} onAction={action => onAction(g, action)} onOpenGoal={onOpenGoal} />
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
};
