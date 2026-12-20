// Report parameters (brief: "Parameters"; Smart parameters and cascading filters; Filter menu "Use parameter").
// A parameter is defined on the report (label, smart default, required, depends on) and given a value when the
// report runs. Date parameters resolve in the district's time zone and school-year calendar (engine/smartParameters).
// Pure TypeScript; the Parameters bar (UI) renders what this module describes.

import { stripForScan } from './compiler';
import { addDays, startOfLocalDay, toCalendarDate } from './demoClock';
import type { Meaning } from './dictionary';
import { isDateSmartId, resolveDateParameter, SMART_PARAMETERS, siteTypeCategoryFor, type DistrictCalendar } from './smartParameters';
import type { ParameterValue } from './types';

export type ParameterType = 'dateRange' | 'text' | 'number' | 'siteType' | 'site' | 'select';

/** Default of a parameter: a smart value (resolved at run time) or a fixed value. */
export type ParameterDefault = { smart: string } | { value: string | number | string[] };

/** Saved with the report (qr_app.query_report.parameters). Matches the brief's "parameters" array. */
export interface ParameterDef {
  name: string;
  label: string;
  type: ParameterType;
  required: boolean;
  default?: ParameterDefault | null;
  /** Data Dictionary meaning the parameter applies to (drives smart options and cascading). */
  semantic?: Meaning | null;
  /** Cascading: this parameter's options narrow by the listed parameters (Site depends on Site type). */
  dependsOn?: string[];
  /** For type 'select': the choices. */
  options?: string[];
}

/** What the user picked in the Parameters bar. */
export type ParameterInput =
  | { smart: string }
  | { range: { from: string; to: string } } // local dates, inclusive
  | { value: string | number | string[] };

export const DATE_SMART_CHOICES = SMART_PARAMETERS.filter((p) => p.meaning === 'Date').map((p) => ({ id: p.id, name: p.name }));
export const SITE_TYPE_CHOICES = SMART_PARAMETERS.filter((p) => siteTypeCategoryFor(p.id) || p.id === 'AllSites').map((p) => ({ id: p.id, name: p.name }));

/**
 * Smart parameters switched off in SC Admin (A6 "Active: hidden from users when off") leave the choice lists. The lists are updated in
 * place so every component that imported them sees the change on its next render. Saved reports that already use one keep working.
 */
export function applyInactiveSmartParameters(inactiveIds: string[]): void {
  const off = new Set(inactiveIds);
  DATE_SMART_CHOICES.length = 0;
  DATE_SMART_CHOICES.push(...SMART_PARAMETERS.filter((p) => p.meaning === 'Date' && !off.has(p.id)).map((p) => ({ id: p.id, name: p.name })));
  SITE_TYPE_CHOICES.length = 0;
  SITE_TYPE_CHOICES.push(...SMART_PARAMETERS.filter((p) => (siteTypeCategoryFor(p.id) || p.id === 'AllSites') && !off.has(p.id)).map((p) => ({ id: p.id, name: p.name })));
}

export function defaultInput(def: ParameterDef): ParameterInput | undefined {
  if (!def.default) return undefined;
  if ('smart' in def.default) return { smart: def.default.smart };
  return { value: def.default.value };
}

export function defaultInputs(defs: ParameterDef[]): Record<string, ParameterInput> {
  const out: Record<string, ParameterInput> = {};
  for (const d of defs) {
    const v = defaultInput(d);
    if (v) out[d.name] = v;
  }
  return out;
}

export interface ResolvedParameters {
  values: Record<string, ParameterValue>;
  /** Required parameters with no value (the Run button is blocked until they are filled). */
  missing: ParameterDef[];
  /** A readable value for each parameter (the "Parameters used" line of exports and the Parameters bar hint). */
  labels: Record<string, string>;
}

