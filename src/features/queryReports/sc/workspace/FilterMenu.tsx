// Screen 5: Filter menu. Field (any visible field, including ones not shown as columns), Operator (by data type), Value
// (by type, with a list where the Data Dictionary knows one), and Use parameter (label, smart default, required, depends on).
// Opened from + Filter or a filter chip. Applies a condition to the configuration; the parent owns the configuration.

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { sqlTypeOf } from '../../engine/compiler';
import type { Dictionary } from '../../engine/dictionary';
import type { SqlType } from '../../engine/functions';
import { DATE_SMART_CHOICES, SITE_TYPE_CHOICES, type ParameterDef } from '../../engine/parameters';
import { linkPath, type FilterOperator, type FilterValue, type VisualCondition, type VisualDefinition } from '../../engine/visual';
import type { PanelField, PanelNode } from '../../workspace/dataPanel';
import { valueSource } from '../../workspace/hooks';
import {
  OPERATOR_LABEL,
  fieldLabel,
  fieldMeaning,
  fieldType,
  newParameterFor,
  operatorNeedsValue,
  operatorsFor,
  parameterLabel,
  type ConditionRef,
} from '../../workspace/model';
import { ScCheckbox, ScSelect, ScTextField, ScToggle } from '../ui/ScForm';
import { ScButton } from '../ui/ScUi';

export interface FilterApply {
  cond: VisualCondition;
  /** null when adding. */
  ref: ConditionRef | null;
  /** Where to add: null = top level, a group index, or 'new' for a new group. */
  group: number | 'new' | null;
  param: ParameterDef | null;
  /** A field that isn't a column yet; the parent adds it as a hidden field. */
  addField: { node: PanelNode; field: PanelField } | null;
  /** Existing field to filter on. */
  fieldId: string | null;
}

interface Candidate {
  key: string;
  label: string;
  group: string;
  type: SqlType;
  fieldId: string | null;
  panel: { node: PanelNode; field: PanelField } | null;
  meaning: ParameterDef['semantic'];
  options: { table: string; column: string } | null;
}

interface Props {
  def: VisualDefinition;
  dict: Dictionary;
  params: ParameterDef[];
  panel: PanelNode[];
  editing: { ref: ConditionRef; cond: VisualCondition } | null;
  readOnly: boolean;
  loadOptions: (source: { table: string; column: string }) => Promise<string[]>;
  onApply: (a: FilterApply) => string | null;
  onRemove?: () => void;
  onClose: () => void;
}

const flatten = (nodes: PanelNode[]): Array<{ node: PanelNode; field: PanelField }> =>
  nodes.flatMap((n) => [...n.fields.map((field) => ({ node: n, field })), ...flatten(n.linked)]);

