// Workspace configuration model (brief screen 3): the pure operations behind the Visual-mode configurator. The UI calls these
// and renders the result; none of the rules live in components. Everything works on the saved Visual definition
// (engine/visual.ts VisualDefinition), so what the user builds is exactly what gets saved.

import { formatIsoDateUS } from '../engine/dateFormat';
import { sqlTypeOf } from '../engine/compiler';
import {
  columnDisplayName,
  effectiveVisibility,
  findColumn,
  findTable,
  type Dictionary,
  type DictColumn,
  type DictTable,
  type Meaning,
} from '../engine/dictionary';
import type { SqlType } from '../engine/functions';
import type { ParameterDef } from '../engine/parameters';
import {
  linkPath,
  type FilterOperator,
  type FilterValue,
  type VisualCondition,
  type VisualDefinition,
  type VisualField,
  type VisualFilterGroup,
} from '../engine/visual';

export const emptyFilters = (): VisualFilterGroup => ({ op: 'AND', conditions: [], groups: [] });

export function emptyVisual(): VisualDefinition {
  return { baseTable: '', fields: [], filters: emptyFilters(), summarize: null, sort: [], top: null, distinct: false };
}

/** The configuration is empty: nothing chosen yet (so the module can still change without a warning). */
export const isEmptyConfig = (def: VisualDefinition) => def.fields.length === 0 && !def.baseTable;

/** Module is locked once columns are chosen (brief: Header > Module). */
export const moduleLocked = (def: VisualDefinition) => def.fields.some((f) => !!f.source);

export function nextId(prefix: string, taken: string[]): string {
  let n = 1;
  while (taken.includes(`${prefix}${n}`)) n += 1;
  return `${prefix}${n}`;
}

// ---------------------------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------------------------
export const findFieldBySource = (def: VisualDefinition, tableKey: string, column: string, raw = false): VisualField | undefined =>
  def.fields.find(
    (f) => f.source && f.source.table.toLowerCase() === tableKey.toLowerCase() && f.source.column.toLowerCase() === column.toLowerCase() && !!f.source.raw === raw && !f.calc,
  );

/** A column is "checked" in the Data panel when a visible output column uses it. */
export const isColumnShown = (def: VisualDefinition, tableKey: string, column: string, raw = false): boolean => {
  const f = findFieldBySource(def, tableKey, column, raw);
  return !!f && !f.hidden;
};

export type ModelResult = { ok: true; def: VisualDefinition } | { ok: false; message: string };

/**
 * Where a field from `table` can come from, given the table the Data panel grouped it under (`root`): the first field
 * picks the base table; later ones must be reachable from it over Data Dictionary links (foreign keys and links added by
 * hand). If the new field's group is the one that reaches the existing ones, the base moves to it.
 */
export function chooseBase(def: VisualDefinition, dict: Dictionary, root: DictTable, table: DictTable): { ok: true; baseTable: string } | { ok: false; message: string } {
  if (!def.baseTable) return { ok: true, baseTable: root.key };
  const base = findTable(dict, def.baseTable);
  if (!base) return { ok: true, baseTable: root.key };
  if (linkPath(dict, base, table)) return { ok: true, baseTable: base.key };
  const used = [...new Set(def.fields.filter((f) => f.source).map((f) => f.source!.table))].map((k) => findTable(dict, k)).filter((t): t is DictTable => !!t);
  if (linkPath(dict, root, table) && used.every((t) => linkPath(dict, root, t))) return { ok: true, baseTable: root.key };
  return { ok: false, message: `${table.friendlyName} isn't linked to ${base.friendlyName} in the Data Dictionary, so they can't be in the same report.` };
}

/** Checks a Data panel field: adds it as a column (or shows it again if it was only used for a filter or sort). */
export function addSourceField(def: VisualDefinition, dict: Dictionary, root: DictTable, table: DictTable, column: DictColumn, raw = false): ModelResult {
  const existing = findFieldBySource(def, table.key, column.name, raw);
  if (existing) return { ok: true, def: { ...def, fields: def.fields.map((f) => (f.id === existing.id ? { ...f, hidden: false } : f)) } };
  const base = chooseBase(def, dict, root, table);
  if (!base.ok) return base;
  const field: VisualField = { id: nextId('f', def.fields.map((f) => f.id)), source: { table: table.key, column: column.name, ...(raw ? { raw: true } : {}) } };
  return { ok: true, def: { ...def, baseTable: base.baseTable, fields: [...def.fields, field] } };
}

