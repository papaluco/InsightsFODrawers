// NXT-78519 Bulk Update targets (BRD §13): a full-screen layer opened from the selection bar. Shows which selected
// goals can't be updated and why, the unit group to update (one at a time), the change (direction, method, value)
// with explicit examples, a preview of current → proposed targets, then per-goal results. Rules live in
// actions/bulkUpdate.ts. Designed for Goals (spec §2.7), not copied from the Benchmark bulk-update screen.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRestoreFocus } from '../layerFocus';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Info, Layers, XCircle } from 'lucide-react';
import { getKpiDefinition } from '../../../../constants/kpiDefinitions';
import { btnPrimary, btnSecondary } from '../../../onboarding/components/ui/styles';
import {
  BULK_GROUP_LABELS,
  buildBulkPreview,
  buildBulkUpdatedGoal,
  describeBulkInput,
  getBulkMethods,
  getBulkValueUnit,
  getRevisionNote,
  groupByUnit,
  splitBulkSelection,
  validateBulkValue,
  type BulkChange,
  type BulkGroup,
  type BulkMethod,
  type BulkPreviewRow,
} from '../../actions/bulkUpdate';
import { bulkUpdateGoals } from '../../goalsMockService';
import { nowStamp } from '../../setup/setupSave';
import type { Goal } from '../../types';
import { formatGoalTarget } from '../../ui/goalFormat';
import { buildGoalStatement } from '../../ui/goalStatement';
import { GoalStatusChip } from '../GoalStatusChip';

type Result = { goal: Goal; ok: true; row: BulkPreviewRow } | { goal: Goal; ok: false; reason: string; row: BulkPreviewRow | null };

const GoalCell: React.FC<{ goal: Goal }> = ({ goal }) => (
  <>
    <p className="text-xs font-semibold text-gray-700">{getKpiDefinition(goal.definition.kpi).name}</p>
    <p className="line-clamp-2 text-gray-900" title={buildGoalStatement(goal.definition)}>
      {buildGoalStatement(goal.definition)}
    </p>
  </>
);

