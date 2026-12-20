// React hooks for the workspace: the Data Dictionary (loaded once), district names (Global users), and the query runner
// (debounced preview of the first 100 rows, full Run, Cancel).

import { useCallback, useEffect, useRef, useState } from 'react';
import { compileSql } from '../engine/compiler';
import type { Dictionary, DictColumn, DictTable } from '../engine/dictionary';
import { findTable } from '../engine/dictionary';
import type { DistrictCalendar } from '../engine/smartParameters';
import { demoNow } from '../engine/demoClock';
import type { Diagnostic, QueryContext } from '../engine/types';
import { loadDictionary, QueryRunError, runQuery, ROW_LIMIT, type QueryRunResult } from '../service/queryReportsService';
import { logRun } from '../service/reportsService';
import type { Viewer } from '../access/access';
import type { Compiled } from './draft';

// --- Data Dictionary --------------------------------------------------------------------------
let dictionaryPromise: ReturnType<typeof loadDictionary> | null = null;

/** The Data Dictionary for code outside React (the "Run due schedules now" job). */
export function loadDictionaryOnce(): ReturnType<typeof loadDictionary> {
  dictionaryPromise ??= loadDictionary();
  return dictionaryPromise;
}

/**
 * A rule saved in SC Admin takes effect on the next run, without a redeploy (brief: Data Dictionary): the cached dictionary is dropped,
 * and every open workspace reloads it.
 */
export function invalidateDictionary(): void {
  dictionaryPromise = null;
  window.dispatchEvent(new Event('qr-dictionary-changed'));
}

export function useDictionary(): { dict: Dictionary | null; calendars: DistrictCalendar[]; error: string | null } {
  const [state, setState] = useState<{ dict: Dictionary | null; calendars: DistrictCalendar[]; error: string | null }>({ dict: null, calendars: [], error: null });
  useEffect(() => {
    let alive = true;
    const load = () => {
      dictionaryPromise ??= loadDictionary();
      dictionaryPromise.then(
        (d) => alive && setState({ dict: d.dictionary, calendars: d.calendars, error: null }),
        (e) => {
          dictionaryPromise = null;
          if (alive) setState({ dict: null, calendars: [], error: (e as Error).message });
        },
      );
    };
    load();
    window.addEventListener('qr-dictionary-changed', load);
    return () => {
      alive = false;
      window.removeEventListener('qr-dictionary-changed', load);
    };
  }, []);
  return state;
}

// --- Query runner -----------------------------------------------------------------------------
export const PREVIEW_ROWS = 100;
const PREVIEW_DEBOUNCE_MS = 700;

export interface RunState {
  status: 'idle' | 'running' | 'done' | 'error';
  kind: 'preview' | 'run';
  result: QueryRunResult | null;
  compiled: Compiled | null;
  /** Wall-clock of the browser round trip, for "0.8 s". */
  elapsedMs: number;
  /** Demo-clock time the data was read ("data as of"). */
  asOf: Date | null;
  /** Blocked by Query safety or failed in the database. */
  errors: Diagnostic[];
  cancelled: boolean;
  /** After a failed run: the last good result, shown dimmed under the error (Prompt 3b item 6). */
  previous: QueryRunResult | null;
}

const IDLE: RunState = { status: 'idle', kind: 'run', result: null, compiled: null, elapsedMs: 0, asOf: null, errors: [], cancelled: false, previous: null };

export function useRunner(viewer: Viewer, reportId: string | null) {
  const [state, setState] = useState<RunState>(IDLE);
  const seq = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const lastGood = useRef<QueryRunResult | null>(null);

  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    controller.current?.abort();
    seq.current += 1;
    setState((s) => (s.status === 'running' ? { ...s, status: 'idle', cancelled: true } : s));
  }, []);

  const execute = useCallback(
    async (kind: 'preview' | 'run', compile: () => { compiled: Compiled; ctx: QueryContext }, trigger: 'Manual' = 'Manual') => {
      clearTimeout(timer.current);
      controller.current?.abort();
      const mine = ++seq.current;
      const { compiled, ctx } = compile();
      if (!compiled.ok || !compiled.postgres) {
        // Blocked by Query safety: say so, and log real attempts (layer 5).
        const errors = compiled.diagnostics.filter((d) => d.severity === 'error');
        setState({ ...IDLE, status: 'error', kind, compiled, errors, previous: lastGood.current });
        if (kind === 'run') {
          void logRun(viewer, { reportId, regionIds: ctx.regionIds, trigger, status: 'Blocked', sqlDisplay: compiled.tsql, error: errors.map((e) => e.message).join(' | ').slice(0, 1000) }).catch(() => undefined);
        }
        return;
      }
      const ac = new AbortController();
      controller.current = ac;
      setState({ ...IDLE, status: 'running', kind, compiled });
      const started = performance.now();
      try {
        const result = await runQuery(compiled.postgres, kind === 'preview' ? PREVIEW_ROWS : ROW_LIMIT, ac.signal);
        if (mine !== seq.current) return;
        const elapsedMs = Math.round(performance.now() - started);
        lastGood.current = result;
        setState({ status: 'done', kind, result, compiled, elapsedMs, asOf: demoNow(), errors: [], cancelled: false, previous: null });
        if (kind === 'run') {
          void logRun(viewer, {
            reportId, regionIds: ctx.regionIds, trigger, status: 'Success', durationMs: elapsedMs, rowCount: result.rowCount,
            truncated: result.truncated, sqlDisplay: compiled.tsql, sqlExecuted: compiled.postgres, containsPii: compiled.containsPii,
          }).catch(() => undefined);
        }
      } catch (err) {
        if (mine !== seq.current || (err instanceof QueryRunError && err.code === 'cancelled')) return;
        const message = (err as Error).message;
        setState({ ...IDLE, status: 'error', kind, compiled, errors: [{ severity: 'error', code: 'BLOCKED', message }], previous: lastGood.current });
        if (kind === 'run') {
          void logRun(viewer, { reportId, regionIds: ctx.regionIds, trigger, status: 'Failed', sqlDisplay: compiled.tsql, sqlExecuted: compiled.postgres, error: message.slice(0, 1000) }).catch(() => undefined);
        }
      }
    },
    [viewer, reportId],
  );

  /** Debounced preview: restarts the timer on every change. */
  const schedulePreview = useCallback(
    (compile: () => { compiled: Compiled; ctx: QueryContext } | null) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const c = compile();
        if (c) void execute('preview', () => c);
      }, PREVIEW_DEBOUNCE_MS);
    },
    [execute],
  );

  const clear = useCallback(() => {
    clearTimeout(timer.current);
    controller.current?.abort();
    seq.current += 1;
    lastGood.current = null;
    setState(IDLE);
  }, []);

  // Only the pending preview is dropped on unmount. An in-flight request is left to finish (its result lands on an
  // unmounted component and is ignored): aborting here would also abort a Run started by an effect that React StrictMode
  // runs, unmounts and runs again in development.
  useEffect(
    () => () => {
      clearTimeout(timer.current);
    },
    [],
  );

  return { state, execute, schedulePreview, cancel, clear };
}

