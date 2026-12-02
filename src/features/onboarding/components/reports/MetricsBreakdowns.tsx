// "Breakdowns": collapsible section with four cards, below the detailed report (the grid is the priority).
//  - Pipeline: where open work is sitting right now
//  - Workload by Lead Implementer, with how many of each person's open records need attention
//  - Data Exchange imports: not configured -> configured -> ran successfully, by import
//  - Time to milestones: average days from creation
import { useMemo, useState, type ReactNode } from 'react';
import {
  importBreakdown, milestoneAverages, pipelineCounts, PIPELINE_STAGES, type ImportBreakdown, type Summary,
} from '../../domain/metrics';
import type { OnboardingRecord } from '../../domain/types';

function CollapseChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`} viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z" clipRule="evenodd" />
    </svg>
  );
}

function Card({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-700">{title}</h3>
      <p className="mb-3 text-[11px] text-gray-400">{hint}</p>
      {children}
    </div>
  );
}

const SHOW_FIRST = 5;

/** Shows the first five rows, with a "Show more / Show less" toggle when there are more. */
function Limited<T>({ items, render }: { items: T[]; render: (item: T) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, SHOW_FIRST);
  return (
    <>
      {shown.map(render)}
      {items.length > SHOW_FIRST && (
        <li className="list-none pt-1">
          <button type="button" onClick={() => setAll((a) => !a)} className="text-xs font-semibold text-primary hover:underline">
            {all ? 'Show less' : `Show ${items.length - SHOW_FIRST} more`}
          </button>
        </li>
      )}
    </>
  );
}

/** One labelled row with a proportional bar. */
function BarRow({ label, value, valueLabel, max, tone = 'bg-primary' }: { label: string; value: number; valueLabel?: string; max: number; tone?: string }) {
  return (
    <li className="text-sm">
      <div className="flex justify-between gap-2"><span className="text-gray-700">{label}</span><span className="font-semibold text-gray-900">{valueLabel ?? value}</span></div>
      <div className="mt-1 h-1.5 rounded bg-gray-100"><div className={`h-1.5 rounded ${tone}`} style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>
    </li>
  );
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${tone}`} />{label}</span>;
}

/** One import: a stacked bar (not configured / configured / ran successfully) and the three counts. */
function ImportRow({ i }: { i: ImportBreakdown }) {
  const pct = (n: number) => `${i.total ? (n / i.total) * 100 : 0}%`;
  return (
    <li className="text-sm">
      <div className="flex justify-between gap-2"><span className="text-gray-700">{i.name}</span><span className="text-xs text-gray-500">{i.total} total</span></div>
      <div className="mt-1 flex h-1.5 overflow-hidden rounded bg-gray-100" role="img" aria-label={`${i.notConfigured} not configured, ${i.configured} configured, ${i.ran} ran successfully`}>
        <div className="bg-gray-300" style={{ width: pct(i.notConfigured) }} />
        <div className="bg-blue-500" style={{ width: pct(i.configured) }} />
        <div className="bg-emerald-500" style={{ width: pct(i.ran) }} />
      </div>
      <p className="mt-0.5 text-[11px] text-gray-500">{i.notConfigured} not configured · {i.configured} configured · {i.ran} ran successfully</p>
    </li>
  );
}

function WorkloadTable({ rows }: { rows: Summary['workload'] }) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHOW_FIRST);
  return (
    <>
      <table className="w-full text-sm">
        <thead className="text-left text-[11px] uppercase tracking-wide text-gray-400">
          <tr><th className="pb-1 font-bold">Implementer</th><th className="pb-1 text-right font-bold">Open</th><th className="pb-1 text-right font-bold">Needs attention</th></tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {shown.map((w) => (
            <tr key={w.implementer}>
              <td className="py-1.5 text-gray-700">{w.implementer}</td>
              <td className="py-1.5 text-right font-semibold text-gray-900">{w.open}</td>
              <td className={`py-1.5 text-right font-semibold ${w.attention > 0 ? 'text-amber-700' : 'text-gray-400'}`}>{w.attention}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > SHOW_FIRST && (
        <button type="button" onClick={() => setAll((a) => !a)} className="mt-2 text-xs font-semibold text-primary hover:underline">
          {all ? 'Show less' : `Show ${rows.length - SHOW_FIRST} more`}
        </button>
      )}
    </>
  );
}

export function MetricsBreakdowns({ records, summary }: { records: OnboardingRecord[]; summary: Summary }) {
  const [expanded, setExpanded] = useState(true);
  const pipeline = useMemo(() => pipelineCounts(records), [records]);
  const imports = useMemo(() => importBreakdown(records), [records]);
  const milestones = useMemo(() => milestoneAverages(records), [records]);
  const pipelineMax = Math.max(1, ...PIPELINE_STAGES.map((s) => pipeline[s]));
  const openTotal = PIPELINE_STAGES.reduce((n, s) => n + pipeline[s], 0);
  const maxDays = Math.max(1, ...milestones.map((m) => m.days ?? 0));

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)} className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-50 transition-colors">
        <span className="text-sm font-semibold text-slate-700">Breakdowns</span>
        <CollapseChevron expanded={expanded} />
      </button>
      {expanded && (
        <div className="border-t border-gray-100 px-5 py-4">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Card title="Pipeline" hint={`Where ${openTotal} open implementation${openTotal === 1 ? '' : 's'} are waiting right now`}>
              <ul className="space-y-2.5">
                {PIPELINE_STAGES.map((s) => <BarRow key={s} label={s} value={pipeline[s]} max={pipelineMax} />)}
              </ul>
            </Card>

            <Card title="Workload" hint="Open implementations by Lead Implementer">
              {summary.workload.length === 0 ? <p className="text-sm text-gray-500">No implementations.</p> : (
                <WorkloadTable rows={summary.workload} />
              )}
            </Card>

            <Card title="Data Exchange imports" hint={`Across ${openTotal} open implementation${openTotal === 1 ? '' : 's'}: configured, then run successfully`}>
              {imports.length === 0 ? <p className="text-sm text-gray-500">No imports required.</p> : (
                <>
                  <ul className="space-y-3">
                    <Limited items={imports} render={(i) => <ImportRow key={i.name} i={i} />} />
                  </ul>
                  <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500">
                    <Legend tone="bg-gray-300" label="Not configured" /><Legend tone="bg-blue-500" label="Configured" /><Legend tone="bg-emerald-500" label="Ran successfully" />
                  </p>
                </>
              )}
            </Card>

            <Card title="Time to milestones" hint="Average days from creation (and how many implementations got there)">
              <ul className="space-y-2.5">
                <Limited items={milestones} render={(m) => (
                  <BarRow key={m.label} label={m.label} value={m.days ?? 0} valueLabel={m.days === null ? '—' : `${m.days} d (${m.count})`} max={maxDays} tone="bg-indigo-500" />
                )} />
              </ul>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
