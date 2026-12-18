// The ONLY code in Query Reports that talks to Supabase (plan 2.3, feature-notes ground rules).
// Production swaps this file for the real API; the engine and UI don't change.
//
// The browser uses the anon key only. qr_demo is reachable only through public.qr_run_query (SELECT-only role);
// qr_app is reached through small RPCs.

import { supabase } from '../../../lib/supabase';
import { buildDictionary, seedFromDbPayload, type DbDictionaryPayload, type Dictionary } from '../engine/dictionary';
import { applyInactiveSmartParameters } from '../engine/parameters';
import type { DistrictCalendar } from '../engine/smartParameters';

/** Placeholder for "the system-defined row limit" (plan 3.2). */
export const ROW_LIMIT = 10_000;

export interface QueryRunResult {
  columns: Array<{ name: string; type: string }>;
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  truncated: boolean;
  rowLimit: number;
  durationMs: number;
}

export interface QueriositySettings {
  region_id: number;
  show_queriosity: boolean;
  chart_view: boolean;
  pivot_view: boolean;
  updated_by: number | null;
  updated_on: string | null;
}

export class QueryRunError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/** Runs engine-built Postgres through the SELECT-only query function. */
export async function runQuery(postgres: string, rowLimit = ROW_LIMIT, signal?: AbortSignal): Promise<QueryRunResult> {
  let call = supabase.rpc('qr_run_query', { p_sql: postgres, p_row_limit: rowLimit });
  if (signal) call = call.abortSignal(signal);
  const { data, error } = await call;
  if (error) {
    if (signal?.aborted) throw new QueryRunError('Cancelled', 'cancelled');
    const message = error.code === '57014' ? 'The query took too long and was stopped.' : error.message;
    throw new QueryRunError(message, error.code);
  }
  return data as QueryRunResult;
}

export interface LoadedDictionary {
  dictionary: Dictionary;
  calendars: DistrictCalendar[];
}

/** Data Dictionary (mirrored tables + overrides) and district calendars from qr_app. */
export async function loadDictionary(database = 'System'): Promise<LoadedDictionary> {
  const { data, error } = await supabase.rpc('qr_get_dictionary', { p_database: database });
  if (error) throw new QueryRunError(error.message, error.code);
  const payload = data as DbDictionaryPayload & {
    calendars: Array<{ region_id: number; time_zone: string; school_years: DistrictCalendar['schoolYears'] }>;
  };
  applyInactiveSmartParameters((payload as unknown as { inactive_smart?: string[] }).inactive_smart ?? []);
  const { seed, mirrored } = seedFromDbPayload(payload);
  return {
    dictionary: buildDictionary(seed, payload.overrides, mirrored),
    calendars: payload.calendars.map((c) => ({ regionId: c.region_id, timeZone: c.time_zone, schoolYears: c.school_years })),
  };
}

export async function getQueriositySettings(): Promise<QueriositySettings[]> {
  const { data, error } = await supabase.rpc('qr_get_queriosity_settings');
  if (error) throw new QueryRunError(error.message, error.code);
  return data as QueriositySettings[];
}

/** Who may change these (CyberSoft roles) is checked in access/access.ts before calling. */
export async function setQueriositySettings(
  regionId: number,
  values: Pick<QueriositySettings, 'show_queriosity' | 'chart_view' | 'pivot_view'>,
  userId: number,
): Promise<QueriositySettings> {
  const { data, error } = await supabase.rpc('qr_set_queriosity_settings', {
    p_region_id: regionId,
    p_show_queriosity: values.show_queriosity,
    p_chart_view: values.chart_view,
    p_pivot_view: values.pivot_view,
    p_user_id: userId,
  });
  if (error) throw new QueryRunError(error.message, error.code);
  return data as QueriositySettings;
}

/**
 * Reset demo data: regenerates the fake qr_demo data and the seeded settings (and saved content, once the 2a reset
 * migration is applied). PROTOTYPE ONLY: the function is granted to the anon key; production must never expose it.
 */
export async function resetDemo(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('qr_reset_demo');
  if (error) {
    const message = error.code === '57014' ? 'The reset took longer than the 3 s API limit and was rolled back. Nothing changed; try again.' : error.message;
    throw new QueryRunError(message, error.code);
  }
  return data as Record<string, number>;
}
