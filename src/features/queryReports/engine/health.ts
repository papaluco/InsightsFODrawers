// Report health (brief "Report health", items 1, 4, 5): every saved report is compiled without being run, as a CyberSoft user and as a
// district user, and gets a status:
//   Healthy          compiles for everyone
//   Needs attention  compiles for CyberSoft but not for district users (it uses a column that is now Hidden or PII for some users)
//   Broken           doesn't compile at all (a blocked or missing table or column, a dropped column, invalid SQL)
// It also returns the dependency index (the tables and columns the report uses), which the impact check reads. Pure TypeScript.
// Production runs this on the server (SQL Server can describe a query's result without running it); the prototype runs it in the browser.

import { defaultFriendlyName, findColumn, findTable, type Dictionary } from './dictionary';
import { compileSql } from './compiler';
import { defaultInputs, resolveParameters, type ParameterDef } from './parameters';
import type { DistrictCalendar } from './smartParameters';
import type { CompileResult, Diagnostic, QueryContext } from './types';
import { compileVisual, type VisualDefinition } from './visual';

export type HealthStatus = 'Healthy' | 'Needs attention' | 'Broken';

/** What the validation reads of a saved report or template (qr_admin_reports_for_validation). */
export interface ValidationInput {
  id: string;
  name: string;
  mode: 'Visual' | 'SQL';
  scopeLevel: 'District' | 'Global' | 'Template';
  regionIds: number[];
  visual: VisualDefinition | null;
  sqlText: string | null;
  parameters: ParameterDef[];
}

export interface HealthResult {
  id: string;
  status: HealthStatus;
  issues: string[];
  /** The report uses PII columns. That is a tag, not a health problem (Prompt 6 item 51). */
  pii: boolean;
  /** The dependency index; null when the report doesn't compile (the previous index is kept). */
  dependencies: { tables: string[]; columns: string[] } | null;
}

const DEFAULT_CALENDAR: DistrictCalendar = { regionId: 0, timeZone: 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] };

/** "Description (DE_Vendor.Description)": the dictionary's friendly name, the raw name in brackets (Prompt 5 items 38 and 39). */
export function columnRef(dict: Dictionary, table: string, column: string): string {
  const col = findColumn(findTable(dict, table) ?? ({ columns: [] } as never), column);
  return `${col?.friendlyName ?? defaultFriendlyName(column)} (${table.replace(/^dbo\./, '')}.${column})`;
}

const list = (items: string[]) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

/**
 * One friendly wording for why a report is Broken or Needs attention, used by the validation and the seeded cases alike:
 * the column's friendly name with the raw name in brackets, what happened. (The admin screens add when it was found.)
 */
export function friendlyIssues(diagnostics: Diagnostic[], dict: Dictionary): string[] {
  const blocked: string[] = [], pii: string[] = [], hidden: string[] = [], gone: string[] = [], other: string[] = [];
  for (const d of diagnostics) {
    let table = d.table, column = d.column;
    const m = /Column (\w+) isn't in (\w+)/.exec(d.message);
    if (!column && m) { column = m[1]; table = m[2]; }
    if (!table || !column) { other.push(d.message); continue; }
    const t = findTable(dict, table);
    const col = t ? findColumn(t, column) : undefined;
    const ref = columnRef(dict, table, column);
    if (!col) gone.push(ref);
    else if (col.visibility === 'Blocked') blocked.push(ref);
    else if (col.visibility === 'PII') pii.push(ref);
    else if (col.visibility === 'Hidden') hidden.push(ref);
    else other.push(d.message);
  }
  const out: string[] = [];
  if (blocked.length) out.push(`${list([...new Set(blocked)])} ${blocked.length === 1 ? 'is' : 'are'} blocked in the Data Dictionary.`);
  if (gone.length) out.push(`${list([...new Set(gone)])} no longer ${gone.length === 1 ? 'exists' : 'exist'}.`);
  if (pii.length) out.push(`Uses PII columns: ${[...new Set(pii)].join(', ')}. District users without the PII viewer role can't use them.`);
  if (hidden.length) out.push(`${list([...new Set(hidden)])} ${hidden.length === 1 ? 'is' : 'are'} hidden from district users.`);
  return [...out, ...new Set(other)].slice(0, 4);
}

const errorsOf = (r: CompileResult) => r.diagnostics.filter((d) => d.severity === 'error' && d.code !== 'PARAMETER');

function compileFor(input: ValidationInput, dict: Dictionary, ctx: QueryContext): CompileResult {
  if (input.mode === 'SQL') return compileSql(input.sqlText ?? '', dict, ctx);
  if (!input.visual) return compileSql('', dict, ctx);
  return compileVisual(input.visual, dict, ctx);
}

export function assessReport(input: ValidationInput, dict: Dictionary, calendars: DistrictCalendar[], now: Date): HealthResult {
  const regionIds = input.regionIds.length ? input.regionIds : [101];
  const calendar = calendars.find((c) => c.regionId === regionIds[0]) ?? DEFAULT_CALENDAR;
  const resolved = resolveParameters(input.parameters, defaultInputs(input.parameters), calendar, now);
  const base = { now, regionIds, parameters: resolved.values };

  const staff = compileFor(input, dict, { ...base, audience: 'cybersoft', piiViewer: true });
  const staffErrors = errorsOf(staff);
  if (staffErrors.length > 0 || !staff.ok && !staff.diagnostics.every((d) => d.code === 'PARAMETER')) {
    return { id: input.id, status: 'Broken', issues: staffErrors.length ? friendlyIssues(staffErrors, dict) : ['It no longer compiles.'], pii: false, dependencies: null };
  }
  const district = compileFor(input, dict, { ...base, audience: 'district', piiViewer: false });
  // Using PII columns is normal: it is tagged, and only people with the PII viewer role get them. A Hidden column is different: district users lose it.
  const isPii = (d: Diagnostic) => !!d.table && !!d.column && findColumn(findTable(dict, d.table) ?? ({ columns: [] } as never), d.column)?.visibility === 'PII';
  const districtErrors = errorsOf(district);
  const otherErrors = districtErrors.filter((d) => !isPii(d));
  const pii = staff.containsPii || districtErrors.some(isPii);
  if (otherErrors.length > 0) return { id: input.id, status: 'Needs attention', issues: friendlyIssues(otherErrors, dict), pii, dependencies: staff.dependencies };
  return { id: input.id, status: 'Healthy', issues: [], pii, dependencies: staff.dependencies };
}

export function assessAll(inputs: ValidationInput[], dict: Dictionary, calendars: DistrictCalendar[], now: Date): HealthResult[] {
  return inputs.map((i) => assessReport(i, dict, calendars, now));
}
