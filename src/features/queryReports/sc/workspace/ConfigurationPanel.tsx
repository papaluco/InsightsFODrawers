// Configuration (Visual mode, brief screen 3): COLUMNS as chips in output order (drag to reorder; fx and ⇅ badges; click for
// column settings; × removes), FILTERS as chips (Match all or any; groups), SUMMARIZE (group by + measures + filters on the
// summary) and OPTIONS (Top N with Percentage, Distinct). All edits go through workspace/model.ts.

import { SUMMARIZE_LABEL, SUMMARIZE_SECTION } from '../../workspace/labels';
import { useState } from 'react';
import { ArrowDownAZ, ArrowUpAZ, EyeOff, Plus, Trash2, X } from 'lucide-react';
import type { Dictionary } from '../../engine/dictionary';
import type { ParameterDef } from '../../engine/parameters';
import { DISTRICT_FIELD, type MeasureFn, type VisualCondition, type VisualDefinition, type VisualHaving } from '../../engine/visual';
import type { PanelNode } from '../../workspace/dataPanel';
import {
  addCondition, addFormulaField, addGroup, addSourceField, allConditions, describeCondition, fieldLabel, findFieldBySource, moveField, nextId,
  removeCondition, removeField, setGroupOp, updateCondition, updateField, type ConditionRef,
} from '../../workspace/model';
import { FilterMenu, type FilterApply } from './FilterMenu';
import { FormulaEditor } from './FormulaEditor';
import { ScSelect, ScTextField, ScToggle } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

interface Props {
  def: VisualDefinition;
  dict: Dictionary;
  params: ParameterDef[];
  panel: PanelNode[];
  readOnly: boolean;
  paramDisplay: (name: string) => string | undefined;
  setDef: (next: VisualDefinition) => void;
  setParams: (updater: (prev: ParameterDef[]) => ParameterDef[]) => void;
  onOpenColumn: (id: string) => void;
  loadOptions: (source: { table: string; column: string }) => Promise<string[]>;
  /** More than one district is in scope: District can be a group-by option and counted. */
  multiDistrict?: boolean;
}

const MEASURES: Array<{ fn: MeasureFn; label: string }> = [
  { fn: 'COUNT', label: 'Count' }, { fn: 'COUNT_DISTINCT', label: 'Count distinct' }, { fn: 'SUM', label: 'Sum' },
  { fn: 'AVG', label: 'Average' }, { fn: 'MIN', label: 'Min' }, { fn: 'MAX', label: 'Max' },
];
const HAVING_OPS: Array<{ op: VisualHaving['operator']; label: string }> = [
  { op: 'greaterThan', label: 'is greater than' }, { op: 'greaterOrEqual', label: 'is at least' }, { op: 'lessThan', label: 'is less than' },
  { op: 'lessOrEqual', label: 'is at most' }, { op: 'equals', label: 'is' }, { op: 'notEquals', label: 'is not' },
];

const chip = 'inline-flex items-center gap-1 rounded-full border bg-white pl-3 pr-1 text-[13px] leading-8';
const rowLabel = 'w-[92px] shrink-0 pt-1.5 text-[12px] font-bold uppercase tracking-wide text-gray-600';

