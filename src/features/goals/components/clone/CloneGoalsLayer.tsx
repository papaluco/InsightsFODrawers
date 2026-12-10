// NXT-78518 batch clone (BRD §12.2, §12.3): "Clone" (selected goals) and "Clone All Goals" (the page's year) open
// this full-screen layer over the Goals page. One row per copy with its resolved dates, suggested baseline and
// status; rows can be deselected or reviewed in the guided setup. Finish with Save All as Drafts or Activate All,
// then a results list with links to the new goals. Rules live in setup/setupClone.ts.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRestoreFocus } from '../layerFocus';
import { AlertTriangle, CheckCircle2, Copy, PencilLine } from 'lucide-react';
import { getKpiDefinition } from '../../../../constants/kpiDefinitions';
import { ConfirmDialog } from '../../../onboarding/components/ui/primitives';
import { btnPrimary, btnSecondary, btnSm, inputCls } from '../../../onboarding/components/ui/styles';
import { CURRENT_SCHOOL_YEAR, GOALS_SCHOOL_YEARS, getGoalsSchoolYear } from '../../data/goalsCalendar';
import { createGoals } from '../../goalsMockService';
import { buildClonedGoal, nowStamp } from '../../setup/setupSave';
import {
  buildCloneRows,
  formatCloneSummary,
  getActivateAllMessage,
  getCloneBaselineText,
  getCloneDatesCell,
  getCloneRowStatus,
  summarizeCloneRows,
  type CloneRow,
  type CloneRowStatus,
} from '../../setup/setupClone';
import { getMeasureFor } from '../../setup/setupMeasures';
import { getGoalSites, getSiteTargets, getTarget, resolveDates, toStatementInput, type SetupAnswers } from '../../setup/setupState';
import { formatTargetSummary, hasCompleteTarget } from '../../ui/goalTargets';
import type { Goal, SchoolYear } from '../../types';
import { cadenceNoun } from '../../ui/goalFormat';
import { buildGoalStatement } from '../../ui/goalStatement';
import type { SetupRequest } from '../setup/GoalSetup';
import { GoalStatusChip } from '../GoalStatusChip';

const StatusCell: React.FC<{ status: CloneRowStatus }> = ({ status }) => {
  if (status.kind === 'ready') {
    return (
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-700">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        Ready
      </span>
    );
  }
  if (status.kind === 'review') {
    return (
      <span className="flex flex-col">
        <span className="inline-flex items-center gap-1 text-sm font-semibold text-amber-800">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Needs review
        </span>
        <span className="text-xs text-gray-600">{status.reasons.join('; ')}</span>
      </span>
    );
  }
  return (
    <span className="flex flex-col">
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-gray-700">
        <PencilLine className="h-4 w-4 shrink-0" aria-hidden="true" />
        Incomplete
      </span>
      <span className="text-xs text-gray-600">Will be saved as a draft · missing {status.missing.join(', ').toLowerCase()}</span>
    </span>
  );
};

/** The copy's target in words, from its answers ("≥ $1,000 per week", "Not set"). */
function targetText(a: SetupAnswers): string {
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const t = getTarget(a);
  if (!measure || !t) return 'Not set';
  // Per-site targets read "≥ 58–62% by site" (Phase 10 review).
  const d = { target: t, measure, scope: a.scope, siteTargets: getSiteTargets(a) };
  if (!hasCompleteTarget(d)) return 'Not set';
  const perInterval = a.patternKind === 'recurring' && a.cadence && measure.aggregation === 'total' && t.kind !== 'range' ? ` per ${cadenceNoun(a.cadence)}` : '';
  return formatTargetSummary(d, perInterval);
}

interface CloneGoalsLayerProps {
  /** The goals to copy (selected, or all goals in the page's year). */
  sources: Goal[];
  /** "Clone": the page's year; "Clone All": next year (§12.2). */
  defaultYear: SchoolYear;
  /** Opens one copy in the guided setup (clone mode); its answers come back through request.clone.apply. */
  onReviewRow: (request: SetupRequest) => void;
  /** The saved copies, for the page's list (those in the year it shows). */
  onCreated: (goals: Goal[]) => void;
  /** Closes the layer: after saving, the page switches to the destination year. */
  onClose: (shownYear: SchoolYear | null) => void;
  /** Result screen "View": the page switches to the copy's year and opens it in the drawer. */
  onView: (goal: Goal) => void;
}

type Phase = { kind: 'review' } | { kind: 'saving' } | { kind: 'done'; created: Goal[] };