/** What else uses a field, so removing a column doesn't break a filter, a sort or another column. */
export function fieldRefs(def: VisualDefinition, id: string) {
  const inGroup = (g: VisualFilterGroup): boolean => g.conditions.some((c) => c.field === id) || g.groups.some(inGroup);
  const calcRefs = (f: VisualField): string[] => {
    const c = f.calc;
    if (!c) return [];
    if (c.kind === 'dateDiff') return [c.start, c.end];
    if (c.kind === 'formula') return [...c.expression.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
    return 'field' in c ? [c.field] : [];
  };
  const label = (f: VisualField) => f.label ?? f.id;
  const self = def.fields.find((f) => f.id === id);
  return {
    filters: inGroup(def.filters),
    sort: (def.sort ?? []).some((s) => s.field === id),
    groupBy: !!def.summarize?.groupBy.includes(id),
    measure: !!def.summarize?.measures.some((m) => m.field === id),
    calc: def.fields.some((f) => f.id !== id && calcRefs(f).some((r) => r === id || (self && r.toLowerCase() === label(self).toLowerCase()))),
  };
}

/**
 * × on a column chip. A column something else depends on (a filter, a calculated column, a measure) stays as a hidden
 * field instead, so nothing breaks; its sort and grouping are dropped.
 */
export function removeField(def: VisualDefinition, id: string): VisualDefinition {
  const refs = fieldRefs(def, id);
  const sort = (def.sort ?? []).filter((s) => s.field !== id);
  const summarize = def.summarize ? { ...def.summarize, groupBy: def.summarize.groupBy.filter((g) => g !== id) } : def.summarize;
  const keep = refs.filters || refs.measure || refs.calc;
  const fields = keep ? def.fields.map((f) => (f.id === id ? { ...f, hidden: true } : f)) : def.fields.filter((f) => f.id !== id);
  const next: VisualDefinition = { ...def, fields, sort, summarize };
  return fields.length === 0 ? { ...next, baseTable: '' } : next;
}

/** Drag to reorder: moves `id` to the position of `beforeId` (or the end). */
export function moveField(def: VisualDefinition, id: string, beforeId: string | null): VisualDefinition {
  const moving = def.fields.find((f) => f.id === id);
  if (!moving || id === beforeId) return def;
  const rest = def.fields.filter((f) => f.id !== id);
  const at = beforeId ? rest.findIndex((f) => f.id === beforeId) : -1;
  rest.splice(at < 0 ? rest.length : at, 0, moving);
  return { ...def, fields: rest };
}

export function updateField(def: VisualDefinition, id: string, patch: Partial<VisualField>): VisualDefinition {
  return { ...def, fields: def.fields.map((f) => (f.id === id ? { ...f, ...patch } : f)) };
}

/** A calculated column built from a formula (screen 4: "+" in the Columns row). */
export function addFormulaField(def: VisualDefinition, label: string, expression: string): VisualDefinition {
  const id = nextId('f', def.fields.map((f) => f.id));
  return { ...def, fields: [...def.fields, { id, label, calc: { kind: 'formula', expression } }] };
}

// --- Sort (screen 4: Sort None / Ascending / Descending; the order across columns is the list order) -------------
export function setSort(def: VisualDefinition, id: string, dir: 'asc' | 'desc' | null): VisualDefinition {
  const rest = (def.sort ?? []).filter((s) => s.field !== id);
  const current = (def.sort ?? []).find((s) => s.field === id);
  if (!dir) return { ...def, sort: rest };
  // Keep the column's place in the sort order when only the direction changes.
  if (current) return { ...def, sort: (def.sort ?? []).map((s) => (s.field === id ? { ...s, dir } : s)) };
  return { ...def, sort: [...rest, { field: id, dir }] };
}

export function moveSort(def: VisualDefinition, id: string, delta: -1 | 1): VisualDefinition {
  const sort = [...(def.sort ?? [])];
  const i = sort.findIndex((s) => s.field === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= sort.length) return def;
  [sort[i], sort[j]] = [sort[j], sort[i]];
  return { ...def, sort };
}

// ---------------------------------------------------------------------------------------------
// Data types and operators (screen 5: "Operator filtered by data type with the existing business rule")
// ---------------------------------------------------------------------------------------------
export function fieldType(dict: Dictionary, f: VisualField): SqlType {
  if (f.transforms?.some((t) => ['trim', 'mapValues', 'dateFormat'].includes(t.kind))) return 'text';
  if (f.source) {
    const t = findTable(dict, f.source.table);
    const col = t && findColumn(t, f.source.column);
    if (!col) return 'unknown';
    return col.visibility === 'ResolveToName' && !f.source.raw ? 'text' : sqlTypeOf(col.type);
  }
  const c = f.calc;
  if (!c) return 'unknown';
  if (c.kind === 'datePart' && !['monthName', 'weekdayName'].includes(c.part)) return 'number';
  if (c.kind === 'dateDiff' || c.kind === 'round') return 'number';
  return 'text';
}

const TEXT_OPS: FilterOperator[] = ['equals', 'notEquals', 'contains', 'notContains', 'startsWith', 'endsWith', 'in', 'notIn', 'isBlank', 'isNotBlank'];
const NUMBER_OPS: FilterOperator[] = ['equals', 'notEquals', 'greaterThan', 'greaterOrEqual', 'lessThan', 'lessOrEqual', 'between', 'in', 'notIn', 'isBlank', 'isNotBlank'];
const DATE_OPS: FilterOperator[] = ['equals', 'greaterThan', 'greaterOrEqual', 'lessThan', 'lessOrEqual', 'between', 'isBlank', 'isNotBlank'];
const BOOL_OPS: FilterOperator[] = ['isTrue', 'isFalse', 'isBlank', 'isNotBlank'];

export function operatorsFor(type: SqlType): FilterOperator[] {
  switch (type) {
    case 'number': return NUMBER_OPS;
    case 'date': return DATE_OPS;
    case 'bool': return BOOL_OPS;
    default: return TEXT_OPS;
  }
}

export const OPERATOR_LABEL: Record<FilterOperator, string> = {
  equals: 'is', notEquals: 'is not', greaterThan: 'is greater than', greaterOrEqual: 'is at least', lessThan: 'is less than', lessOrEqual: 'is at most',
  between: 'is between', in: 'is one of', notIn: 'is not one of', contains: 'contains', notContains: 'does not contain', startsWith: 'starts with',
  endsWith: 'ends with', isBlank: 'is blank', isNotBlank: 'is not blank', isTrue: 'is yes', isFalse: 'is no',
};

export const operatorNeedsValue = (op: FilterOperator) => !['isBlank', 'isNotBlank', 'isTrue', 'isFalse'].includes(op);

// ---------------------------------------------------------------------------------------------
// Filters: a top-level group plus one level of sub-groups ("Match all or any; groups allowed")
// ---------------------------------------------------------------------------------------------
/** `group` is null for the top level, or the index of a sub-group. */
export interface ConditionRef {
  group: number | null;
  index: number;
}

const mapGroup = (def: VisualDefinition, group: number | null, fn: (g: VisualFilterGroup) => VisualFilterGroup): VisualDefinition =>
  group === null
    ? { ...def, filters: fn(def.filters) }
    : { ...def, filters: { ...def.filters, groups: def.filters.groups.map((g, i) => (i === group ? fn(g) : g)) } };

export const addCondition = (def: VisualDefinition, group: number | null, cond: VisualCondition) =>
  mapGroup(def, group, (g) => ({ ...g, conditions: [...g.conditions, cond] }));

export const updateCondition = (def: VisualDefinition, ref: ConditionRef, cond: VisualCondition) =>
  mapGroup(def, ref.group, (g) => ({ ...g, conditions: g.conditions.map((c, i) => (i === ref.index ? cond : c)) }));

export function removeCondition(def: VisualDefinition, ref: ConditionRef): VisualDefinition {
  const next = mapGroup(def, ref.group, (g) => ({ ...g, conditions: g.conditions.filter((_, i) => i !== ref.index) }));
  // An empty sub-group goes away.
  return { ...next, filters: { ...next.filters, groups: next.filters.groups.filter((g) => g.conditions.length > 0 || g.groups.length > 0) } };
}

export const addGroup = (def: VisualDefinition): VisualDefinition => ({
  ...def,
  filters: { ...def.filters, groups: [...def.filters.groups, { op: def.filters.op === 'AND' ? 'OR' : 'AND', conditions: [], groups: [] }] },
});

export const setGroupOp = (def: VisualDefinition, group: number | null, op: 'AND' | 'OR') => mapGroup(def, group, (g) => ({ ...g, op }));

export function allConditions(def: VisualDefinition): Array<{ ref: ConditionRef; cond: VisualCondition }> {
  const out: Array<{ ref: ConditionRef; cond: VisualCondition }> = [];
  def.filters.conditions.forEach((cond, index) => out.push({ ref: { group: null, index }, cond }));
  def.filters.groups.forEach((g, group) => g.conditions.forEach((cond, index) => out.push({ ref: { group, index }, cond })));
  return out;
}

export function fieldLabel(dict: Dictionary, f: VisualField): string {
  if (f.label) return f.label;
  if (f.source) {
    const t = findTable(dict, f.source.table);
    const col = t && findColumn(t, f.source.column);
    if (col) return columnDisplayName(col, f.source.raw);
  }
  return f.id;
}


const valueText = (v: FilterValue | undefined, params: ParameterDef[], paramDisplay?: (name: string) => string | undefined): string => {
  if (v === undefined) return '';
  if (typeof v === 'object' && !Array.isArray(v) && 'param' in v) {
    const p = params.find((x) => x.name === v.param);
    return paramDisplay?.(v.param) ?? `[${p?.label ?? v.param}]`;
  }
  if (typeof v === 'object' && !Array.isArray(v)) return `${v.from} and ${v.to}`;
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v);
};