// --- Value lists for the filter menu ("Value: Input by type: text, number, date, list, …") ----------------------
/** Where the choices for a column come from: the lookup an ID shows as, Site names, Site types, vendors. */
export function valueSource(dict: Dictionary, table: DictTable, col: DictColumn): { table: string; column: string } | null {
  if (col.visibility === 'ResolveToName' && col.resolveTo) {
    const t = findTable(dict, col.resolveTo.table);
    return t?.mirrored ? { table: t.name, column: col.resolveTo.column } : null;
  }
  if (col.meaning === 'Site' && table.name === 'PR_Site') return { table: 'PR_Site', column: 'SiteName' };
  if (col.meaning === 'Site type' || col.meaning === 'Vendor') return { table: table.name, column: col.name };
  return null;
}

const optionCache = new Map<string, Promise<string[]>>();

/** Distinct values (up to 200), read through the same compiler and scoping as a report, so users only see their own. */
export function loadValueOptions(dict: Dictionary, ctx: QueryContext, source: { table: string; column: string }): Promise<string[]> {
  const key = `${ctx.audience}|${ctx.regionIds.join(',')}|${source.table}.${source.column}`;
  let p = optionCache.get(key);
  if (!p) {
    const compiled = compileSql(`SELECT DISTINCT x.${source.column} AS v FROM dbo.${source.table} x ORDER BY v`, dict, ctx);
    p = compiled.ok && compiled.postgres
      ? runQuery(compiled.postgres, 200).then((r) => r.rows.map((row) => String(row.v ?? '')).filter(Boolean))
      : Promise.resolve([]);
    p.catch(() => optionCache.delete(key));
    optionCache.set(key, p);
  }
  return p;
}

// --- Site choices for Site parameters (cascading: Site narrows by Site type) --------------------------------------
export interface SiteChoice {
  name: string;
  /** Standard Site type category: ELEM, MID, HIGH, CK. */
  category: string;
}

const siteCache = new Map<string, Promise<SiteChoice[]>>();

export function loadSiteChoices(dict: Dictionary, ctx: QueryContext): Promise<SiteChoice[]> {
  const key = `${ctx.audience}|${ctx.regionIds.join(',')}`;
  let p = siteCache.get(key);
  if (!p) {
    const compiled = compileSql(
      'SELECT s.SiteName AS name, st.SiteTypeTypeCode AS category FROM dbo.PR_Site s JOIN dbo.PR_SiteType st ON st.SiteTypeId = s.SiteTypeId WHERE s.IsActive = 1 ORDER BY name',
      dict,
      ctx,
    );
    p = compiled.ok && compiled.postgres
      ? runQuery(compiled.postgres, 500).then((r) => r.rows.map((row) => ({ name: String(row.name), category: String(row.category) })))
      : Promise.resolve([]);
    p.catch(() => siteCache.delete(key));
    siteCache.set(key, p);
  }
  return p;
}

// --- District names (the District control, Global users only) ---------------------------------------------------
export interface DistrictChoice {
  regionId: number;
  name: string;
}

let districtPromise: Promise<DistrictChoice[]> | null = null;

/** Every district's name, read as a CyberSoft user (the only roles that pick districts). */
export function loadDistrictChoices(dict: Dictionary, regionIds: number[], now: Date): Promise<DistrictChoice[]> {
  districtPromise ??= (async () => {
    const compiled = compileSql('SELECT r.RegionId AS id, r.Name AS name FROM dbo.PR_Region r WHERE r.RegionId > 1 ORDER BY r.Name', dict, { audience: 'cybersoft', piiViewer: false, regionIds, now });
    if (!compiled.ok || !compiled.postgres) return [];
    const r = await runQuery(compiled.postgres, 200);
    return r.rows.map((row) => ({ regionId: Number(row.id), name: String(row.name) }));
  })();
  districtPromise.catch(() => {
    districtPromise = null;
  });
  return districtPromise;
}
