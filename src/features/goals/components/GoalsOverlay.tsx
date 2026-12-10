// NXT-78505 Goals page (BRD §4.2): a full-screen overlay opened from the Insights dashboard header,
// mirroring PerformanceComparisonOverlay (slides in from the right, sticky header, scrolling gray body).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, Goal as GoalIcon, Pencil, Plus, RefreshCw } from 'lucide-react';
import { ToastProvider } from '../../../components/Common/Toast';
import { useToast } from '../../../components/Common/toastContext';
import { EmptyState } from '../../onboarding/components/ui/primitives';
import { btnPrimary, btnSecondary } from '../../onboarding/components/ui/styles';
import { splitBulkSelection } from '../actions/bulkUpdate';
import { CURRENT_SCHOOL_YEAR, getGoalsSchoolYear } from '../data/goalsCalendar';
import { cancelGoal, getGoal } from '../goalsMockService';
import { nowStamp } from '../setup/setupSave';
import { useGoals, type DemoPageState } from '../hooks/useGoals';
import type { Goal, SchoolYear } from '../types';
import {
  countGoalsByState,
  filterGoals,
  getAchievementSummary,
  getGoalShortName,
  HEALTH_FILTER_LABELS,
  summarizeHealth,
  NO_GOAL_FILTERS,
  sortGoals,
  type GoalFilters,
  type GoalStatus,
} from '../ui/goalList';
import { CARD_VARIANT_LABELS, getCardOutcome, getCardVariant, type GoalCardAction } from '../ui/goalCardView';
import { CancelGoalDialog } from './actions/CancelGoalDialog';
import { BulkUpdateLayer } from './bulk/BulkUpdateLayer';
import { GoalCard, GoalCardSkeleton } from './card/GoalCard';
import { CloneGoalsLayer } from './clone/CloneGoalsLayer';
import { GoalDetailsDrawer } from './details/GoalDetailsDrawer';
import { GoalSetup, type SetupRequest, type SetupSaved } from './setup/GoalSetup';
import { GoalsEditBar } from './GoalsEditBar';
import { GoalsHealthSummary } from './GoalsHealthSummary';
import { GoalsStatusSummary } from './GoalsStatusSummary';
import { GoalsToolbar } from './GoalsToolbar';
import { useTopmostFocusTrap } from './layerFocus';

const GRID = 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3';
const SKELETON_COUNT = 6;

/** Add Goal (header and empty state) opens the guided setup (NXT-78516). */
const AddGoalButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button type="button" onClick={onClick} className={btnPrimary}>
    <Plus className="w-4 h-4" aria-hidden="true" />
    Add Goal
  </button>
);

const DEMO_STATES: Array<{ value: DemoPageState; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'loading', label: 'Loading' },
  { value: 'empty', label: 'Empty' },
  { value: 'error', label: 'Error' },
  { value: 'variants', label: 'Card variants' },
];

/**
 * PROTOTYPE ONLY: the label above each card on the Card variants page, e.g.
 * "G6 · SY 2026–27 · a. Final result, rate + i. Completed".
 */
function getVariantReviewLabel(goal: Goal): string {
  const year = getGoalsSchoolYear(goal.definition.schoolYear)?.label ?? '';
  const extra = goal.state === 'cancelled' ? ' + j. Cancelled' : getCardOutcome(goal.state) ? ' + i. Completed' : '';
  return `${goal.id} · ${year} · ${CARD_VARIANT_LABELS[getCardVariant(goal)]}${extra}`;
}

/**
 * PROTOTYPE ONLY: forces the page's loading, empty and error states (BRD §4.2), or shows every
 * card variant side by side (Card variants), so they can be reviewed. Not part of the production design.
 */
const PrototypeStateControl: React.FC<{ value: DemoPageState; onChange: (value: DemoPageState) => void }> = ({ value, onChange }) => (
  <div
    role="group"
    aria-label="Prototype: page state"
    className="fixed bottom-4 left-4 z-20 flex items-center gap-1 rounded-lg border border-dashed border-amber-300 bg-amber-50 p-1 text-xs shadow-sm"
  >
    <span className="px-1.5 font-bold uppercase tracking-wider text-amber-800">Prototype</span>
    {DEMO_STATES.map(s => (
      <button
        key={s.value}
        type="button"
        aria-pressed={value === s.value}
        onClick={() => onChange(s.value)}
        className={`rounded-md px-2 py-1 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          value === s.value ? 'bg-amber-200 text-amber-900' : 'text-amber-800 hover:bg-amber-100'
        }`}
      >
        {s.label}
      </button>
    ))}
  </div>
);