export const CloneGoalsLayer: React.FC<CloneGoalsLayerProps> = ({ sources, defaultYear, onReviewRow, onCreated, onClose, onView }) => {
  // First, so it records the element that opened this layer before the layer moves focus (Phase 10).
  useRestoreFocus();
  const titleId = useId();
  const yearId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [year, setYear] = useState<SchoolYear>(defaultYear);
  const [rows, setRows] = useState<CloneRow[]>(() => buildCloneRows(sources, defaultYear));
  const [phase, setPhase] = useState<Phase>({ kind: 'review' });
  const [confirmActivate, setConfirmActivate] = useState(false);
  const summary = useMemo(() => summarizeCloneRows(rows), [rows]);
  const included = rows.filter(r => r.included);
  const yearLabel = getGoalsSchoolYear(year)?.label ?? `SY ${year}`;
  // Copies go into the current year or later (§12.2: clone forward).
  const years = GOALS_SCHOOL_YEARS.filter(y => y.schoolYear >= CURRENT_SCHOOL_YEAR);

  useEffect(() => headingRef.current?.focus(), []);

  const close = () => onClose(phase.kind === 'done' ? year : null);
  const closeRef = useRef(close);
  closeRef.current = close;

  // Escape closes the layer, unless the guided setup is open above it (it handles Escape) or a dialog is.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[data-goal-setup-open]')) return;
      e.stopPropagation();
      if (confirmActivate) setConfirmActivate(false);
      else if (phase.kind !== 'saving') closeRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [confirmActivate, phase.kind]);

  /** §12.2: changing the destination year re-resolves every row (choices made per row start over). */
  const changeYear = (y: SchoolYear) => {
    const keep = new Map(rows.map(r => [r.source.id, r.included]));
    setYear(y);
    setRows(buildCloneRows(sources, y).map(r => ({ ...r, included: keep.get(r.source.id) ?? true })));
  };

  const toggle = (id: string) => setRows(rs => rs.map(r => (r.source.id === id ? { ...r, included: !r.included } : r)));
  const allIncluded = rows.every(r => r.included);
  const toggleAll = () => setRows(rs => rs.map(r => ({ ...r, included: !allIncluded })));

  /** "Review": the copy opens in the setup; applying brings the answers back and clears the row's review flags. */
  const review = (row: CloneRow) =>
    onReviewRow({
      goal: null,
      clone: {
        source: row.source,
        answers: row.answers,
        review: row.review,
        apply: (answers: SetupAnswers) => setRows(rs => rs.map(r => (r.source.id === row.source.id ? { ...r, answers, review: {}, reasons: [] } : r))),
      },
    });

  /** Save All as Drafts, or Activate All (Ready rows activated, the rest saved as drafts). Guarded against double submission. */
  const save = async (activate: boolean) => {
    if (phase.kind !== 'review') return;
    setConfirmActivate(false);
    setPhase({ kind: 'saving' });
    const now = nowStamp();
    const copies = included.map(r => buildClonedGoal(r.source, r.answers, activate && getCloneRowStatus(r).kind === 'ready', now));
    try {
      const created = await createGoals(copies);
      onCreated(created);
      setPhase({ kind: 'done', created });
    } catch {
      setPhase({ kind: 'review' });
    }
  };

  return createPortal(
    // Portaled to the body: the Goals overlay (z-50) is its own stacking context, so this layer must sit outside it
    // to cover the details drawer (z-[55]).
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-goal-layer-open className="fixed inset-0 z-[56] flex flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-6">
        <h2 id={titleId} className="flex items-center gap-2 text-lg font-bold text-gray-900">
          <Copy className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          Clone goals
        </h2>
        <button type="button" onClick={close} disabled={phase.kind === 'saving'} className={btnSecondary}>
          {phase.kind === 'done' ? 'Close' : 'Cancel'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
          {phase.kind === 'done' ? (
            <CloneResults created={phase.created} yearLabel={yearLabel} headingRef={headingRef} onView={onView} />
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h3 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-gray-900 outline-none">
                    Review the copies
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    {sources.length} {sources.length === 1 ? 'goal' : 'goals'} to copy. Dates, baselines and statuses are worked out for the destination year.
                  </p>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor={yearId} className="text-[10px] font-bold uppercase tracking-[0.15em] text-gray-400">
                    Destination school year
                  </label>
                  <select id={yearId} value={year} onChange={e => changeYear(Number(e.target.value))} disabled={phase.kind === 'saving'} className={`${inputCls} !w-52`}>
                    {years.map(y => (
                      <option key={y.schoolYear} value={y.schoolYear}>
                        {y.label}
                        {y.schoolYear === CURRENT_SCHOOL_YEAR ? ' (Current)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Below ~1100px the table scrolls sideways rather than crushing the Goal column (Phase 10, 768 check). */}
              <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
                <table className="w-full min-w-[1080px] text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <tr>
                      <th scope="col" className="w-10 px-4 py-3">
                        <input type="checkbox" checked={allIncluded} onChange={toggleAll} aria-label="Include all goals" className="h-4 w-4 accent-primary" />
                      </th>
                      <th scope="col" className="px-3 py-3">Goal</th>
                      <th scope="col" className="px-3 py-3">Sites</th>
                      <th scope="col" className="px-3 py-3">Dates</th>
                      <th scope="col" className="px-3 py-3">Target</th>
                      <th scope="col" className="px-3 py-3">Baseline</th>
                      <th scope="col" className="px-3 py-3">Status</th>
                      <th scope="col" className="px-3 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {rows.map(row => {
                      const status = getCloneRowStatus(row);
                      const sites = getGoalSites(row.answers.sites);
                      const baseline = getCloneBaselineText(row);
                      const statement = buildGoalStatement(toStatementInput(row.answers));
                      return (
                        <tr key={row.source.id} className={`align-top ${row.included ? '' : 'bg-gray-50/80 text-gray-400'}`}>
                          <td className="px-4 py-3">
                            <input type="checkbox" checked={row.included} onChange={() => toggle(row.source.id)} aria-label={`Include: ${statement}`} className="h-4 w-4 accent-primary" />
                          </td>
                          <td className="min-w-[220px] max-w-[320px] px-3 py-3">
                            <p className={`text-xs font-semibold ${row.included ? 'text-gray-700' : ''}`}>{getKpiDefinition(row.source.definition.kpi).name}</p>
                            <p className={`line-clamp-2 ${row.included ? 'text-gray-900' : ''}`} title={statement}>
                              {statement}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {sites?.label ?? '—'}
                            {sites && sites.siteIds.length > 1 && <span className="block text-xs text-gray-500">{sites.siteIds.length} sites</span>}
                          </td>
                          <td className="max-w-[240px] px-3 py-3">
                            {(() => {
                              const cell = getCloneDatesCell(row);
                              return (
                                <>
                                  <span className={`block whitespace-nowrap ${status.kind === 'review' && !resolveDates(row.answers) ? 'font-medium text-amber-800' : ''}`}>{cell.dates}</span>
                                  {cell.detail && <span className="block text-xs text-gray-500">{cell.detail}</span>}
                                </>
                              );
                            })()}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3">{targetText(row.answers)}</td>
                          <td className="px-3 py-3">
                            <span className={baseline.value === 'Unavailable' ? 'text-gray-500' : ''}>{baseline.value}</span>
                            {baseline.period && <span className="block text-xs text-gray-500">{baseline.period}</span>}
                          </td>
                          <td className="min-w-[200px] px-3 py-3">{row.included ? <StatusCell status={status} /> : <span className="text-xs">Not included</span>}</td>
                          <td className="px-3 py-3 text-right">
                            <button type="button" onClick={() => review(row)} disabled={!row.included || phase.kind === 'saving'} className={`${btnSecondary} ${btnSm}`}>
                              Review
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>

      {phase.kind !== 'done' && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-8">
          <p className="text-sm font-medium text-gray-700" aria-live="polite">
            {formatCloneSummary(summary)}
          </p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void save(false)} disabled={included.length === 0 || phase.kind === 'saving'} className={btnSecondary}>
              Save All as Drafts
            </button>
            <button type="button" onClick={() => setConfirmActivate(true)} disabled={summary.ready === 0 || phase.kind === 'saving'} className={btnPrimary}>
              {phase.kind === 'saving' ? 'Saving…' : 'Activate All'}
            </button>
          </div>
        </div>
      )}

      {confirmActivate && (
        <ConfirmDialog title="Activate the ready goals?" confirmLabel="Activate All" cancelLabel="Back to review" onConfirm={() => void save(true)} onClose={() => setConfirmActivate(false)}>
          <p>{getActivateAllMessage(summary)}</p>
          <p>The copies go into {yearLabel}.</p>
        </ConfirmDialog>
      )}
    </div>,
    document.body,
  );
};

/** Result screen: what was created, each with a View link (§12.2). */
const CloneResults: React.FC<{ created: Goal[]; yearLabel: string; headingRef: React.RefObject<HTMLHeadingElement>; onView: (goal: Goal) => void }> = ({
  created,
  yearLabel,
  headingRef,
  onView,
}) => {
  const activated = created.filter(g => g.state !== 'draft').length;
  const drafts = created.length - activated;
  useEffect(() => headingRef.current?.focus(), [headingRef]);
  return (
    <>
      <div>
        <h3 ref={headingRef} tabIndex={-1} className="flex items-center gap-2 text-xl font-bold text-gray-900 outline-none">
          <CheckCircle2 className="h-6 w-6 text-indigo-600" aria-hidden="true" />
          {created.length} {created.length === 1 ? 'goal' : 'goals'} created: {activated} activated, {drafts} saved as {drafts === 1 ? 'a draft' : 'drafts'}
        </h3>
        <p className="mt-1 text-sm text-gray-600">The copies are in {yearLabel}. Close to see them on the Goals page.</p>
      </div>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
        {created.map(goal => (
          <li key={goal.id} className="flex items-center gap-3 px-4 py-3">
            <GoalStatusChip state={goal.state} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-gray-600">{getKpiDefinition(goal.definition.kpi).name}</span>
              <span className="block truncate text-sm text-gray-900" title={buildGoalStatement(goal.definition)}>
                {buildGoalStatement(goal.definition)}
              </span>
            </span>
            <button type="button" onClick={() => onView(goal)} className="rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
              View
            </button>
          </li>
        ))}
      </ul>
    </>
  );
};
