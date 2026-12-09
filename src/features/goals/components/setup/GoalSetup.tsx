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
  SETUP_STEPS,
  setupReducer,
  toStatementInput,
  type SetupState,
  type SetupStepId,
  type StepStatus,
} from '../../setup/setupState';
import { DatesStep, MeasureStep, PatternStep, PlaceholderStep, ScopeStep, SitesStep } from './SetupSteps';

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

interface GoalSetupProps {
  /** null = closed. A Draft goal continues its setup; null goal starts a new one. */
  request: { goal: Goal | null } | null;
  schoolYear: SchoolYear;
  onClose: () => void;
}

/** The open setup layer; mounted per request so each opening starts from fresh state. */
const GoalSetupLayer: React.FC<{ goal: Goal | null; schoolYear: SchoolYear; onClose: () => void }> = ({ goal, schoolYear, onClose }) => {
  const { showToast } = useToast();
  const [state, dispatch] = useReducer(setupReducer, undefined, () => createSetupState(goal, schoolYear));
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const step = SETUP_STEPS.find(s => s.id === state.current)!;
  const visible = getVisibleSteps(state.answers);
  const index = visible.findIndex(s => s.id === state.current);
  const statement = buildGoalStatement(toStatementInput(state.answers));
  const hint = getStatementHint(state.answers);
  const reviewMessage = state.review[state.current];

  /** Cancel, the close button and Esc warn before discarding unsaved changes (no warning if nothing changed). */
  const requestClose = () => (isDirty(state) ? setConfirmDiscard(true) : onClose());

  // Esc: closes the discard dialog first, otherwise asks to close the setup. Listened to in the bubble phase so
  // open dropdowns and date pickers handle it first; stopped here so the drawer and Goals page underneath don't.
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      if (confirmDiscard) setConfirmDiscard(false);
      else requestCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmDiscard]);

  // Each step change moves focus to its question and scrolls the content to the top.
  const currentStep = state.current;
  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [currentStep]);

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
            {state.mode === 'continue' ? 'Continue setup' : 'New goal'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={requestClose} className={btnSecondary}>
            Cancel
          </button>
          <button type="button" onClick={() => showToast('Saving drafts comes in a later phase')} className={btnPrimary}>
            Save Draft
          </button>
        </div>
      </div>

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
              {step.placeholder && <PlaceholderStep stepId={step.id} />}
            </div>
          </div>
          {/* Footer: Next validates the step and shows inline errors; it is never silently disabled. */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-8">
            {index > 0 ? (
              <button type="button" onClick={() => dispatch({ type: 'back' })} className={btnSecondary}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
            ) : (
              <span />
            )}
            {index < visible.length - 1 && (
              <button type="button" onClick={() => dispatch({ type: 'next' })} className={btnPrimary}>
                Next
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </main>
      </div>

      {confirmDiscard && (
        <ConfirmDialog title="Discard this goal?" confirmLabel="Discard" cancelLabel="Keep editing" destructive onConfirm={onClose} onClose={() => setConfirmDiscard(false)}>
          Your answers won't be saved.
        </ConfirmDialog>
      )}
    </div>
  );
};

export const GoalSetup: React.FC<GoalSetupProps> = ({ request, schoolYear, onClose }) =>
  request ? <GoalSetupLayer key={request.goal?.id ?? 'new'} goal={request.goal} schoolYear={schoolYear} onClose={onClose} /> : null;