export function FilterMenu({ def, dict, params, panel, editing, readOnly, loadOptions, onApply, onRemove, onClose }: Props) {
  const existingParam = editing && editing.cond.value && typeof editing.cond.value === 'object' && !Array.isArray(editing.cond.value) && 'param' in editing.cond.value
    ? params.find((p) => p.name === (editing.cond.value as { param: string }).param) ?? null
    : null;

  // --- Candidate fields -------------------------------------------------------------------------
  const candidates = useMemo<Candidate[]>(() => {
    const out: Candidate[] = [];
    const seen = new Set<string>();
    const base = def.baseTable ? dict.tables.get(def.baseTable.replace(/^dbo\./i, '').toLowerCase()) : undefined;
    for (const f of def.fields) {
      const src = f.source ? dict.tables.get(f.source.table.replace(/^dbo\./i, '').toLowerCase()) : undefined;
      const col = src?.columns.find((c) => c.name.toLowerCase() === f.source!.column.toLowerCase());
      if (f.source) seen.add(`${f.source.table}.${f.source.column}${f.source.raw ? '#id' : ''}`.toLowerCase());
      out.push({
        key: `f:${f.id}`, label: fieldLabel(dict, f), group: f.hidden ? 'Not shown as a column' : 'Columns', type: fieldType(dict, f), fieldId: f.id, panel: null,
        meaning: fieldMeaning(dict, f), options: src && col ? valueSource(dict, src, col) : null,
      });
    }
    for (const { node, field } of flatten(panel)) {
      const k = `${field.table.key}.${field.column.name}${field.raw ? '#id' : ''}`.toLowerCase();
      if (seen.has(k)) continue;
      // Only fields the report can reach from its base table over Data Dictionary links (a filter never changes the base).
      if (!base || !linkPath(dict, base, field.table)) continue;
      seen.add(k);
      out.push({
        key: `p:${node.root.key}>${field.key}`, label: field.label, group: field.table.friendlyName, type: field.column.visibility === 'ResolveToName' && !field.raw ? 'text' : sqlTypeOf(field.column.type),
        fieldId: null, panel: { node, field }, meaning: field.column.meaning, options: valueSource(dict, field.table, field.column),
      });
    }
    return out;
  }, [def.fields, dict, panel]);

  const initialKey = useMemo(() => (editing ? `f:${editing.cond.field}` : ''), [editing]);
  const [key, setKey] = useState(initialKey);
  const [search, setSearch] = useState('');
  const selected = candidates.find((c) => c.key === key) ?? null;
  const type: SqlType = selected?.type ?? 'text';

  // --- Operator and value ----------------------------------------------------------------------
  const operators = operatorsFor(type);
  const [operator, setOperator] = useState<FilterOperator>(editing?.cond.operator ?? 'equals');
  useEffect(() => {
    if (selected && !operators.includes(operator)) setOperator(operators[0]);
  }, [selected, operators, operator]);

  const v = editing?.cond.value;
  const plain = v && typeof v === 'object' && !Array.isArray(v) && 'param' in v ? undefined : v;
  const [text, setText] = useState(() => (plain === undefined ? '' : Array.isArray(plain) ? plain.join(', ') : typeof plain === 'object' ? String(plain.from) : String(plain)));
  const [text2, setText2] = useState(() => (plain && typeof plain === 'object' && !Array.isArray(plain) ? String(plain.to) : ''));

  const [choices, setChoices] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    setChoices([]);
    if (selected?.options) void loadOptions(selected.options).then((r) => alive && setChoices(r)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [selected?.options?.table, selected?.options?.column]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Parameter -----------------------------------------------------------------------------------
  const [useParam, setUseParam] = useState(!!existingParam);
  const [pLabel, setPLabel] = useState(existingParam?.label ?? '');
  const [pRequired, setPRequired] = useState(existingParam?.required ?? false);
  const [pSmart, setPSmart] = useState(existingParam?.default && 'smart' in existingParam.default ? existingParam.default.smart : '');
  const [pFixed, setPFixed] = useState(existingParam?.default && 'value' in existingParam.default ? String(existingParam.default.value) : '');
  const [pDepends, setPDepends] = useState(existingParam?.dependsOn?.[0] ?? '');
  const [group, setGroup] = useState<'top' | 'new' | number>('top');
  const [error, setError] = useState<string | null>(null);

  const paramKind: ParameterDef['type'] = type === 'date' || selected?.meaning === 'Date' ? 'dateRange' : selected?.meaning === 'Site type' ? 'siteType' : selected?.meaning === 'Site' ? 'site' : type === 'number' ? 'number' : 'text';
  useEffect(() => {
    // Picking a field for a new parameter proposes its label and the smart default for its meaning.
    if (!existingParam && selected && useParam) {
      const draft = newParameterFor(selected.label, selected.meaning ?? null, []);
      if (!pLabel) setPLabel(selected.label);
      setPSmart(draft.default && 'smart' in draft.default ? draft.default.smart : '');
      setPRequired(draft.required);
    }
  }, [selected?.key, useParam]); // eslint-disable-line react-hooks/exhaustive-deps

  const effectiveOperator: FilterOperator = useParam ? (paramKind === 'dateRange' ? 'between' : paramKind === 'siteType' || paramKind === 'site' ? 'equals' : operator) : operator;
  const dateInput = type === 'date';

  const apply = () => {
    setError(null);
    if (!selected) return setError('Pick a field.');
    let value: FilterValue | undefined;
    let param: ParameterDef | null = null;
    if (useParam) {
      if (!pLabel.trim()) return setError('Give the parameter a label.');
      const taken = params.filter((p) => p.name !== existingParam?.name).map((p) => p.name);
      const base = existingParam ?? newParameterFor(pLabel.trim(), selected.meaning ?? null, taken);
      param = {
        ...base,
        label: parameterLabel(pLabel, selected.label, existingParam?.type ?? (paramKind === 'text' || paramKind === 'number' ? paramKind : base.type)),
        type: existingParam?.type ?? (paramKind === 'text' || paramKind === 'number' ? paramKind : base.type),
        required: pRequired,
        default: pSmart ? { smart: pSmart } : pFixed.trim() ? { value: paramKind === 'number' ? Number(pFixed) : pFixed.trim() } : null,
        dependsOn: pDepends ? [pDepends] : [],
        semantic: selected.meaning ?? base.semantic ?? null,
      };
      value = { param: param.name };
    } else if (operatorNeedsValue(operator)) {
      const num = (s: string) => (type === 'number' ? Number(s) : s);
      if (operator === 'between') {
        if (!text.trim() || !text2.trim()) return setError('Enter both ends of the range.');
        value = { from: num(text.trim()), to: num(text2.trim()) };
      } else if (operator === 'in' || operator === 'notIn') {
        const list = text.split(',').map((s) => s.trim()).filter(Boolean);
        if (list.length === 0) return setError('Enter at least one value, separated by commas.');
        value = list.map((s) => (type === 'number' ? Number(s) : s));
      } else {
        if (!text.trim()) return setError('Enter a value.');
        if (type === 'number' && Number.isNaN(Number(text))) return setError('Enter a number.');
        value = num(text.trim()) as FilterValue;
      }
    }
    const message = onApply({
      cond: { field: selected.fieldId ?? '', operator: effectiveOperator, ...(value !== undefined ? { value } : {}) },
      ref: editing?.ref ?? null,
      group: editing ? editing.ref.group : group === 'top' ? null : group,
      param,
      addField: selected.panel,
      fieldId: selected.fieldId,
    });
    if (message) setError(message);
  };

  const shown = candidates.filter((c) => c.label.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = [...new Set(shown.map((c) => c.group))];
  const otherParams = params.filter((p) => p.name !== existingParam?.name);

  const valueInput = () => {
    if (!operatorNeedsValue(operator)) return null;
    const inputType = dateInput ? 'date' : type === 'number' ? 'number' : 'text';
    const listId = choices.length ? 'filter-choices' : undefined;
    if (operator === 'between') {
      return (
        <div className="grid grid-cols-2 gap-3">
          <ScTextField label="From" type={inputType} value={text} onChange={(e) => setText(e.target.value)} />
          <ScTextField label="To" type={inputType} value={text2} onChange={(e) => setText2(e.target.value)} />
        </div>
      );
    }
    if ((operator === 'equals' || operator === 'notEquals') && choices.length > 0 && type === 'text') {
      return (
        <ScSelect label="Value" required value={text} onChange={(e) => setText(e.target.value)}>
          <option value="">Choose…</option>
          {choices.map((c) => <option key={c}>{c}</option>)}
        </ScSelect>
      );
    }
    return (
      <>
        <ScTextField label={operator === 'in' || operator === 'notIn' ? 'Values (separated by commas)' : 'Value'} required type={inputType} list={listId} value={text} onChange={(e) => setText(e.target.value)} />
        {choices.length > 0 && <datalist id="filter-choices">{choices.map((c) => <option key={c} value={c} />)}</datalist>}
      </>
    );
  };

  return (
    <div role="group" aria-label={editing ? 'Edit filter' : 'Add filter'} className="absolute left-0 top-full z-30 mt-2 w-[460px] max-w-[calc(100vw-48px)] rounded border border-gray-200 bg-white p-5 shadow-2xl">
      <h3 className="mb-4 text-[16px] font-semibold text-gray-900">{editing ? 'Edit filter' : 'Add filter'}</h3>
      <fieldset disabled={readOnly} className="space-y-5">
        {/* Field: search list */}
        <div>
          <label htmlFor="flt-search" className="mb-1 block text-[12px] text-gray-600">
            Field <span className="text-red-600">*</span>
          </label>
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden />
            <input id="flt-search" value={selected && !search ? selected.label : search} onFocus={() => setSearch('')} onChange={(e) => setSearch(e.target.value)} placeholder="Search fields" className="h-9 w-full rounded border border-gray-300 pl-8 pr-2 text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary" />
          </div>
          <ul role="listbox" aria-label="Fields" className="mt-1 max-h-52 overflow-y-auto rounded border border-gray-200">
            {groups.length === 0 && <li className="px-3 py-2 text-[13px] text-gray-600">{candidates.length === 0 ? 'Choose a column first.' : 'No fields match.'}</li>}
            {groups.map((g) => (
              <li key={g} role="presentation">
                <div className="bg-gray-50 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-gray-600">{g}</div>
                <ul role="presentation">
                  {shown.filter((c) => c.group === g).map((c) => (
                    <li key={c.key} role="option" aria-selected={c.key === key}>
                      <button type="button" onClick={() => { setKey(c.key); setSearch(''); setText(''); setText2(''); }} className={`w-full px-3 py-1.5 text-left text-[14px] ${c.key === key ? 'bg-primary text-white' : 'hover:bg-gray-100'}`}>
                        {c.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>

        {!useParam && (
          <ScSelect label="Operator" required value={operator} onChange={(e) => setOperator(e.target.value as FilterOperator)}>
            {operators.map((o) => <option key={o} value={o}>{OPERATOR_LABEL[o]}</option>)}
          </ScSelect>
        )}
        {!useParam && valueInput()}

        <ScToggle label="Use parameter" checked={useParam} onChange={setUseParam} info="Turns the value into a parameter people set when they run the report." disabled={!selected} />
        {useParam && selected && (
          <div className="space-y-4 rounded border border-gray-200 bg-gray-50/60 p-3">
            <ScTextField label="Label" required value={pLabel} onChange={(e) => setPLabel(e.target.value)} />
            {paramKind === 'dateRange' && (
              <ScSelect label="Smart default" value={pSmart} onChange={(e) => setPSmart(e.target.value)}>
                <option value="">None</option>
                {DATE_SMART_CHOICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </ScSelect>
            )}
            {paramKind === 'siteType' && (
              <ScSelect label="Smart default" value={pSmart} onChange={(e) => setPSmart(e.target.value)}>
                <option value="">None</option>
                {SITE_TYPE_CHOICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </ScSelect>
            )}
            {(paramKind === 'text' || paramKind === 'number') && (
              <ScTextField label="Default value" type={paramKind === 'number' ? 'number' : 'text'} value={pFixed} onChange={(e) => { setPFixed(e.target.value); setPSmart(''); }} />
            )}
            {paramKind === 'site' && <p className="text-[12px] text-gray-600">People pick one or more Sites when they run the report.</p>}
            <ScCheckbox label="Required (must be filled before Run)" checked={pRequired} onChange={setPRequired} />
            {otherParams.length > 0 && (
              <ScSelect label="Depends on" value={pDepends} onChange={(e) => setPDepends(e.target.value)} hint="Narrows this parameter's choices by the other one, like Site by Site type.">
                <option value="">Nothing</option>
                {otherParams.map((p) => <option key={p.name} value={p.name}>{p.label}</option>)}
              </ScSelect>
            )}
            {paramKind === 'dateRange' && <p className="text-[12px] text-gray-600">A date parameter filters to a date range (between).</p>}
          </div>
        )}

        {!editing && (def.filters.groups.length > 0 || def.filters.conditions.length > 0) && (
          <ScSelect label="Add to" value={String(group)} onChange={(e) => setGroup(e.target.value === 'top' ? 'top' : e.target.value === 'new' ? 'new' : Number(e.target.value))}>
            <option value="top">Top level</option>
            {def.filters.groups.map((_, i) => <option key={i} value={i}>Group {i + 1}</option>)}
            <option value="new">A new group</option>
          </ScSelect>
        )}
      </fieldset>
      {error && <p role="alert" className="mt-3 text-[13px] text-red-700">{error}</p>}
      <div className="mt-5 flex items-center justify-end gap-3">
        {editing && onRemove && !readOnly && <button type="button" onClick={onRemove} className="mr-auto text-[13px] font-semibold text-red-700 hover:underline">Remove filter</button>}
        <ScButton variant="text" onClick={onClose}>Cancel</ScButton>
        {!readOnly && <ScButton onClick={apply}>{editing ? 'Update' : 'Add'}</ScButton>}
      </div>
    </div>
  );
}

