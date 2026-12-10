// NXT-78516 guided setup (BRD §4.3): a full-screen layer over the Goals page (above the details drawer) with a
// growing goal statement, the step rail, and one question at a time. State lives in setup/setupState.ts (a pure
// reducer). Also hosts Clone (NXT-78518 §12.1): a copy opened at Review, saved as a new goal, or (from the batch
// clone table) applied back to its row.
import React, { useEffect, useId, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRestoreFocus } from '../layerFocus';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Copy, Minus } from 'lucide-react';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog, Notice } from '../../../onboarding/components/ui/primitives';
import { btnPrimary, btnSecondary, inputCls } from '../../../onboarding/components/ui/styles';
import type { Goal, SchoolYear } from '../../types';
import { buildGoalStatement } from '../../ui/goalStatement';
import {
  createCloneSetupState,
  createSetupState,
  getStatementHint,
  getStepStatus,
  getStepSummary,
  getVisibleSteps,
  isDirty,
  resolveDates,
  SETUP_STEPS,
  setupReducer,
  toStatementInput,
  type SetupAnswers,
  type SetupState,
  type SetupStepId,
  type StepStatus,
} from '../../setup/setupState';
import { DatesStep, MeasureStep, PatternStep, ScopeStep, SitesStep } from './SetupSteps';
import { RequirementStep, ReviewStep, TargetStep } from './SetupStepsFinal';
import { createGoal, updateGoal } from '../../goalsMockService';
import { DEMO_TODAY } from '../../data/goalsCalendar';
import { buildDefinition, classifyEdit, getMissingForActivation, type AnswerChange } from '../../setup/setupReview';
import { buildClonedGoal, buildEditedGoal, buildNewGoal, buildUpdatedDraft, nowStamp } from '../../setup/setupSave';
import { cloneAnswers, getSourceStatement } from '../../setup/setupClone';

/** Completed and flagged steps (and the current one) can be revisited from the rail. */
const isClickable = (status: StepStatus) => status === 'complete' || status === 'review' || status === 'current';