/** Opens the guided setup: a new goal (null), a Draft's Continue setup, or an edit of a Scheduled or Active goal. */
type OpenSetup = (goal: Goal | null) => void;

/**
 * Page body. Mounted only while the overlay is open, so it starts fresh each time. It hosts the guided setup
 * (NXT-78516) so saved goals land in its list and drawer; the header's Add Goal reaches it through registerOpenSetup.
 */
const GoalsPageContent: React.FC<{ registerOpenSetup: (open: OpenSetup | null) => void; headerActions: HTMLElement | null }> = ({ registerOpenSetup, headerActions }) => {
  const { showToast } = useToast();
  const [schoolYear, setSchoolYear] = useState<SchoolYear>(CURRENT_SCHOOL_YEAR);
  const [demoState, setDemoState] = useState<DemoPageState>('normal');
  const [filters, setFilters] = useState<GoalFilters>(NO_GOAL_FILTERS);
  const [selectionMode, setSelectionMode] = useState(false);
  /** Selected goal ids. Kept while filters change, including goals the filters hide. */
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const { state, retry, upsertGoal } = useGoals(schoolYear, demoState);
  /** Guided setup: null = closed; goal = a Draft to continue or a goal to edit, null for a new goal; clone = a copy. */
  const [setupRequest, setSetupRequest] = useState<SetupRequest | null>(null);
  /** Cancel Goal (NXT-78520): the goal being confirmed, and the save in flight (guards double submission). */
  const [cancelTarget, setCancelTarget] = useState<Goal | null>(null);
  const [cancelling, setCancelling] = useState(false);
  /** Batch clone (NXT-78518 §12.2) and Bulk Update (NXT-78519): full-screen layers over the page. */
  const [cloneBatch, setCloneBatch] = useState<{ sources: Goal[]; defaultYear: SchoolYear } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const onOpenSetup = useCallback<OpenSetup>(goal => setSetupRequest({ goal }), []);
  useEffect(() => {
    registerOpenSetup(onOpenSetup);
    return () => registerOpenSetup(null);
  }, [registerOpenSetup, onOpenSetup]);
  /** PROTOTYPE ONLY: the Card variants review page (all 17 catalog goals plus the two new-goal examples, labeled). */
  const isVariantsReview = demoState === 'variants';
  const showSelection = selectionMode && !isVariantsReview;

  const goals = useMemo<Goal[]>(() => (state.status === 'ready' ? state.goals : []), [state]);
  const visibleGoals = useMemo(() => sortGoals(filterGoals(goals, filters)), [goals, filters]);
  // The Summary card and the status pills count with the year, KPI and Sites filters, not their own selections.
  const summaryGoals = useMemo(() => filterGoals(goals, filters, { ignoreStatus: true, ignoreHealth: true }), [goals, filters]);
  const selectedGoals = useMemo(() => goals.filter(g => selectedIds.includes(g.id)), [goals, selectedIds]);
  const yearLabel = getGoalsSchoolYear(schoolYear)?.label ?? `SY ${schoolYear}`;

  const bulk = useMemo(() => {
    const { eligible, ineligible } = splitBulkSelection(selectedGoals);
    return { eligible: eligible.length, reasons: ineligible.map(x => `${getGoalShortName(x.goal)} (${x.reason})`) };
  }, [selectedGoals]);

  const visibleIds = new Set(visibleGoals.map(g => g.id));
  const hiddenSelectedCount = selectedGoals.filter(g => !visibleIds.has(g.id)).length;

  // Selections belong to one school year's goals.
  const changeSchoolYear = (year: SchoolYear) => {
    setSchoolYear(year);
    setSelectedIds([]);
  };

  const toggleStatus = (status: GoalStatus) =>
    setFilters(f => ({ ...f, statuses: f.statuses.includes(status) ? f.statuses.filter(s => s !== status) : [...f.statuses, status] }));
  const clearFilters = () => setFilters(NO_GOAL_FILTERS);
  const toggleSelected = useCallback((id: string) => setSelectedIds(ids => (ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])), []);
  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds([]);
  };
  /**
   * The details drawer (NXT-78517): the goal shown, and the goal it was reached from through a History link
   * (for "Back to previous goal"). null = closed. The page underneath keeps its state.
   */
  const [details, setDetails] = useState<{ goal: Goal; previous: Goal | null } | null>(null);
  const openGoal = useCallback((goal: Goal) => setDetails({ goal, previous: null }), []);
  const closeDetails = useCallback(() => {
    const id = details?.goal.id;
    setDetails(null);
    // Return focus to the card of the goal shown, without scrolling the page (its position is kept).
    if (id) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-goal-statement="${id}"]`)?.focus({ preventScroll: true }));
  }, [details]);
  /** Shows a goal in the drawer from a link, switching the page's school year to the goal's when needed. */
  const showLinkedGoal = (goal: Goal, previous: Goal | null) => {
    setDetails({ goal, previous });
    if (!isVariantsReview && goal.definition.schoolYear !== schoolYear) changeSchoolYear(goal.definition.schoolYear);
  };
  // History links (e.g. G16 "Cloned from" G1) load the goal through the service; the drawer stays open meanwhile.
  const openLinkedGoal = useCallback(
    (goalId: string) => {
      const from = details?.goal ?? null;
      getGoal(goalId)
        .then(goal => (goal ? showLinkedGoal(goal, from) : showToast('That goal could not be found.')))
        .catch(() => showToast('That goal could not be loaded.'));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- showLinkedGoal reads the current year and mode each render
    [details, schoolYear, isVariantsReview, showToast],
  );
  const backToPreviousGoal = () => {
    if (details?.previous) showLinkedGoal(details.previous, null);
  };
  // Actions menu (NXT-78511) and drawer header. The menus only offer actions the goal's state allows (§8, §12).
  const handleAction = useCallback(
    (goal: Goal, action: GoalCardAction) => {
      if (action === 'view') openGoal(goal);
      // Edit: Drafts continue their setup; Scheduled and Active goals are edited (revisions, §8.3).
      else if (action === 'edit') onOpenSetup(goal);
      // Clone (NXT-78518 §12.1): any state; the copy opens in the setup at Review.
      else if (action === 'clone') setSetupRequest({ goal: null, clone: { source: goal } });
      // Cancel Goal (NXT-78520 §8.4): Draft, Scheduled and Active.
      else if (action === 'cancel') setCancelTarget(goal);
    },
    [openGoal, onOpenSetup],
  );

  /** Confirming the Cancel dialog: the card and an open drawer update in place. One request at a time. */
  const confirmCancel = async (reason: string) => {
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      const saved = await cancelGoal(cancelTarget.id, reason, nowStamp());
      upsertGoal(saved);
      setDetails(d => (d && d.goal.id === saved.id ? { ...d, goal: saved } : d));
      setCancelTarget(null);
      showToast('Goal cancelled.', 'success');
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'The goal could not be cancelled.');
    } finally {
      setCancelling(false);
    }
  };

  /** Clone All (§12.2): every goal in the page's year, into next year by default (when the prototype has it). */
  const openCloneAll = () => {
    const next = getGoalsSchoolYear(schoolYear + 1) ? schoolYear + 1 : schoolYear;
    setCloneBatch({ sources: sortGoals(goals), defaultYear: next });
  };
  /** Closing the batch clone after saving shows the destination year (§12.2). */
  const closeCloneBatch = (shownYear: SchoolYear | null) => {
    setCloneBatch(null);
    if (shownYear !== null && shownYear !== schoolYear) changeSchoolYear(shownYear);
  };
  const continueSetup = useCallback((goal: Goal) => onOpenSetup(goal), [onOpenSetup]);
  /** After the setup saves: show the card in its status group, refresh an open drawer, and confirm with a toast. */
  const handleSaved = useCallback(
    (saved: SetupSaved) => {
      setSetupRequest(null);
      upsertGoal(saved.goal);
      setDetails(d => (d && d.goal.id === saved.goal.id ? { ...d, goal: saved.goal } : d));
      showToast(saved.message, 'success', saved.view ? { label: 'View', onClick: () => setDetails({ goal: saved.goal, previous: null }) } : undefined);
    },
    [upsertGoal, showToast],
  );
  const renderCard = (goal: Goal) => (
    <GoalCard
      goal={goal}
      selectionMode={showSelection}
      isSelected={showSelection && selectedIds.includes(goal.id)}
      onOpen={openGoal}
      onToggleSelected={toggleSelected}
      onAction={handleAction}
      onContinueSetup={continueSetup}
    />
  );

  let body: React.ReactNode;
  if (state.status === 'loading') {
    body = (
      <div className={GRID} aria-busy="true">
        <span className="sr-only" role="status">
          Loading goals…
        </span>
        {Array.from({ length: SKELETON_COUNT }, (_, i) => (
          <GoalCardSkeleton key={i} />
        ))}
      </div>
    );
  } else if (state.status === 'error') {
    body = (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm" role="alert">
        <EmptyState
          title="Goals couldn't be loaded"
          hint="Something went wrong while retrieving goals. Try again."
          action={
            <button type="button" onClick={retry} className={btnSecondary}>
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Retry
            </button>
          }
        />
      </div>
    );
  } else if (isVariantsReview) {
    body = (
      <div className={GRID}>
        {goals.map(goal => (
          <div key={goal.id} className="flex flex-col gap-1.5">
            <p className="text-[11px] font-semibold text-amber-800">{getVariantReviewLabel(goal)}</p>
            <div className="flex-1">{renderCard(goal)}</div>
          </div>
        ))}
      </div>
    );
  } else if (goals.length === 0) {
    body = (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <EmptyState title={`No goals for ${yearLabel} yet`} hint="Add a goal to start tracking progress for this school year." action={<AddGoalButton onClick={() => onOpenSetup(null)} />} />
      </div>
    );
  } else if (visibleGoals.length === 0) {
    body = (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <EmptyState
          title="No goals match these filters"
          action={
            <button type="button" onClick={clearFilters} className={btnSecondary}>
              Clear filters
            </button>
          }
        />
      </div>
    );
  } else {
    body = (
      <div className={GRID}>
        {visibleGoals.map(goal => (
          <React.Fragment key={goal.id}>{renderCard(goal)}</React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <>
      {/* Edit / Done in the header, beside Add Goal (Phase 10 review). Edit turns on selection and the edit bar under
          the status pills; Clone and Update targets act on the selection, Clone all goals is under More. Rendered
          from here because the page body owns the selection. */}
      {headerActions &&
        !isVariantsReview &&
        createPortal(
          <button type="button" onClick={() => (selectionMode ? exitSelectionMode() : setSelectionMode(true))} aria-pressed={selectionMode} className={selectionMode ? btnPrimary : btnSecondary}>
            {selectionMode ? <Check className="h-4 w-4" aria-hidden="true" /> : <Pencil className="h-4 w-4" aria-hidden="true" />}
            {selectionMode ? 'Done' : 'Edit'}
          </button>,
          headerActions,
        )}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {/* pb-20 keeps the last row clear of the bottom-left prototype control. */}
        <div className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 pt-6 pb-20 sm:px-6 lg:px-8">
          {isVariantsReview ? (
            <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <span className="font-semibold">Prototype review: card variants.</span> All 17 catalog goals from SY 2025–26, 2026–27 and 2027–28, plus two new-goal examples (no results yet, evaluating), labeled by
              spec number and variant. Choose Normal in the Prototype control to return to the page.
            </div>
          ) : (
            <>
              {/* Summary first: how the year's running goals are doing today (Phase 10 review). */}
              {state.status === 'ready' && (
                <GoalsHealthSummary
                  summary={summarizeHealth(summaryGoals)}
                  selected={filters.health ?? null}
                  onSelect={health => setFilters(f => ({ ...f, health }))}
                  achievement={getAchievementSummary(summaryGoals)}
                  yearLabel={yearLabel}
                />
              )}
              <GoalsToolbar schoolYear={schoolYear} onSchoolYearChange={changeSchoolYear} goals={goals} filters={filters} onFiltersChange={setFilters} />
            </>
          )}
          {state.status === 'ready' && !isVariantsReview && (
            <GoalsStatusSummary
              counts={countGoalsByState(summaryGoals)}
              selectedStatuses={filters.statuses}
              onToggleStatus={toggleStatus}
              onClearStatuses={() => setFilters(f => ({ ...f, statuses: [] }))}
              healthFilterLabel={filters.health ? HEALTH_FILTER_LABELS[filters.health] : null}
              onClearHealth={() => setFilters(f => ({ ...f, health: null }))}
            />
          )}
          {showSelection && state.status === 'ready' && (
            <GoalsEditBar
              selectedCount={selectedGoals.length}
              hiddenCount={hiddenSelectedCount}
              bulkEligibleCount={bulk.eligible}
              ineligibleReasons={bulk.reasons}
              visibleCount={visibleGoals.length}
              yearLabel={yearLabel}
              canCloneAll={goals.length > 0}
              onClone={() => setCloneBatch({ sources: sortGoals(selectedGoals), defaultYear: schoolYear })}
              onBulkUpdate={() => setBulkOpen(true)}
              onCloneAll={openCloneAll}
              onSelectAll={() => setSelectedIds(ids => Array.from(new Set([...ids, ...visibleGoals.map(g => g.id)])))}
              onClear={() => setSelectedIds([])}
            />
          )}
          {body}
        </div>
      </div>


      <PrototypeStateControl value={demoState} onChange={setDemoState} />

      <GoalDetailsDrawer
        goal={details?.goal ?? null}
        previousGoal={details?.previous ?? null}
        onClose={closeDetails}
        onAction={handleAction}
        onOpenGoal={openLinkedGoal}
        onBack={backToPreviousGoal}
      />

      {cloneBatch && (
        <CloneGoalsLayer
          sources={cloneBatch.sources}
          defaultYear={cloneBatch.defaultYear}
          onReviewRow={setSetupRequest}
          onCreated={created => created.forEach(upsertGoal)}
          onClose={closeCloneBatch}
          onView={goal => {
            closeCloneBatch(goal.definition.schoolYear);
            setDetails({ goal, previous: null });
          }}
        />
      )}

      {bulkOpen && (
        <BulkUpdateLayer
          selected={selectedGoals}
          onChangeSelection={() => setBulkOpen(false)}
          onUpdated={updated => updated.forEach(upsertGoal)}
          onDone={failedIds => {
            // Selection mode stays on, with the failed goals still selected (§13.5).
            setBulkOpen(false);
            setSelectedIds(failedIds);
          }}
        />
      )}

      {/* New goals start in the school year the page shows (Phase 8 review). Above the clone layer when reviewing a copy. */}
      <GoalSetup request={setupRequest} schoolYear={schoolYear} onClose={() => setSetupRequest(null)} onSaved={handleSaved} />

      {cancelTarget && <CancelGoalDialog goal={cancelTarget} busy={cancelling} onConfirm={reason => void confirmCancel(reason)} onClose={() => setCancelTarget(null)} />}
    </>
  );
};

interface GoalsOverlayProps {
  isOpen: boolean;
  /** Back navigation to the Insights Dashboard. */
  onClose: () => void;
}

export const GoalsOverlay: React.FC<GoalsOverlayProps> = ({ isOpen, onClose }) => {
  const backButtonRef = useRef<HTMLButtonElement>(null);
  /** The page body's setup opener, for the header's Add Goal. */
  const openSetupRef = useRef<OpenSetup | null>(null);
  const registerOpenSetup = useCallback((open: OpenSetup | null) => {
    openSetupRef.current = open;
  }, []);
  /** Where the page body renders its header actions (Clone All Goals, Edit). */
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);

  // Open dropdowns handle Escape first (capture phase) and stop it, so this only runs when none is open.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Move focus into the page when it opens.
  useEffect(() => {
    if (isOpen) backButtonRef.current?.focus();
  }, [isOpen]);

  // Tab stays inside the topmost open layer: page, drawer, setup, Clone goals, Update targets, dialogs (Phase 10).
  useTopmostFocusTrap(isOpen);

  return (
    <ToastProvider>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goals-title"
        aria-hidden={!isOpen}
        // invisible (after the slide-out) keeps the closed page out of the tab order. Visibility flips at once on
        // open, so focus can move to Back, and only after the slide on close.
        className={`fixed inset-0 z-50 flex flex-col bg-white transform duration-300 ease-in-out ${
          isOpen ? 'visible translate-x-0 transition-transform' : 'invisible translate-x-full transition-[transform,visibility]'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-4 shadow-sm sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              ref={backButtonRef}
              type="button"
              onClick={onClose}
              title="Back to Insights"
              aria-label="Back to Insights"
              className="-ml-2 rounded-full p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <ChevronLeft size={22} />
            </button>
            <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 sm:flex">
              <GoalIcon size={20} className="text-indigo-600" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="goals-title" className="truncate text-xl font-bold text-gray-900">
                Goals
              </h2>
              <p className="truncate text-xs text-gray-500">Set measurable, time-bound targets and track progress by school year</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div ref={setHeaderActions} className="flex items-center gap-2" />
            <AddGoalButton onClick={() => openSetupRef.current?.(null)} />
          </div>
        </div>

        {isOpen && <GoalsPageContent registerOpenSetup={registerOpenSetup} headerActions={headerActions} />}
      </div>
    </ToastProvider>
  );
};