/** Segmented control in the setup's style. */
function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: Array<{ value: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex self-start overflow-hidden rounded-lg border border-gray-300">
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50 ${
            value === o.value ? 'bg-primary text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface BulkUpdateLayerProps {
  /** The selected goals (eligible or not). */
  selected: Goal[];
  /** "Change selection": back to the page with the selection as it is. */
  onChangeSelection: () => void;
  /** Saved goals go back to the page as they're updated. */
  onUpdated: (goals: Goal[]) => void;
  /** Close after the results: the page keeps selection mode with the failed goals still selected. */
  onDone: (failedIds: string[]) => void;
}

export const BulkUpdateLayer: React.FC<BulkUpdateLayerProps> = ({ selected, onChangeSelection, onUpdated, onDone }) => {
  // First, so it records the element that opened this layer before the layer moves focus (Phase 10).
  useRestoreFocus();
  const titleId = useId();
  const valueId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const { eligible, ineligible } = useMemo(() => splitBulkSelection(selected), [selected]);
  const groups = useMemo(() => groupByUnit(eligible), [eligible]);
  const [group, setGroup] = useState<BulkGroup | null>(groups[0]?.group ?? null);
  const [showIneligible, setShowIneligible] = useState(false);
  const [direction, setDirection] = useState<BulkChange['direction']>('increase');
  const [method, setMethod] = useState<BulkMethod>(group === 'percent' ? 'points' : 'percent');
  const [valueText, setValueText] = useState(group === 'percent' ? '1' : '10');
  /** PROTOTYPE ONLY: makes one goal fail so the partial-failure result can be reviewed. */
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [saving, setSaving] = useState(false);
  const [results, setResults] = useState<Result[] | null>(null);

  useEffect(() => headingRef.current?.focus(), [results]);

  const groupGoals = groups.find(g => g.group === group)?.goals ?? [];
  const valueError = validateBulkValue(valueText);
  const change: BulkChange | null = group && !valueError ? { direction, method, value: Number(valueText.replace(/[$,%\s]/g, '')) } : null;
  const preview = change ? buildBulkPreview(groupGoals, change) : [];
  const updatable = preview.filter(r => !r.error);
  const revisionNote = getRevisionNote(preview);

  const chooseGroup = (g: BulkGroup) => {
    setGroup(g);
    setMethod(g === 'percent' ? 'points' : 'percent');
    setValueText(g === 'percent' ? '1' : '10');
  };

  const doneRef = useRef(() => onDone([]));
  doneRef.current = () => onDone(results?.filter(r => !r.ok).map(r => r.goal.id) ?? []);
  // Escape closes the layer (keeping the selection), unless the setup is open above it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('[data-goal-setup-open]')) return;
      e.stopPropagation();
      if (saving) return;
      if (results) doneRef.current();
      else onChangeSelection();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [saving, results, onChangeSelection]);

  /** "Update N targets": saves each goal and reports each one. Guarded against double submission. */
  const submit = async () => {
    if (!change || !group || saving || updatable.length === 0) return;
    setSaving(true);
    const now = nowStamp();
    const updates = updatable.map(row => ({ before: row.goal, after: buildBulkUpdatedGoal(row, change, group, now), row }));
    try {
      const saved = await bulkUpdateGoals(updates.map(({ before, after }) => ({ before, after })), { simulateFailure });
      const out: Result[] = saved.map((r, i) => (r.ok ? { goal: r.goal, ok: true, row: updates[i].row } : { goal: r.goal, ok: false, reason: r.reason, row: updates[i].row }));
      // Rows the preview left out (KPI limits) are reported as failed with their reason.
      for (const row of preview.filter(r => r.error)) out.push({ goal: row.goal, ok: false, reason: row.error as string, row });
      onUpdated(out.filter(r => r.ok).map(r => r.goal));
      setResults(out);
    } finally {
      setSaving(false);
    }
  };

  const unitLabel = group ? getBulkValueUnit(group, method) : '';
  const examples = preview.filter(r => !r.error).slice(0, 2);

  return createPortal(
    // Portaled to the body: the Goals overlay (z-50) is its own stacking context, so this layer must sit outside it
    // to cover the details drawer (z-[55]).
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} data-goal-layer-open className="fixed inset-0 z-[56] flex flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-6">
        <h2 id={titleId} className="flex items-center gap-2 text-lg font-bold text-gray-900">
          <Layers className="h-5 w-5 text-indigo-600" aria-hidden="true" />
          Update targets
        </h2>
        <button type="button" onClick={() => (results ? doneRef.current() : onChangeSelection())} disabled={saving} className={btnSecondary}>
          {results ? 'Close' : 'Cancel'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-gray-50">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
          {results ? (
            <BulkResults results={results} headingRef={headingRef} />
          ) : (
            <>
              <div>
                <h3 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-gray-900 outline-none">
                  Change the targets of {eligible.length} {eligible.length === 1 ? 'goal' : 'goals'}
                </h3>
                <p className="mt-1 text-sm text-gray-600">
                  {selected.length} selected.{' '}
                  <button type="button" onClick={onChangeSelection} className="rounded font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                    Change selection
                  </button>
                </p>
              </div>

              {ineligible.length > 0 && (
                <section className="rounded-xl border border-gray-200 bg-white">
                  <button
                    type="button"
                    aria-expanded={showIneligible}
                    onClick={() => setShowIneligible(v => !v)}
                    className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50"
                  >
                    {showIneligible ? <ChevronDown className="h-4 w-4" aria-hidden="true" /> : <ChevronRight className="h-4 w-4" aria-hidden="true" />}
                    {ineligible.length} {ineligible.length === 1 ? "goal can't" : "goals can't"} be updated
                  </button>
                  {showIneligible && (
                    <ul className="divide-y divide-gray-100 border-t border-gray-100">
                      {ineligible.map(({ goal, reason }) => (
                        <li key={goal.id} className="flex items-start gap-4 px-4 py-2.5 text-sm">
                          <span className="min-w-0 flex-1">
                            <GoalCell goal={goal} />
                          </span>
                          <span className="w-64 shrink-0 text-gray-600">{reason}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {groups.length === 0 ? (
                <p className="rounded-xl border border-gray-200 bg-white px-4 py-6 text-sm text-gray-600">None of the selected goals can be updated. Change the selection to continue.</p>
              ) : (
                <>
                  {groups.length > 1 && group && (
                    <section aria-label="Unit group" className="flex flex-col gap-2">
                      <h4 className="text-sm font-semibold text-gray-900">Which targets do you want to update?</h4>
                      <Segmented
                        label="Which targets do you want to update?"
                        options={groups.map(g => ({ value: g.group, label: `${BULK_GROUP_LABELS[g.group]} · ${g.goals.length}` }))}
                        value={group}
                        onChange={chooseGroup}
                      />
                      <p className="text-xs text-gray-500">One unit at a time, so a change means the same thing for every goal updated.</p>
                    </section>
                  )}

                  {group && (
                    <section aria-label="Change" className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
                      <h4 className="text-sm font-semibold text-gray-900">Change</h4>
                      <div className="flex flex-wrap items-end gap-4">
                        <Segmented
                          label="Direction"
                          options={[
                            { value: 'increase', label: 'Increase' },
                            { value: 'decrease', label: 'Decrease' },
                          ]}
                          value={direction}
                          onChange={setDirection}
                        />
                        <div className="flex flex-col gap-1">
                          <span className="text-sm font-medium text-gray-700">By</span>
                          {getBulkMethods(group).length > 1 ? (
                            <Segmented label="Method" options={getBulkMethods(group).map(m => ({ value: m.method, label: m.label }))} value={method} onChange={setMethod} />
                          ) : (
                            <span className="py-2 text-sm font-semibold text-gray-900">{getBulkMethods(group)[0].label}</span>
                          )}
                        </div>
                        <div className="flex flex-col gap-1">
                          <label htmlFor={valueId} className="text-sm font-medium text-gray-700">
                            Value
                          </label>
                          <div className={`flex w-40 items-center overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-primary/20 ${valueError ? 'border-red-400' : 'border-gray-300 focus-within:border-primary'}`}>
                            {unitLabel === '$' && <span className="pl-3 text-sm text-gray-500">$</span>}
                            <input id={valueId} inputMode="decimal" value={valueText} onChange={e => setValueText(e.target.value)} aria-invalid={!!valueError} className="w-full border-0 bg-transparent px-3 py-2 text-sm text-gray-900 outline-none" />
                            {unitLabel !== '$' && <span className="pr-3 text-sm text-gray-500">{unitLabel}</span>}
                          </div>
                        </div>
                      </div>
                      {valueError ? (
                        <p className="text-sm font-medium text-red-600">{valueError}</p>
                      ) : (
                        examples.length > 0 && (
                          <p className="text-sm text-gray-700">
                            For example:{' '}
                            {examples.map((r, i) => (
                              <React.Fragment key={r.goal.id}>
                                {i > 0 && ' · '}
                                <span className="font-medium">
                                  {formatGoalTarget(r.example.from, r.goal.definition.measure.unit)} → {formatGoalTarget(r.example.to, r.goal.definition.measure.unit)} (
                                  {describeBulkInput(r.example.from, r.example.to, r.goal.definition.measure.unit, change as BulkChange)})
                                </span>
                              </React.Fragment>
                            ))}
                          </p>
                        )
                      )}
                      <p className="text-xs text-gray-500">Conditions stay as they are: At least stays At least, At most stays At most.</p>
                    </section>
                  )}

                  {preview.length > 0 && <PreviewTable rows={preview} />}
                </>
              )}
            </>
          )}
        </div>
      </div>

      {!results && (
        <div className="flex shrink-0 flex-col gap-2 border-t border-gray-200 bg-white px-4 py-3 sm:px-8">
          {revisionNote && (
            <p className="flex items-start gap-1.5 text-sm text-gray-700">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
              {revisionNote}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* PROTOTYPE ONLY: see BulkUpdateOptions.simulateFailure in goalsMockService. */}
            <label className="inline-flex items-center gap-2 rounded-lg border border-dashed border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-800">
              <span className="font-bold uppercase tracking-wider">Prototype</span>
              <input type="checkbox" checked={simulateFailure} onChange={e => setSimulateFailure(e.target.checked)} className="h-3.5 w-3.5 accent-amber-600" />
              Simulate a bulk failure
            </label>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onChangeSelection} disabled={saving} className={btnSecondary}>
                Cancel
              </button>
              <button type="button" onClick={() => void submit()} disabled={saving || updatable.length === 0} className={btnPrimary}>
                {saving ? 'Updating…' : `Update ${updatable.length} ${updatable.length === 1 ? 'target' : 'targets'}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
};

const PreviewTable: React.FC<{ rows: BulkPreviewRow[] }> = ({ rows }) => (
  <section aria-label="Preview" className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
    <table className="min-w-full text-sm">
      <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
        <tr>
          <th scope="col" className="px-4 py-3">Goal</th>
          <th scope="col" className="px-3 py-3">Status</th>
          <th scope="col" className="px-3 py-3">Current target</th>
          <th scope="col" className="px-3 py-3">Proposed target</th>
          <th scope="col" className="px-3 py-3">Change</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100">
        {rows.map(row => {
          return (
            <tr key={row.goal.id} className={`align-top ${row.error ? 'bg-gray-50/80' : ''}`}>
              <td className="max-w-[360px] px-4 py-3">
                <GoalCell goal={row.goal} />
              </td>
              <td className="px-3 py-3">
                <GoalStatusChip state={row.goal.state} />
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-gray-700">{row.currentText}</td>
              <td className={`whitespace-nowrap px-3 py-3 ${row.error ? 'text-gray-400 line-through' : 'font-semibold text-gray-900'}`}>{row.proposedText}</td>
              <td className="px-3 py-3">
                {row.error ? (
                  <span className="flex items-start gap-1 text-sm font-medium text-insightsUnfavorable">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Excluded. {row.error}.
                    </span>
                  </span>
                ) : (
                  <span className="whitespace-nowrap text-gray-800">{row.change}</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </section>
);

const BulkResults: React.FC<{ results: Result[]; headingRef: React.RefObject<HTMLHeadingElement> }> = ({ results, headingRef }) => {
  const updated = results.filter(r => r.ok).length;
  const failed = results.length - updated;
  return (
    <>
      <div>
        <h3 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-gray-900 outline-none">
          {updated} {updated === 1 ? 'target' : 'targets'} updated{failed ? `, ${failed} failed` : ''}
        </h3>
        <p className="mt-1 text-sm text-gray-600">{failed ? 'Failed goals stay selected so you can review them.' : 'Close to return to the Goals page.'}</p>
      </div>
      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white shadow-sm">
        {results.map(r => {
          return (
            <li key={r.goal.id} className="flex items-start gap-4 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <GoalCell goal={r.goal} />
              </span>
              <span className="w-72 shrink-0">
                {r.ok ? (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-insightsFavorable">
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Updated
                    </span>
                    <span className="block text-gray-600">
                      {r.row.currentText} → {r.row.proposedText}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-insightsUnfavorable">
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Failed
                    </span>
                    <span className="block text-gray-600">{r.reason}</span>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
};