const hasValue = (i: ParameterInput | undefined): boolean => {
  if (!i) return false;
  if ('smart' in i) return i.smart !== '';
  if ('range' in i) return !!i.range.from && !!i.range.to;
  if (Array.isArray(i.value)) return i.value.length > 0;
  return i.value !== '' && i.value !== undefined;
};

export function resolveParameters(
  defs: ParameterDef[],
  inputs: Record<string, ParameterInput>,
  calendar: DistrictCalendar,
  now: Date,
): ResolvedParameters {
  const values: Record<string, ParameterValue> = {};
  const labels: Record<string, string> = {};
  const missing: ParameterDef[] = [];

  for (const def of defs) {
    const input = inputs[def.name];
    if (!hasValue(input)) {
      if (def.required) missing.push(def);
      continue;
    }
    if (def.type === 'dateRange') {
      if ('smart' in input! && isDateSmartId(input.smart)) {
        const r = resolveDateParameter(input.smart, now, calendar);
        if (!r) {
          if (def.required) missing.push(def);
          continue;
        }
        values[def.name] = { start: r.start, end: r.end };
        labels[def.name] = r.label;
      } else if ('range' in input!) {
        const from = toCalendarDate(input.range.from);
        const to = toCalendarDate(input.range.to);
        values[def.name] = {
          start: startOfLocalDay(from, calendar.timeZone).toISOString(),
          end: startOfLocalDay(addDays(to, 1), calendar.timeZone).toISOString(),
        };
        labels[def.name] = `${input.range.from} – ${input.range.to}`;
      }
    } else if ('smart' in input!) {
      // Site type smart values ("All elementary Sites") travel as their id; the engine turns them into a filter.
      values[def.name] = input.smart;
      labels[def.name] = SMART_PARAMETERS.find((p) => p.id === input.smart)?.name ?? input.smart;
    } else if ('value' in input!) {
      values[def.name] = input.value as ParameterValue;
      labels[def.name] = Array.isArray(input.value) ? input.value.join(', ') : String(input.value);
    }
  }
  return { values, missing, labels };
}

// ---------------------------------------------------------------------------------------------
// SQL mode: @ParamName placeholders (plan 9.2 default)
// ---------------------------------------------------------------------------------------------

/**
 * Placeholders found in SQL text become parameters. `@RunDates_start` and `@RunDates_end` together are one date
 * range parameter `RunDates`. Existing definitions (labels, defaults the user set) are kept by name.
 */
export function detectSqlParameters(sql: string, existing: ParameterDef[] = []): ParameterDef[] {
  const text = stripForScan(sql);
  const names = new Set<string>();
  for (const m of text.matchAll(/(?<![@\w])@([A-Za-z_]\w*)/g)) names.add(m[1]);

  const bases = new Map<string, { start: boolean; end: boolean; plain: boolean }>();
  for (const n of names) {
    const m = /^(.*)_(start|end)$/i.exec(n);
    const base = m ? m[1] : n;
    const entry = bases.get(base) ?? { start: false, end: false, plain: false };
    if (m) entry[m[2].toLowerCase() as 'start' | 'end'] = true;
    else entry.plain = true;
    bases.set(base, entry);
  }

  const byName = new Map(existing.map((d) => [d.name.toLowerCase(), d]));
  const out: ParameterDef[] = [];
  for (const [base, e] of bases) {
    const kept = byName.get(base.toLowerCase());
    if (kept) {
      out.push(kept);
      continue;
    }
    const looksLikeDates = (e.start && e.end) || /(dates?|range|period)$/i.test(base);
    out.push({
      name: base,
      label: base.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' '),
      type: looksLikeDates ? 'dateRange' : 'text',
      required: true,
      default: looksLikeDates ? { smart: 'LastWeek' } : null,
      semantic: looksLikeDates ? 'Date' : null,
      dependsOn: [],
    });
  }
  return out;
}

/** Parameter value as the engine wants it for a SQL placeholder (date ranges are looked up by name_start/name_end). */
export function engineParameters(resolved: ResolvedParameters): Record<string, ParameterValue> {
  return resolved.values;
}