const StepIcon: React.FC<{ status: StepStatus; number: number }> = ({ status, number }) => {
  // Steps that don't apply (one site, a final result): a dash, never a check (Phase 9 review).
  if (status === 'skipped') {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-dashed border-gray-300 text-gray-400" aria-label="Not needed">
        <Minus className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  if (status === 'review') return <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-label="Needs review" />;
  if (status === 'complete') {
    return (
      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-white" aria-label="Done">
        <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
        status === 'current' ? 'border-primary bg-primary text-white' : 'border-gray-300 text-gray-500'
      }`}
    >
      {number}
    </span>
  );
};

const StepRail: React.FC<{ state: SetupState; onGoTo: (step: SetupStepId) => void }> = ({ state, onGoTo }) => (
  <nav aria-label="Setup steps" className="flex flex-col gap-1 p-4">
    {SETUP_STEPS.map(step => {
      const status = getStepStatus(step.id, state);
      const summary = getStepSummary(step.id, state.answers);
      const clickable = isClickable(status);
      return (
        <button
          key={step.id}
          type="button"
          disabled={!clickable}
          aria-current={status === 'current' ? 'step' : undefined}
          onClick={() => onGoTo(step.id)}
          className={`flex items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
            status === 'current' ? 'bg-indigo-50 ring-1 ring-indigo-200' : clickable ? 'hover:bg-gray-50' : 'cursor-default'
          }`}
        >
          <StepIcon status={status} number={step.number} />
          <span className="flex min-w-0 flex-col">
            <span className={`text-sm font-semibold ${status === 'skipped' ? 'text-gray-400' : status === 'todo' ? 'text-gray-500' : 'text-gray-900'}`}>{step.title}</span>
            {summary && <span className={`line-clamp-2 text-xs ${status === 'skipped' ? 'text-gray-400' : 'text-gray-500'}`}>{summary}</span>}
            {status === 'review' && <span className="text-xs font-medium text-amber-700">Needs review</span>}
          </span>
        </button>
      );
    })}
  </nav>
);

/** Under 1024px: "Step 2 of 8" with a dropdown in place of the rail. */
const CompactStepPicker: React.FC<{ state: SetupState; onGoTo: (step: SetupStepId) => void }> = ({ state, onGoTo }) => {
  const id = useId();
  const current = SETUP_STEPS.find(s => s.id === state.current)!;
  return (
    <div className="flex items-center gap-3 border-b border-gray-200 bg-white px-4 py-2.5 lg:hidden">
      <label htmlFor={id} className="text-sm font-semibold text-gray-700">
        Step {current.number} of {SETUP_STEPS.length}
      </label>
      <select id={id} value={state.current} onChange={e => onGoTo(e.target.value as SetupStepId)} className={`${inputCls} !w-auto !py-1.5`}>
        {SETUP_STEPS.map(s => {
          const status = getStepStatus(s.id, state);
          return (
            <option key={s.id} value={s.id} disabled={!isClickable(status)}>
              {s.number}. {s.title}
              {status === 'review' ? ' (needs review)' : status === 'skipped' ? ' (not needed)' : ''}
            </option>
          );
        })}
      </select>
    </div>
  );
};

/** What the setup saved, for the page to show (card, toast, drawer). */
export interface SetupSaved {
  goal: Goal;
  message: string;
  /** Offer "View" in the toast (opens the drawer). */
  view: boolean;
}

/**
 * What the setup opens for: a new goal (goal null), a Draft's Continue setup or an edit (goal), or a copy (clone).
 * A clone with `apply` comes from the batch clone table: it starts from the row's answers and hands them back
 * instead of saving.
 */
export interface SetupRequest {
  goal: Goal | null;
  clone?: {
    source: Goal;
    answers?: SetupAnswers;
    review?: Partial<Record<SetupStepId, string>>;
    apply?: (answers: SetupAnswers) => void;
  };
}

interface GoalSetupProps {
  /** null = closed. */
  request: SetupRequest | null;
  /** New goals start in the school year the page shows. */
  schoolYear: SchoolYear;
  onClose: () => void;
  onSaved: (saved: SetupSaved) => void;
}

const TITLES = { new: 'New goal', continue: 'Continue setup', edit: 'Edit goal', clone: 'Clone goal' } as const;

function initialState(request: SetupRequest, schoolYear: SchoolYear): SetupState {
  const c = request.clone;
  if (!c) return createSetupState(request.goal, schoolYear);
  // §12.1: the copy starts in the source goal's school year; the user can change it in step 4.
  if (c.answers) return createCloneSetupState(c.source, c.answers, c.review ?? {});
  const copy = cloneAnswers(c.source);
  return createCloneSetupState(c.source, copy.answers, copy.review);
}

/** The open setup layer; mounted per request so each opening starts from fresh state. */
const GoalSetupLayer: React.FC<{ request: SetupRequest; schoolYear: SchoolYear; onClose: () => void; onSaved: (saved: SetupSaved) => void }> = ({ request, schoolYear, onClose, onSaved }) => {
  // First, so it records the element that opened this layer before the layer moves focus (Phase 10).
  useRestoreFocus();
  const { showToast } = useToast();
  const goal = request.goal;
  const clone = request.clone ?? null;
  /** Batch clone row: hand the answers back instead of saving. */
  const apply = clone?.apply ?? null;
  const [state, dispatch] = useReducer(setupReducer, undefined, () => initialState(request, schoolYear));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  /** Activate (or Save changes) was tried with answers missing: list them live until they're answered. */
  const [activateTried, setActivateTried] = useState(false);
  /** Edit: the material changes awaiting confirmation (§8.3). */
  const [revision, setRevision] = useState<AnswerChange[] | null>(null);
  /** Guards against double submission; buttons are disabled while saving. */
  const [saving, setSaving] = useState(false);
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const a = state.answers;
  const step = SETUP_STEPS.find(s => s.id === state.current)!;
  const visible = getVisibleSteps(a);
  const index = visible.findIndex(s => s.id === state.current);
  const statement = buildGoalStatement(toStatementInput(a));
  const hint = getStatementHint(a, state.current);
  const reviewMessage = state.review[state.current];
  const missing = activateTried ? getMissingForActivation(a) : [];
  const isEdit = state.mode === 'edit';

  /** Cancel, the close button and Esc warn before discarding unsaved changes (no warning if nothing changed). */
  const requestClose = () => (isDirty(state) ? setConfirmDiscard(true) : onClose());

  // Esc: closes an open dialog first, otherwise asks to close the setup. Listened to in the bubble phase so
  // open dropdowns and date pickers handle it first; stopped here so the drawer and Goals page underneath don't.
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (confirmDiscard) setConfirmDiscard(false);
      else if (revision) setRevision(null);
      else requestCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmDiscard, revision]);

  // Each step change moves focus to its question and scrolls the content to the top.
  const currentStep = state.current;
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [currentStep]);

  const persist = async (build: () => Goal, isNew: boolean, message: string, view: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      const saved = isNew ? await createGoal(build()) : await updateGoal(build());
      onSaved({ goal: saved, message, view });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'The goal could not be saved.');
      setSaving(false);
    }
  };

  /** Save Draft: needs at least what's measured; the rest can wait (§8.2). */
  const saveDraft = () => {
    if (!a.kpi || (a.kpi === 'Waste' && !a.wasteUnit)) {
      dispatch({ type: 'goToStep', step: 'measure' });
      dispatch({ type: 'setErrors', errors: { kpi: 'Choose what to measure before saving a draft.' } });
      return;
    }
    if (state.mode === 'continue' && goal) void persist(() => buildUpdatedDraft(goal, a, false, nowStamp()), false, 'Draft saved', false);
    else if (clone) void persist(() => buildClonedGoal(clone.source, a, false, nowStamp()), true, 'Draft saved', false);
    else void persist(() => buildNewGoal(a, false, nowStamp()), true, 'Draft saved', false);
  };

  /** Activate: every step must be complete, purpose included; otherwise list what's missing (§8.2). */
  const activate = () => {
    if (getMissingForActivation(a).length) {
      setActivateTried(true);
      dispatch({ type: 'goToStep', step: 'review' });
      return;
    }
    const dates = resolveDates(a);
    // §8.2: a goal whose dates already ended is evaluated straight away (Phase 9 review).
    const message = dates && dates.start > DEMO_TODAY ? 'Goal scheduled' : dates && dates.end < DEMO_TODAY ? 'Goal activated. Results are being evaluated.' : 'Goal activated';
    if (state.mode === 'continue' && goal) void persist(() => buildUpdatedDraft(goal, a, true, nowStamp()), false, message, true);
    else if (clone) void persist(() => buildClonedGoal(clone.source, a, true, nowStamp()), true, message, true);
    else void persist(() => buildNewGoal(a, true, nowStamp()), true, message, true);
  };

  /** Batch clone row: the reviewed answers go back to the table (nothing is saved yet). */
  const applyToCopy = () => {
    if (!apply) return;
    apply(a);
    onClose();
  };

  /** Edit: a material change is a revision and is confirmed first; a purpose-only change is just logged (§8.3). */
  const saveChanges = () => {
    if (!goal) return;
    if (getMissingForActivation(a).length) {
      setActivateTried(true);
      dispatch({ type: 'goToStep', step: 'review' });
      return;
    }
    const definition = buildDefinition(a);
    if (!definition) return;
    const { kind, material, purpose } = classifyEdit(goal.definition, definition);
    if (kind === 'none') {
      showToast('No changes to save.');
      onClose();
    } else if (kind === 'purpose') {
      void persist(() => buildEditedGoal(goal, a, nowStamp()).goal, false, "Purpose updated. Purpose changes are logged but don't mark the goal Revised.", false);
    } else setRevision([...material, ...(purpose ? [purpose] : [])]);
  };

  const confirmRevision = () => {
    if (!goal) return;
    setRevision(null);
    void persist(() => buildEditedGoal(goal, a, nowStamp()).goal, false, 'Revision saved. The goal now shows Revised.', true);
  };

  const editBanner = isEdit && goal
    ? `This goal is ${goal.state === 'scheduled' ? 'scheduled' : 'active'}. Changing what's measured, sites, scope, dates, baseline, target, pattern or success requirement is a revision: the original commitment is kept, results are recalculated, and the goal shows Revised.`
    : null;
  const onReview = state.current === 'review';

  return createPortal(
    // Portaled to the body: the Goals overlay (z-50) is its own stacking context, so this layer must sit outside it
    // to cover the details drawer (z-[55]).
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-goal-setup-open
      // Above the details drawer (z-[55]) and below toasts (z-[70]).
      className="fixed inset-0 z-[58] flex flex-col bg-white"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-6">
        {/* No close icon: Cancel does the same (Phase 9 review). */}
        <h2 id={titleId} className="text-lg font-bold text-gray-900">
          {TITLES[state.mode]}
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={requestClose} disabled={saving} className={btnSecondary}>
            Cancel
          </button>
          {/* Next (or Activate) stays the page's primary action; Save Draft is secondary and, on Review, only in the footer. */}
          {isEdit ? (
            <button type="button" onClick={saveChanges} disabled={saving} className={btnPrimary}>
              Save changes
            </button>
          ) : (
            !apply &&
            !onReview && (
              <button type="button" onClick={saveDraft} disabled={saving} className={btnSecondary}>
                Save Draft
              </button>
            )
          )}
        </div>
      </div>

      {clone && (
        <div className="shrink-0 border-b border-indigo-100 bg-white px-4 py-2.5 sm:px-6">
          <p className="flex items-start gap-2 text-sm text-gray-700">
            <Copy className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" aria-hidden="true" />
            <span>
              <span className="font-semibold text-gray-900">Copied from:</span> {getSourceStatement(clone.source)}.{' '}
              {apply ? 'Review the sites, dates and target, then apply them to the copy.' : 'Review the sites, dates and target, then save or activate.'}
            </span>
          </p>
        </div>
      )}

      {editBanner && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2.5 sm:px-6">
          <p className="flex items-start gap-2 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {editBanner}
          </p>
        </div>
      )}

      {/* Growing goal statement (sticky under the header) */}
      <div className="shrink-0 border-b border-indigo-100 bg-indigo-50/50 px-4 py-3 sm:px-6" aria-live="polite">
        <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-500">Goal statement</p>
        <p className="mt-0.5 line-clamp-2 text-base font-medium text-gray-900">
          {statement || <span className="text-gray-400">Your goal statement builds here as you answer.</span>}
          {statement && hint && <span className="font-normal italic text-gray-400"> {hint}</span>}
        </p>
      </div>

      <CompactStepPicker state={state} onGoTo={s => dispatch({ type: 'goToStep', step: s })} />

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-[260px] shrink-0 overflow-y-auto border-r border-gray-200 bg-gray-50/50 lg:block">
          <StepRail state={state} onGoTo={s => dispatch({ type: 'goToStep', step: s })} />
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div ref={contentRef} className="flex-1 overflow-y-auto">
            <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-8 sm:px-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-gray-400">
                  Step {step.number} · {step.title}
                </p>
                <h3 ref={headingRef} tabIndex={-1} className="mt-1 text-xl font-bold text-gray-900 outline-none">
                  {step.question}
                </h3>
              </div>
              {reviewMessage && <Notice tone="amber">{reviewMessage}</Notice>}
              {state.current === 'measure' && <MeasureStep state={state} dispatch={dispatch} />}
              {state.current === 'sites' && <SitesStep state={state} dispatch={dispatch} />}
              {state.current === 'scope' && <ScopeStep state={state} dispatch={dispatch} />}
              {state.current === 'dates' && <DatesStep state={state} dispatch={dispatch} />}
              {state.current === 'pattern' && <PatternStep state={state} dispatch={dispatch} />}
              {state.current === 'target' && <TargetStep state={state} dispatch={dispatch} />}
              {state.current === 'requirement' && <RequirementStep state={state} dispatch={dispatch} />}
              {state.current === 'review' && <ReviewStep state={state} dispatch={dispatch} missing={missing} original={state.original} />}
            </div>
          </div>
          {/* Footer: Next validates the step and shows inline errors; it is never silently disabled. */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-8">
            {index > 0 ? (
              <button type="button" onClick={() => dispatch({ type: 'back' })} disabled={saving} className={btnSecondary}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            ) : (
              <span />
            )}
            {state.current === 'review' ? (
              isEdit ? (
                <button type="button" onClick={saveChanges} disabled={saving} className={btnPrimary}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              ) : apply ? (
                <button type="button" onClick={applyToCopy} className={btnPrimary}>
                  Apply to copy
                </button>
              ) : (
                <span className="flex items-center gap-2">
                  <button type="button" onClick={saveDraft} disabled={saving} className={btnSecondary}>
                    Save Draft
                  </button>
                  <button type="button" onClick={activate} disabled={saving} className={btnPrimary}>
                    {saving ? 'Saving…' : 'Activate Goal'}
                  </button>
                </span>
              )
            ) : (
              index < visible.length - 1 && (
                <button type="button" onClick={() => dispatch({ type: 'next' })} disabled={saving} className={btnPrimary}>
                  Next
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )
            )}
          </div>
        </main>
      </div>

      {confirmDiscard && (
        <ConfirmDialog title={isEdit ? 'Discard your changes?' : apply ? 'Discard your changes to this copy?' : clone ? 'Discard this copy?' : 'Discard this goal?'} confirmLabel="Discard" cancelLabel="Keep editing" destructive onConfirm={onClose} onClose={() => setConfirmDiscard(false)}>
          Your answers won't be saved.
        </ConfirmDialog>
      )}
      {revision && (
        <ConfirmDialog title="Save this revision?" confirmLabel="Save revision" cancelLabel="Keep editing" busy={saving} onConfirm={confirmRevision} onClose={() => setRevision(null)}>
          <ul className="space-y-1">
            {revision.map(c => (
              <li key={c.field}>
                <span className="font-semibold text-gray-800">{c.field}:</span> {c.from} → {c.to}
              </li>
            ))}
          </ul>
          <p>Results, including completed weeks, will be recalculated using the revised definition. The original commitment stays visible in the goal's details.</p>
        </ConfirmDialog>
      )}
    </div>,
    document.body,
  );
};

export const GoalSetup: React.FC<GoalSetupProps> = ({ request, schoolYear, onClose, onSaved }) =>
  request ? (
    <GoalSetupLayer
      key={request.clone ? `clone-${request.clone.source.id}` : (request.goal?.id ?? 'new')}
      request={request}
      schoolYear={schoolYear}
      onClose={onClose}
      onSaved={onSaved}
    />
  ) : null;