/** The text of a filter chip: "Run started: Last week", "Site type is Elementary". */
export function describeCondition(def: VisualDefinition, dict: Dictionary, c: VisualCondition, params: ParameterDef[], paramDisplay?: (name: string) => string | undefined): string {
  const f = def.fields.find((x) => x.id === c.field);
  const label = f ? fieldLabel(dict, f) : c.field;
  const isParam = !!c.value && typeof c.value === 'object' && !Array.isArray(c.value) && 'param' in c.value;
  const pdef = isParam ? params.find((p) => p.name === (c.value as { param: string }).param) : undefined;
  if (isParam && pdef?.type === 'dateRange') return `${label}: ${valueText(c.value, params, paramDisplay)}`;
  const op = OPERATOR_LABEL[c.operator];
  return `${label} ${op}${operatorNeedsValue(c.operator) ? ` ${valueText(c.value, params, paramDisplay)}` : ''}`.trim();
}

export const formatShortDate = (iso: string) => formatIsoDateUS(iso);

// ---------------------------------------------------------------------------------------------
// Parameters ("Use parameter": label, smart default, required, depends on)
// ---------------------------------------------------------------------------------------------
/**
 * Prompt 4 item 31: a date-range parameter is labelled "Run dates" or the field's name, never a value such as "This week" or
 * "Last 30 days" (those are the parameter's default, not its name).
 */
