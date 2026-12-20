// View Configuration (brief screen 9): the "plain-English summary of columns, filters and summary". Pure TypeScript.

import type { Dictionary } from '../engine/dictionary';
import { findTable } from '../engine/dictionary';
import type { ParameterDef } from '../engine/parameters';
import type { MeasureFn, VisualDefinition } from '../engine/visual';
import { allConditions, describeCondition, fieldLabel } from './model';

export interface ConfigurationSummary {
  /** "Reads from" (the table the report starts from), or null for SQL. */
  source: string | null;
  columns: string[];
  filters: string[];
  summary: string[];
  options: string[];
  sort: string[];
}

const MEASURE: Record<MeasureFn, string> = { COUNT: 'Count', COUNT_DISTINCT: 'Distinct count', SUM: 'Sum', AVG: 'Average', MIN: 'Lowest', MAX: 'Highest' };
const OP: Record<string, string> = { equals: 'is', notEquals: 'is not', greaterThan: 'is more than', greaterOrEqual: 'is at least', lessThan: 'is less than', lessOrEqual: 'is at most' };

export function describeConfiguration(def: VisualDefinition, dict: Dictionary, params: ParameterDef[]): ConfigurationSummary {
  const label = (id: string) => {
    const f = def.fields.find((x) => x.id === id);
    return f ? fieldLabel(dict, f) : id;
  };
  const table = findTable(dict, def.baseTable);
  const summary: string[] = [];
  if (def.summarize) {
    const s = def.summarize;
    for (const m of s.measures) summary.push(`${m.label || MEASURE[m.fn]}: ${MEASURE[m.fn].toLowerCase()} of ${m.field ? label(m.field) : 'all rows'}`);
    if (s.groupBy.length) summary.push(`Grouped by ${s.groupBy.map(label).join(', ')}`);
    for (const h of s.having) summary.push(`Only groups where ${s.measures.find((m) => m.id === h.measure)?.label ?? 'the measure'} ${OP[h.operator]} ${h.value}`);
  }
  const options: string[] = [];
  if (def.top) {
    const t = typeof def.top === 'number' ? { value: def.top, percent: false } : def.top;
    options.push(`Top ${t.value}${t.percent ? ' percent' : ''} rows`);
  }
  if (def.distinct) options.push('Distinct rows only');
  return {
    source: table?.friendlyName ?? def.baseTable,
    columns: def.fields.filter((f) => !f.hidden).map((f) => fieldLabel(dict, f)),
    filters: allConditions(def).map(({ cond }) => describeCondition(def, dict, cond, params)),
    summary,
    options,
    sort: (def.sort ?? []).map((s) => `${label(s.field)} ${s.dir === 'asc' ? 'ascending' : 'descending'}`),
  };
}
