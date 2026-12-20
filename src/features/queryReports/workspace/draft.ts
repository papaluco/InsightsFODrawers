// The workspace's working copy of a report ("draft"), and how it becomes a query, a run and a saved report.
// Pure TypeScript. The component holds a Draft in state; compiling, parameter handling and the save payload live here.

import { compileSql } from '../engine/compiler';
import { findTable, type Dictionary } from '../engine/dictionary';
import {
  defaultInputs,
  detectSqlParameters,
  resolveParameters,
  type ParameterDef,
  type ParameterInput,
  type ResolvedParameters,
} from '../engine/parameters';
import type { DistrictCalendar } from '../engine/smartParameters';
import type { CompileResult, QueryContext } from '../engine/types';
import { compileVisual, visualToTsql, type VisualDefinition } from '../engine/visual';
import type { ReportMode, ReportModule, SaveReportInput, SavedReport } from '../service/reportsService';
import { emptyVisual, syncParameters } from './model';
import { ensureViews, viewsSnapshot, type ReportView } from './views';

export interface Draft {
  name: string;
  description: string;
  ownerUserId: number | null;
  module: ReportModule | null;
  mode: ReportMode;
  visual: VisualDefinition;
  sqlText: string;
  parameters: ParameterDef[];
  templateOrigin: SavedReport['templateOrigin'];
  /** Global users: the districts the query runs against (and a new report is saved for). */
  regionIds: number[];
  allDistricts: boolean;
  /** Table, Print and (in Insights) chart and pivot views. */
  views: ReportView[];
  defaultViewId: string;
}

export function newDraft(regionId: number): Draft {
  return {
    name: '', description: '', ownerUserId: null, module: null, mode: 'Visual', visual: emptyVisual(), sqlText: '',
    parameters: [], templateOrigin: null, regionIds: [regionId], allDistricts: false, views: ensureViews([]), defaultViewId: 'v1',
  };
}

export function draftFromReport(r: SavedReport, regionId: number): Draft {
  return {
    name: r.name,
    description: r.description ?? '',
    ownerUserId: r.ownerUserId,
    module: r.module,
    mode: r.mode,
    visual: r.visual ?? emptyVisual(),
    sqlText: r.sqlText ?? '',
    parameters: r.parameters ?? [],
    templateOrigin: r.templateOrigin,
    regionIds: r.regionIds.length ? r.regionIds : [regionId],
    allDistricts: r.scopeLevel === 'Global' && r.regionIds.length === 0,
    views: ensureViews(r.views),
    defaultViewId: r.defaultViewId || 'v1',
  };
}

/** What counts as a change for "Unsaved changes": everything that is saved with the report. */
export const snapshot = (d: Draft): string =>
  JSON.stringify([d.name, d.description, d.ownerUserId, d.module, d.mode, d.mode === 'Visual' ? d.visual : d.sqlText, d.parameters, viewsSnapshot(d.views), d.defaultViewId]);

/** Parameters a draft needs: those its filters use (Visual) or its @placeholders name (SQL). */
export function effectiveParameters(d: Draft): ParameterDef[] {
  return d.mode === 'SQL' ? detectSqlParameters(d.sqlText, d.parameters) : syncParameters(d.visual, d.parameters);
}

export const hasContent = (d: Draft): boolean => (d.mode === 'Visual' ? d.visual.fields.length > 0 : d.sqlText.trim().length > 0);

export interface Compiled extends CompileResult {
  fieldLabels: Record<string, string>;
}

/** The same compiler for both modes (brief: "every query passes the same rules check"). */
export function compileDraft(d: Draft, dict: Dictionary, ctx: QueryContext): Compiled {
  if (d.mode === 'SQL') return { ...compileSql(d.sqlText, dict, ctx), fieldLabels: {} };
  return compileVisual(d.visual, dict, ctx);
}

/** View SQL (read-only) and what the Visual | SQL toggle copies into the editor: T-SQL with @Parameters. */
export function generatedTsql(d: Draft, dict: Dictionary, ctx: QueryContext): { tsql: string | null; messages: string[] } {
  const types = Object.fromEntries(effectiveParameters(d).map((p) => [p.name, p.type]));
  const r = visualToTsql(d.visual, dict, ctx, { placeholders: true, parameterTypes: types });
  return { tsql: r.tsql, messages: r.diagnostics.filter((x) => x.severity === 'error').map((x) => x.message) };
}

export function resolveDraftParameters(d: Draft, inputs: Record<string, ParameterInput>, calendar: DistrictCalendar, now: Date): ResolvedParameters {
  return resolveParameters(effectiveParameters(d), inputs, calendar, now);
}

/** Inputs for the parameters a draft has: keep what the user set, add smart defaults for new ones, drop removed ones. */
export function reconcileInputs(defs: ParameterDef[], current: Record<string, ParameterInput>): Record<string, ParameterInput> {
  const defaults = defaultInputs(defs);
  return Object.fromEntries(defs.map((p) => [p.name, current[p.name] ?? defaults[p.name]]).filter(([, v]) => v !== undefined));
}

/** The Visual → SQL toggle: the same report, now an SQL report (one-way). */
export function toSqlMode(d: Draft, tsql: string): Draft {
  return { ...d, mode: 'SQL', sqlText: tsql, parameters: detectSqlParameters(tsql, d.parameters) };
}

/** Changing the module clears the configuration (after a warning). */
export function clearConfiguration(d: Draft, module: ReportModule): Draft {
  // The views point at the old columns, so they go with the configuration (except Table).
  return { ...d, module, visual: emptyVisual(), sqlText: '', parameters: [], views: ensureViews([]), defaultViewId: 'v1' };
}

export function savePayload(d: Draft, compiled: Pick<CompileResult, 'dependencies'>, existing: SavedReport | null): SaveReportInput {
  return {
    id: existing?.id ?? null,
    expectedVersion: existing?.version,
    name: d.name.trim(),
    description: d.description.trim() || null,
    ownerUserId: d.ownerUserId ?? undefined,
    module: d.module!,
    mode: d.mode,
    visual: d.mode === 'Visual' ? d.visual : null,
    sqlText: d.mode === 'SQL' ? d.sqlText : null,
    parameters: effectiveParameters(d),
    dependencies: compiled.dependencies,
    templateOrigin: d.templateOrigin,
    regionIds: d.regionIds,
    allDistricts: d.allDistricts,
    ...(existing?.scopeLevel === 'Template' ? { scopeLevel: 'Template' as const } : {}),
  };
}

/** Table friendly name for the status line and messages. */
export const tableLabel = (dict: Dictionary, key: string) => findTable(dict, key)?.friendlyName ?? key;