export function ConfigurationPanel({ def, dict, params, panel, readOnly, paramDisplay, setDef, setParams, onOpenColumn, loadOptions, multiDistrict }: Props) {
  const [menu, setMenu] = useState<null | { editing: { ref: ConditionRef; cond: VisualCondition } | null }>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [formula, setFormula] = useState<null | { label: string; expression: string }>(null);
  const summarize = def.summarize;
  const conditions = allConditions(def);
  const columnLabels = def.fields.map((f) => fieldLabel(dict, f));

  // --- Filters ------------------------------------------------------------------------------------
  const applyFilter = (a: FilterApply): string | null => {
    let next = def;
    let fieldId = a.fieldId;
    if (!fieldId && a.addField) {
      const { node, field } = a.addField;
      const existing = findFieldBySource(next, field.table.key, field.column.name, field.raw);
      if (existing) fieldId = existing.id;
      else {
        const r = addSourceField(next, dict, node.root, field.table, field.column, field.raw);
        if (!r.ok) return r.message;
        next = r.def;
        fieldId = findFieldBySource(next, field.table.key, field.column.name, field.raw)!.id;
        next = updateField(next, fieldId, { hidden: true }); // filter-only: not shown as a column
      }
    }
    if (!fieldId) return 'Pick a field.';
    const cond = { ...a.cond, field: fieldId };
    if (a.ref) next = updateCondition(next, a.ref, cond);
    else {
      let g = a.group;
      if (g === 'new') {
        next = addGroup(next);
        g = next.filters.groups.length - 1;
      }
      next = addCondition(next, g, cond);
    }
    setDef(next);
    if (a.param) {
      const p = a.param;
      setParams((prev) => (prev.some((x) => x.name === p.name) ? prev.map((x) => (x.name === p.name ? p : x)) : [...prev, p]));
    }
    setMenu(null);
    return null;
  };

  const condChip = (ref: ConditionRef, cond: VisualCondition) => (
    <li key={`${ref.group}-${ref.index}`} className={`${chip} border-primary/40 text-gray-900`}>
      <button type="button" onClick={() => setMenu({ editing: { ref, cond } })} className="max-w-[320px] truncate pr-1 hover:text-primary" aria-label={`Edit filter: ${describeCondition(def, dict, cond, params, paramDisplay)}`}>
        {describeCondition(def, dict, cond, params, paramDisplay)}
      </button>
      {!readOnly && (
        <button type="button" onClick={() => setDef(removeCondition(def, ref))} aria-label="Remove filter" className="rounded-full p-1 text-gray-600 hover:bg-gray-200">
          <X size={14} />
        </button>
      )}
    </li>
  );

  // --- Summarize --------------------------------------------------------------------------------------
  const setSummarize = (s: VisualDefinition['summarize']) => setDef({ ...def, summarize: s });
  const toggleSummarize = (on: boolean) =>
    setSummarize(on ? { groupBy: [], measures: [{ id: 'm1', label: 'Rows', fn: 'COUNT' }], having: [] } : null);
  const patchMeasure = (id: string, p: Partial<NonNullable<typeof summarize>['measures'][number]>) =>
    setSummarize({ ...summarize!, measures: summarize!.measures.map((m) => (m.id === id ? { ...m, ...p } : m)) });

  const top = def.top == null ? { value: '', percent: false } : typeof def.top === 'number' ? { value: String(def.top), percent: false } : { value: String(def.top.value), percent: def.top.percent };
  const setTop = (value: string, percent: boolean) => {
    const n = Math.trunc(Number(value));
    setDef({ ...def, top: value === '' || !(n > 0) ? null : percent ? { value: Math.min(n, 100), percent: true } : n });
  };

  return (
    <section aria-label="Configuration" className="rounded border border-gray-200 bg-white p-4">
      <fieldset disabled={readOnly && false} className="space-y-4">
        {/* Columns */}
        <div className="flex gap-3">
          <h3 className={rowLabel}>Columns</h3>
          <div className="min-w-0 flex-1">
            <ul className="flex flex-wrap items-center gap-2" aria-label="Columns in output order">
              {def.fields.length === 0 && <li className="py-1.5 text-[13px] text-gray-600">Check fields in the Data panel to add columns.</li>}
              {def.fields.map((f) => {
                const sort = (def.sort ?? []).find((s) => s.field === f.id);
                const hasFx = !!f.calc || !!f.transforms?.length;
                const label = fieldLabel(dict, f);
                return (
                  <li
                    key={f.id}
                    draggable={!readOnly}
                    onDragStart={() => setDragId(f.id)}
                    onDragEnd={() => { setDragId(null); setOverId(null); }}
                    onDragOver={(e) => { if (dragId && dragId !== f.id) { e.preventDefault(); setOverId(f.id); } }}
                    onDrop={(e) => { e.preventDefault(); if (dragId) setDef(moveField(def, dragId, f.id)); setDragId(null); setOverId(null); }}
                    className={`${chip} ${f.hidden ? 'border-dashed border-gray-300 text-gray-500' : 'border-gray-300 text-gray-900'} ${overId === f.id ? 'ring-2 ring-primary' : ''} ${readOnly ? '' : 'cursor-grab'}`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenColumn(f.id)}
                      onKeyDown={(e) => {
                        if (readOnly || !e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
                        e.preventDefault();
                        const i = def.fields.findIndex((x) => x.id === f.id);
                        const before = e.key === 'ArrowLeft' ? def.fields[i - 1]?.id : def.fields[i + 2]?.id ?? null;
                        if (e.key === 'ArrowLeft' ? i > 0 : i < def.fields.length - 1) setDef(moveField(def, f.id, before ?? null));
                      }}
                      aria-label={`${label}${f.hidden ? ' (hidden from output)' : ''}. Open column settings. Alt plus arrow keys move it.`}
                      className="flex items-center gap-1.5 hover:text-primary"
                    >
                      {f.hidden && <EyeOff size={13} aria-hidden />}
                      {label}
                      {hasFx && <span className="rounded bg-primary/10 px-1 text-[10px] font-bold italic text-primary" title="Calculated or transformed">fx</span>}
                      {sort && (sort.dir === 'asc' ? <ArrowUpAZ size={14} className="text-primary" aria-label="Sorted ascending" /> : <ArrowDownAZ size={14} className="text-primary" aria-label="Sorted descending" />)}
                    </button>
                    {!readOnly && (
                      <button type="button" onClick={() => setDef(removeField(def, f.id))} aria-label={`Remove ${label}`} className="rounded-full p-1 text-gray-600 hover:bg-gray-200">
                        <X size={14} />
                      </button>
                    )}
                  </li>
                );
              })}
              {!readOnly && (
                <li>
                  <button type="button" onClick={() => setFormula({ label: '', expression: '' })} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-primary px-3 text-[13px] font-semibold text-primary hover:bg-primary/5" disabled={def.fields.length === 0} title={def.fields.length === 0 ? 'Add a column first' : 'Add a calculated column from a formula'}>
                    <Plus size={14} aria-hidden /> Calculated column
                  </button>
                </li>
              )}
            </ul>
            {formula && (
              <div className="mt-3 max-w-[560px] space-y-3 rounded border border-gray-200 bg-gray-50/60 p-3">
                <ScTextField label="Column name" required value={formula.label} onChange={(e) => setFormula({ ...formula, label: e.target.value })} />
                <FormulaEditor value={formula.expression} onChange={(expression) => setFormula({ ...formula, expression })} fieldLabels={columnLabels} />
                <div className="flex justify-end gap-2">
                  <ScButton variant="text" onClick={() => setFormula(null)}>Cancel</ScButton>
                  <ScButton
                    disabled={!formula.label.trim() || !formula.expression.trim()}
                    onClick={() => {
                      const next = addFormulaField(def, formula.label.trim(), formula.expression.trim());
                      setDef(next);
                      setFormula(null);
                      onOpenColumn(next.fields[next.fields.length - 1].id);
                    }}
                  >
                    Add
                  </ScButton>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-3">
          <h3 className={rowLabel}>Filters</h3>
          <div className="relative min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {conditions.length > 1 && (
                <label className="flex items-center gap-1.5 text-[13px] text-gray-700">
                  Match
                  <select value={def.filters.op} disabled={readOnly} onChange={(e) => setDef(setGroupOp(def, null, e.target.value as 'AND' | 'OR'))} className="h-8 rounded border border-gray-300 bg-white px-1.5">
                    <option value="AND">all</option>
                    <option value="OR">any</option>
                  </select>
                </label>
              )}
              <ul className="contents">{def.filters.conditions.map((c, index) => condChip({ group: null, index }, c))}</ul>
              {def.filters.groups.map((g, gi) => (
                <div key={gi} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-2 py-1" role="group" aria-label={`Group ${gi + 1}`}>
                  <span className="text-[12px] font-semibold text-gray-600">Group {gi + 1}</span>
                  <select aria-label={`Match in group ${gi + 1}`} value={g.op} disabled={readOnly} onChange={(e) => setDef(setGroupOp(def, gi, e.target.value as 'AND' | 'OR'))} className="h-7 rounded border border-gray-300 bg-white px-1 text-[12px]">
                    <option value="AND">all of</option>
                    <option value="OR">any of</option>
                  </select>
                  <ul className="contents">{g.conditions.map((c, index) => condChip({ group: gi, index }, c))}</ul>
                </div>
              ))}
              {!readOnly && (
                <button type="button" disabled={def.fields.length === 0} onClick={() => setMenu({ editing: null })} className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-primary px-3 text-[13px] font-semibold text-primary hover:bg-primary/5 disabled:opacity-40" title={def.fields.length === 0 ? 'Add a column first' : undefined}>
                  <Plus size={14} aria-hidden /> Filter
                </button>
              )}
              {conditions.length === 0 && readOnly && <span className="py-1.5 text-[13px] text-gray-600">None</span>}
            </div>
            {menu && (
              <FilterMenu
                key={menu.editing ? `${menu.editing.ref.group}-${menu.editing.ref.index}` : 'new'}
                def={def}
                dict={dict}
                params={params}
                panel={panel}
                editing={menu.editing}
                readOnly={readOnly}
                loadOptions={loadOptions}
                onApply={applyFilter}
                onRemove={menu.editing ? () => { setDef(removeCondition(def, menu.editing!.ref)); setMenu(null); } : undefined}
                onClose={() => setMenu(null)}
              />
            )}
          </div>
        </div>

        {/* Summarize */}
        <div className="flex gap-3">
          <h3 className={rowLabel}>{SUMMARIZE_SECTION}</h3>
          <div className="min-w-0 flex-1 space-y-3">
            <ScToggle label={SUMMARIZE_LABEL} checked={!!summarize} onChange={toggleSummarize} disabled={readOnly || def.fields.length === 0} />
            {summarize && (
              <div className="space-y-4 rounded border border-gray-200 bg-gray-50/60 p-3">
                <fieldset disabled={readOnly}>
                  <legend className="mb-1.5 text-[12px] font-semibold text-gray-700">Group by</legend>
                  <div className="flex flex-wrap gap-x-5 gap-y-1">
                    {def.fields.map((f) => (
                      <label key={f.id} className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" checked={summarize.groupBy.includes(f.id)} onChange={(e) => setSummarize({ ...summarize, groupBy: e.target.checked ? [...summarize.groupBy, f.id] : summarize.groupBy.filter((g) => g !== f.id) })} className="h-4 w-4 accent-primary" />
                        {fieldLabel(dict, f)}
                      </label>
                    ))}
                    {multiDistrict && (
                      <label className="flex items-center gap-1.5 text-[13px]">
                        <input type="checkbox" checked={summarize.groupBy.includes(DISTRICT_FIELD)} onChange={(e) => setSummarize({ ...summarize, groupBy: e.target.checked ? [...summarize.groupBy, DISTRICT_FIELD] : summarize.groupBy.filter((g) => g !== DISTRICT_FIELD) })} className="h-4 w-4 accent-primary" />
                        District
                      </label>
                    )}
                  </div>
                </fieldset>
                <fieldset disabled={readOnly} className="space-y-3">
                  <legend className="mb-1.5 text-[12px] font-semibold text-gray-700">Measures</legend>
                  {summarize.measures.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-end gap-2">
                      <ScSelect label="Calculate" className="w-[150px]" value={m.fn} onChange={(e) => patchMeasure(m.id, { fn: e.target.value as MeasureFn, ...(e.target.value === 'COUNT' ? {} : m.field ? {} : { field: def.fields[0]?.id }) })}>
                        {MEASURES.map((x) => <option key={x.fn} value={x.fn}>{x.label}</option>)}
                      </ScSelect>
                      <ScSelect label="Of" className="w-[190px]" value={m.field ?? ''} onChange={(e) => patchMeasure(m.id, { field: e.target.value || undefined })}>
                        {m.fn === 'COUNT' && <option value="">All rows</option>}
                        {def.fields.map((f) => <option key={f.id} value={f.id}>{fieldLabel(dict, f)}</option>)}
                        {multiDistrict && m.fn === 'COUNT_DISTINCT' && <option value={DISTRICT_FIELD}>District</option>}
                      </ScSelect>
                      <ScTextField label="Name" className="w-[150px]" value={m.label} onChange={(e) => patchMeasure(m.id, { label: e.target.value })} />
                      {summarize.measures.length > 1 && (
                        <button type="button" aria-label={`Remove ${m.label}`} onClick={() => setSummarize({ ...summarize, measures: summarize.measures.filter((x) => x.id !== m.id), having: summarize.having.filter((h) => h.measure !== m.id) })} className="mb-1.5 rounded p-1.5 text-gray-600 hover:bg-red-100 hover:text-red-700"><Trash2 size={15} /></button>
                      )}
                    </div>
                  ))}
                  <button type="button" onClick={() => setSummarize({ ...summarize, measures: [...summarize.measures, { id: nextId('m', summarize.measures.map((x) => x.id)), label: 'Rows', fn: 'COUNT' }] })} className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"><Plus size={14} /> Add a measure</button>
                </fieldset>
                <fieldset disabled={readOnly} className="space-y-3">
                  <legend className="mb-1.5 text-[12px] font-semibold text-gray-700">Filter the summary</legend>
                  {summarize.having.map((h, i) => (
                    <div key={i} className="flex flex-wrap items-end gap-2">
                      <ScSelect label="Where" className="w-[150px]" value={h.measure} onChange={(e) => setSummarize({ ...summarize, having: summarize.having.map((x, j) => (j === i ? { ...x, measure: e.target.value } : x)) })}>
                        {summarize.measures.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                      </ScSelect>
                      <ScSelect label="Is" className="w-[170px]" value={h.operator} onChange={(e) => setSummarize({ ...summarize, having: summarize.having.map((x, j) => (j === i ? { ...x, operator: e.target.value as VisualHaving['operator'] } : x)) })}>
                        {HAVING_OPS.map((o) => <option key={o.op} value={o.op}>{o.label}</option>)}
                      </ScSelect>
                      <ScTextField label="Value" type="number" className="w-[110px]" value={h.value} onChange={(e) => setSummarize({ ...summarize, having: summarize.having.map((x, j) => (j === i ? { ...x, value: Number(e.target.value) } : x)) })} />
                      <button type="button" aria-label="Remove this summary filter" onClick={() => setSummarize({ ...summarize, having: summarize.having.filter((_, j) => j !== i) })} className="mb-1.5 rounded p-1.5 text-gray-600 hover:bg-red-100 hover:text-red-700"><Trash2 size={15} /></button>
                    </div>
                  ))}
                  <button type="button" onClick={() => setSummarize({ ...summarize, having: [...summarize.having, { measure: summarize.measures[0].id, operator: 'greaterThan', value: 0 }] })} className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"><Plus size={14} /> Add a summary filter</button>
                </fieldset>
              </div>
            )}
          </div>
        </div>

        {/* Options */}
        <div className="flex gap-3">
          <h3 className={rowLabel}>Options</h3>
          <fieldset disabled={readOnly} className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <ScTextField label="Top" type="number" min={1} className="w-[110px]" value={top.value} onChange={(e) => setTop(e.target.value, top.percent)} />
            <label className="flex items-center gap-1.5 pb-2 text-[13px]">
              <input type="checkbox" checked={top.percent} disabled={top.value === ''} onChange={(e) => setTop(top.value, e.target.checked)} className="h-4 w-4 accent-primary" />
              Percentage
            </label>
            <label className="flex items-center gap-1.5 pb-2 text-[13px]">
              <input type="checkbox" checked={!!def.distinct} onChange={(e) => setDef({ ...def, distinct: e.target.checked })} className="h-4 w-4 accent-primary" />
              Distinct
            </label>
          </fieldset>
        </div>
      </fieldset>
    </section>
  );
}
