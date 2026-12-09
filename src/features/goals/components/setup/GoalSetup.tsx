// NXT-78516 guided setup (BRD §4.3): a full-screen layer over the Goals page (above the details drawer) with a
// growing goal statement, the step rail, and one question at a time. Part 1 builds steps 1–5; steps 6–8 are
// placeholders. State lives in setup/setupState.ts (a pure reducer).
import React, { useEffect, useId, useReducer, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { useToast } from '../../../../components/Common/toastContext';
import { ConfirmDialog, Notice } from '../../../onboarding/components/ui/primitives';
import { btnPrimary, btnSecondary, inputCls } from '../../../onboarding/components/ui/styles';
import type { Goal, SchoolYear } from '../../types';
import { buildGoalStatement } from '../../ui/goalStatement';
import {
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
  type SetupState,
  type SetupStepId,
  type StepStatus,
} from '../../setup/setupState';
import { DatesStep, MeasureStep, PatternStep, ScopeStep, SitesStep } from './SetupSteps';
import { RequirementStep, ReviewStep, TargetStep } from './SetupStepsFinal';
import { createGoal, updateGoal } from '../../goalsMockService';
import { DEMO_TODAY } from '../../data/goalsCalendar';
import { buildDefinition, classifyEdit, getMissingForActivation, type AnswerChange } from '../../setup/setupReview';
import { buildEditedGoal, buildNewGoal, buildUpdatedDraft, nowStamp } from '../../setup/setupSave';

/** Completed and flagged steps (and the current one) can be revisited from the rail. */
const isClickable = (status: StepStatus) => status === 'complete' || status === 'review' || status === 'current';

const StepIcon: React.FC<{ status: StepStatus; number: number }> = ({ status, number }) => {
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
            <span className={`text-sm font-semibold ${status === 'skipped' || status === 'todo' ? 'text-gray-500' : 'text-gray-900'}`}>{step.title}</span>
            {summary && <span className="line-clamp-2 text-xs text-gray-500">{summary}</span>}
            {status === 'review' && <span className="text-xs font-medium text-amber-700">Needs review</span>}
            {step.placeholder && !summary && <span className="text-xs text-gray-400">Next phase</span>}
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

interface GoalSetupProps {
  /** null = closed. A Draft continues its setup, a Scheduled or Active goal is edited, null starts a new one. */
  request: { goal: Goal | null } | null;
  /** New goals start in the school year the page shows. */
  schoolYear: SchoolYear;
  onClose: () => void;
  onSaved: (saved: SetupSaved) => void;
}

const TITLES = { new: 'New goal', continue: 'Continue setup', edit: 'Edit goal' } as const;

/** The open setup layer; mounted per request so each opening starts from fresh state. */
const GoalSetupLayer: React.FC<{ goal: Goal | null; schoolYear: SchoolYear; onClose: () => void; onSaved: (saved: SetupSaved) => void }> = ({ goal, schoolYear, onClose, onSaved }) => {
  const { showToast } = useToast();
  const [state, dispatch] = useReducer(setupReducer, undefined, () => createSetupState(goal, schoolYear));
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
  const hint = getStatementHint(a);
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
    const message = dates && dates.start > DEMO_TODAY ? 'Goal scheduled' : 'Goal activated';
    if (state.mode === 'continue' && goal) void persist(() => buildUpdatedDraft(goal, a, true, nowStamp()), false, message, true);
    else void persist(() => buildNewGoal(a, true, nowStamp()), true, message, true);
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

  return (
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close setup"
            title="Close"
            className="-ml-2 rounded-full p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <X size={20} />
          </button>
          <h2 id={titleId} className="text-lg font-bold text-gray-900">
            {TITLES[state.mode]}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={requestClose} disabled={saving} className={btnSecondary}>
            Cancel
          </button>
          {isEdit ? (
            <button type="button" onClick={saveChanges} disabled={saving} className={btnPrimary}>
              Save changes
            </button>
          ) : (
            <button type="button" onClick={saveDraft} disabled={saving} className={btnSecondary}>
              Save Draft
            </button>
          )}
        </div>
      </div>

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
        <ConfirmDialog title={isEdit ? 'Discard your changes?' : 'Discard this goal?'} confirmLabel="Discard" cancelLabel="Keep editing" destructive onConfirm={onClose} onClose={() => setConfirmDiscard(false)}>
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
    </div>
  );
};

export const GoalSetup: React.FC<GoalSetupProps> = ({ request, schoolYear, onClose, onSaved }) =>
  request ? <GoalSetupLayer key={request.goal?.id ?? 'new'} goal={request.goal} schoolYear={schoolYear} onClose={onClose} onSaved={onSaved} /> : null;