const DATE_VALUE_LABEL = /^(today|yesterday|this\s+(week|month|school year)|last\s+(week|month|\d+\s+days|school year)|previous\s+\w+|year to date|custom( range)?)\b/i;
export function parameterLabel(label: string, fieldLabel: string | null, type: ParameterDef['type']): string {
  const text = label.trim();
  if (type !== 'dateRange' || !DATE_VALUE_LABEL.test(text)) return text;
  return fieldLabel && !DATE_VALUE_LABEL.test(fieldLabel) ? fieldLabel : 'Run dates';
}

export function newParameterFor(label: string, meaning: Meaning | null, taken: string[]): ParameterDef {
  const base = label.replace(/[^A-Za-z0-9]/g, '') || 'Param';
  let unique = base;
  for (let n = 2; taken.includes(unique); n += 1) unique = `${base}${n}`;
  if (meaning === 'Date') return { name: unique, label, type: 'dateRange', required: true, default: { smart: 'LastWeek' }, semantic: 'Date', dependsOn: [] };
  if (meaning === 'Site type') return { name: unique, label, type: 'siteType', required: false, default: { smart: 'AllSites' }, semantic: 'Site type', dependsOn: [] };
  if (meaning === 'Site') return { name: unique, label, type: 'site', required: false, default: null, semantic: 'Site', dependsOn: [] };
  return { name: unique, label, type: 'text', required: false, default: null, semantic: meaning, dependsOn: [] };
}

/** Parameters the filters refer to, in order; definitions of parameters no filter uses any more are dropped. */
export function syncParameters(def: VisualDefinition, existing: ParameterDef[]): ParameterDef[] {
  const used = new Set(allConditions(def).flatMap(({ cond }) => (cond.value && typeof cond.value === 'object' && !Array.isArray(cond.value) && 'param' in cond.value ? [cond.value.param] : [])));
  return existing.filter((p) => used.has(p.name));
}

/** Meaning of the column behind a field (Date, Site, Site type, District, Vendor), for smart parameter defaults. */
export function fieldMeaning(dict: Dictionary, f: VisualField): Meaning | null {
  if (!f.source) return null;
  const t = findTable(dict, f.source.table);
  const col = t && findColumn(t, f.source.column);
  return col?.meaning ?? null;
}

/** Visibility of a column for the Data panel and filters. */
export const columnVisibleTo = (dict: Dictionary, col: DictColumn, audience: 'district' | 'cybersoft', piiViewer: boolean): boolean => {
  const vis = effectiveVisibility(dict, col);
  if (vis === 'Blocked') return false;
  if (vis === 'PII') return piiViewer;
  if (vis === 'Hidden') return audience === 'cybersoft';
  return true;
};
