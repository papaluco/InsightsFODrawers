// Report health (brief "Report health", items 1, 4, 5): every saved report is compiled without being run, as a CyberSoft user and as a
// district user, and gets a status:
//   Healthy          compiles for everyone
//   Needs attention  compiles for CyberSoft but not for district users (it uses a column that is now Hidden or PII for some users)
//   Broken           doesn't compile at all (a blocked or missing table or column, a dropped column, invalid SQL)
// It also returns the dependency index (the tables and columns the report uses), which the impact check reads. Pure TypeScript.
// Production runs this on the server (SQL Server can describe a query's result without running it); the prototype runs it in the browser.

import type { Dictionary } from './dictionary';
import { compileSql } from './compiler';
import { defaultInputs, resolveParameters, type ParameterDef } from './parameters';
import type { DistrictCalendar } from './smartParameters';
import type { CompileResult, QueryContext } from './types';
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
  /** The dependency index; null when the report doesn't compile (the previous index is kept). */
  dependencies: { tables: string[]; columns: string[] } | null;
}

const DEFAULT_CALENDAR: DistrictCalendar = { regionId: 0, timeZone: 'America/Chicago', schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }] };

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
    return { id: input.id, status: 'Broken', issues: staffErrors.length ? [...new Set(staffErrors.map((d) => d.message))].slice(0, 3) : ['It no longer compiles.'], dependencies: null };
  }
  const district = compileFor(input, dict, { ...base, audience: 'district', piiViewer: false });
  const districtErrors = errorsOf(district);
  if (districtErrors.length > 0) {
    return { id: input.id, status: 'Needs attention', issues: [...new Set(districtErrors.map((d) => d.message))].slice(0, 3), dependencies: staff.dependencies };
  }
  return { id: input.id, status: 'Healthy', issues: [], dependencies: staff.dependencies };
}

export function assessAll(inputs: ValidationInput[], dict: Dictionary, calendars: DistrictCalendar[], now: Date): HealthResult[] {
  return inputs.map((i) => assessReport(i, dict, calendars, now));
}
