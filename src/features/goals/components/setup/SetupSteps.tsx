// NXT-78516 guided setup, steps 1–5 (BRD §5.1–5.4, §6.1, §7.1–7.2). Each step renders the reducer's answers
// and dispatches changes; validation and invalidation live in setup/setupState.ts.
import React, { useId, useMemo, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { CheckCircle2, Info, Search } from 'lucide-react';
import { DemoSchoolSelector } from '../../../../components/Common/DemoSchoolSelector';
import { getSiteById } from '../../../../data/siteRegistry';
import { fromLocalDate, toLocalDate, type IsoDate } from '../../../../utils/dateOnly';
import { inputCls } from '../../../onboarding/components/ui/styles';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import { DEMO_TODAY, GOALS_SCHOOL_YEARS, CURRENT_SCHOOL_YEAR, getGoalsSchoolYear } from '../../data/goalsCalendar';
import type { Cadence } from '../../types';
import { cadenceNoun, formatGoalDate, formatGoalDateRange } from '../../ui/goalFormat';
import { getGoalKpiSubject } from '../../ui/goalStatement';
import { CADENCE_OPTIONS, DATE_PRESET_LABELS, getDatePresets, getFittingCadences, getLastMonthWindow, previewCadence } from '../../setup/setupCalendar';
import { getKpiTile, getMeasureFor, KPI_GROUPS, PARTICIPATION_KPIS } from '../../setup/setupMeasures';
import { getGoalSites, resolveDates, type SetupAction, type SetupErrors, type SetupState } from '../../setup/setupState';

export interface StepProps {
  state: SetupState;
  dispatch: React.Dispatch<SetupAction>;
}

// ─── Shared pieces ────────────────────────────────────────────────────────────

/** Inline validation message (Next validates; it is never silently disabled). */
export const FieldError: React.FC<{ message?: string }> = ({ message }) =>
  message ? (
    <p role="alert" className="mt-2 text-sm font-medium text-red-600">
      {message}
    </p>
  ) : null;

/** A large selectable card (radio semantics). */
export const SelectableCard: React.FC<{ selected: boolean; onSelect: () => void; title: string; children?: React.ReactNode; name: string }> = ({
  selected,
  onSelect,
  title,
  children,
  name,
}) => (
  <label
    className={`flex cursor-pointer gap-3 rounded-xl border bg-white p-4 transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-primary/50 ${
      selected ? 'border-primary ring-1 ring-primary' : 'border-gray-200'
    }`}
  >
    <input type="radio" name={name} checked={selected} onChange={onSelect} className="mt-1 h-4 w-4 shrink-0 accent-primary" />
    <span className="flex flex-col gap-1">
      <span className="text-base font-semibold text-gray-900">{title}</span>
      {children && <span className="text-sm text-gray-600">{children}</span>}
    </span>
  </label>
);

const InfoLine: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="flex items-start gap-1.5 text-sm text-gray-600">
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
    {children}
  </p>
);

/** A date field limited to a range (react-datepicker, as TimeframeSelector uses). Its popup is portaled above the setup layer. */
const DateField: React.FC<{ label: string; value: IsoDate | null; min: IsoDate; max: IsoDate; onChange: (date: IsoDate | null) => void; error?: string }> = ({
  label,
  value,
  min,
  max,
  onChange,
  error,
}) => {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-gray-700">
        {label}
      </label>
      <DatePicker
        id={id}
        selected={value ? toLocalDate(value) : null}
        onChange={(d: Date | null) => onChange(d ? fromLocalDate(d) : null)}
        minDate={toLocalDate(min)}
        maxDate={toLocalDate(max)}
        openToDate={toLocalDate(value ?? min)}
        dateFormat="MMM d, yyyy"
        placeholderText="Choose a date"
        className={`${inputCls} !w-44`}
        portalId="goal-setup-datepicker"
        popperClassName="!z-[90]"
      />
      <FieldError message={error} />
    </div>
  );
};

// ─── Step 1: Measure ──────────────────────────────────────────────────────────

export const MeasureStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const [query, setQuery] = useState('');
  const { kpi, wasteUnit } = state.answers;
  const q = query.trim().toLowerCase();
  const groups = KPI_GROUPS.map(g => ({ ...g, kpis: g.kpis.filter(k => !q || getKpiTile(k).name.toLowerCase().includes(q) || k.toLowerCase().includes(q)) })).filter(g => g.kpis.length);
  return (
    <div className="flex flex-col gap-5">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search KPIs" aria-label="Search KPIs" className={`${inputCls} pl-9`} />
      </div>
      {groups.map(group => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-gray-400">{group.title}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.kpis.map(k => {
              const tile = getKpiTile(k);
              const selected = kpi === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => dispatch({ type: 'setKpi', kpi: k })}
                  className={`flex flex-col items-start gap-0.5 rounded-lg border bg-white p-3 text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                    selected ? 'border-primary ring-1 ring-primary' : 'border-gray-200'
                  }`}
                >
                  <span className="flex w-full items-start justify-between gap-2 text-sm font-semibold text-gray-900">
                    {tile.name}
                    {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}
                  </span>
                  <span className="text-xs text-gray-600">{tile.unit}</span>
                  <span className="text-[11px] text-gray-400">{tile.direction}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="text-sm text-gray-500">No KPIs match “{query}”.</p>}
      <FieldError message={state.errors.kpi} />
      {kpi === 'Waste' && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-gray-900">How should Waste be measured?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <SelectableCard name="waste-unit" selected={wasteUnit === 'dollars'} onSelect={() => dispatch({ type: 'setWasteUnit', unit: 'dollars' })} title="Dollars ($)" />
            <SelectableCard name="waste-unit" selected={wasteUnit === 'percent'} onSelect={() => dispatch({ type: 'setWasteUnit', unit: 'percent' })} title="Percentage of food cost (%)" />
          </div>
          <FieldError message={state.errors.wasteUnit} />
        </fieldset>
      )}
      {kpi && PARTICIPATION_KPIS.includes(kpi) && <InfoLine>Measured as participation rate (%).</InfoLine>}
    </div>
  );
};

// ─── Step 2: Sites ────────────────────────────────────────────────────────────

const SITE_LIST_LIMIT = 6;

export const SitesStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const [showAll, setShowAll] = useState(false);
  const sites = getGoalSites(state.answers.sites);
  const names = sites?.siteIds.map(id => getSiteById(id)?.siteName ?? String(id)) ?? [];
  const shown = showAll ? names : names.slice(0, SITE_LIST_LIMIT);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        {/* The site picker is our approximation; production uses its real picker. */}
        <DemoSchoolSelector value={state.answers.sites} onChange={selection => dispatch({ type: 'setSites', sites: selection })} placeholder="Choose sites" />
        <InfoTip label="About saved sites" text="The goal saves these exact sites. If a group's membership changes later, this goal won't change." />
      </div>
      <FieldError message={state.errors.sites} />
      {sites && (
        <div className="rounded-lg border border-gray-200 bg-gray-50/60 p-4">
          <p className="text-sm font-semibold text-gray-900">
            {sites.siteIds.length} {sites.siteIds.length === 1 ? 'site' : 'sites'} · {sites.label}
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-gray-700 sm:grid-cols-2">
            {shown.map(n => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          {names.length > SITE_LIST_LIMIT && (
            <button
              type="button"
              onClick={() => setShowAll(s => !s)}
              aria-expanded={showAll}
              className="mt-2 rounded text-sm font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              {showAll ? 'Show fewer' : `Show all ${names.length}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// ─── Step 3: Site scope ───────────────────────────────────────────────────────

export const ScopeStep: React.FC<StepProps> = ({ state, dispatch }) => (
  <div className="flex flex-col gap-3">
    {/* No default: the user must choose (§5.4). */}
    <SelectableCard name="scope" selected={state.answers.scope === 'individual'} onSelect={() => dispatch({ type: 'setScope', scope: 'individual' })} title="Individual">
      Each site must meet the target. The goal is achieved only if every site does. Results are shown site by site.
    </SelectableCard>
    <SelectableCard name="scope" selected={state.answers.scope === 'combined'} onSelect={() => dispatch({ type: 'setScope', scope: 'combined' })} title="Combined">
      The sites are measured together using their combined volumes, not an average of site percentages. Sites aren't marked pass/fail individually.
    </SelectableCard>
    <FieldError message={state.errors.scope} />
  </div>
);

// ─── Step 4: Dates ────────────────────────────────────────────────────────────

export const DatesStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const a = state.answers;
  const yearId = useId();
  const sy = getGoalsSchoolYear(a.schoolYear);
  const presets = getDatePresets(a.schoolYear);
  const dates = resolveDates(a);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        {/* School year: a simple approximation for the mock years; production uses its existing school-year picker. */}
        <label htmlFor={yearId} className="text-sm font-medium text-gray-700">
          School year
        </label>
        <select id={yearId} value={a.schoolYear} onChange={e => dispatch({ type: 'setSchoolYear', schoolYear: Number(e.target.value) })} className={`${inputCls} !w-52`}>
          {GOALS_SCHOOL_YEARS.map(y => (
            <option key={y.schoolYear} value={y.schoolYear}>
              {y.label}
              {y.schoolYear === CURRENT_SCHOOL_YEAR ? ' (Current)' : ''}
            </option>
          ))}
        </select>
      </div>
      <div role="radiogroup" aria-label="Goal dates" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[...presets.map(p => ({ id: p.id, label: p.label, dates: formatGoalDateRange(p.start, p.end) })), { id: 'custom' as const, label: DATE_PRESET_LABELS.custom, dates: 'Choose start and end dates' }].map(p => {
          const selected = a.datePreset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => dispatch({ type: 'setDatePreset', preset: p.id })}
              className={`flex flex-col items-start rounded-lg border bg-white px-3 py-2.5 text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                selected ? 'border-primary ring-1 ring-primary' : 'border-gray-200'
              }`}
            >
              <span className="text-sm font-semibold text-gray-900">{p.label}</span>
              <span className="text-xs text-gray-500">{p.dates}</span>
            </button>
          );
        })}
      </div>
      <FieldError message={state.errors.dates} />
      {a.datePreset === 'custom' && sy && (
        <div className="flex flex-wrap gap-4">
          <DateField label="Start date" value={a.customStart} min={sy.start} max={sy.end} onChange={d => dispatch({ type: 'setCustomDates', start: d, end: a.customEnd })} error={state.errors.customStart} />
          <DateField label="End date" value={a.customEnd} min={sy.start} max={sy.end} onChange={d => dispatch({ type: 'setCustomDates', start: a.customStart, end: d })} error={state.errors.customEnd} />
        </div>
      )}
      {dates && dates.end < DEMO_TODAY ? (
        <InfoLine>This goal has already ended. It will be evaluated as soon as it's activated.</InfoLine>
      ) : (
        dates && dates.start < DEMO_TODAY && <InfoLine>Results already recorded since {formatGoalDate(dates.start).replace(/, \d{4}$/, '')} will count toward this goal.</InfoLine>
      )}
    </div>
  );
};

// ─── Step 5: How it's measured ────────────────────────────────────────────────

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Example values built from the user's answers: the KPI and its unit, and the last month of their dates. */
function useExamples(state: SetupState) {
  const a = state.answers;
  return useMemo(() => {
    const measure = getMeasureFor(a.kpi, a.wasteUnit);
    const subject = a.kpi ? getGoalKpiSubject(a.kpi) : 'the KPI';
    const total = measure?.aggregation === 'total';
    const value = (final: boolean) => {
      switch (measure?.unit) {
        case 'dollars':
          return total && final ? '$50,000' : '$1,000';
        case 'count':
          return total && final ? '100,000' : '2,000';
        case 'mplh':
          return '16.00';
        case 'days':
          return '12 days';
        default:
          return '30%';
      }
    };
    const noun = a.cadence ? cadenceNoun(a.cadence) : 'week';
    const dates = resolveDates(a);
    const month = dates ? MONTH_NAMES[Number(dates.end.slice(5, 7)) - 1] : 'May';
    return {
      recurring: `Check the target every ${noun}. Example: ${subject} of at least ${value(false)} every ${noun}.`,
      final: `Check one result at the end. Example: ${subject} of at least ${value(true)} during ${month}.`,
      total,
    };
  }, [a]);
}

export const PatternStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const a = state.answers;
  const dates = resolveDates(a);
  const examples = useExamples(state);
  const fitting = dates ? getFittingCadences(dates.start, dates.end) : [];
  const preview = a.cadence && dates ? previewCadence(a.cadence, dates.start, dates.end, a.schoolYear, examples.total) : null;
  const lastMonth = dates ? getLastMonthWindow(dates.start, dates.end) : null;
  const errors: SetupErrors = state.errors;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectableCard name="pattern" selected={a.patternKind === 'recurring'} onSelect={() => dispatch({ type: 'setPatternKind', kind: 'recurring' })} title="Recurring interval">
          {examples.recurring}
        </SelectableCard>
        <SelectableCard name="pattern" selected={a.patternKind === 'final'} onSelect={() => dispatch({ type: 'setPatternKind', kind: 'final' })} title="Final result">
          {examples.final}
        </SelectableCard>
      </div>
      <FieldError message={errors.patternKind} />

      {a.patternKind === 'recurring' && (
        <fieldset className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50/60 p-4">
          <legend className="sr-only">How often</legend>
          <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            How often is the target checked?
            <InfoTip
              label="About short and excluded intervals"
              text="Intervals with no operating days (such as a full week of winter break) don't count. For totals, a target is prorated in a short interval, for example $400 instead of $1,000 in a week with 2 of 5 operating days."
            />
          </span>
          {/* Cadences longer than the goal period are hidden (§7.1). */}
          <div role="radiogroup" aria-label="Cadence" className="flex flex-wrap gap-2">
            {CADENCE_OPTIONS.filter(o => fitting.includes(o.cadence)).map(o => (
              <button
                key={o.cadence}
                type="button"
                role="radio"
                aria-checked={a.cadence === o.cadence}
                onClick={() => dispatch({ type: 'setCadence', cadence: o.cadence as Cadence })}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                  a.cadence === o.cadence ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {preview && <p className="text-sm text-gray-700">{preview.text}</p>}
          <FieldError message={errors.cadence} />
        </fieldset>
      )}

      {a.patternKind === 'final' && dates && (
        <fieldset className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50/60 p-4">
          <legend className="mb-1 text-sm font-semibold text-gray-900">When is the result measured?</legend>
          {[
            { option: 'goal' as const, label: 'The whole goal period', detail: formatGoalDateRange(dates.start, dates.end) },
            { option: 'lastMonth' as const, label: 'The last month of the goal', detail: lastMonth ? formatGoalDateRange(lastMonth.start, lastMonth.end) : '' },
            { option: 'custom' as const, label: 'A custom window', detail: 'Choose dates within the goal' },
            ...(a.kpi === 'Inventory Value' ? [{ option: 'endpoint' as const, label: 'On a specific date', detail: 'A snapshot on one day' }] : []),
          ].map(o => (
            <label key={o.option} className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-white">
              <input type="radio" name="final-window" checked={a.finalWindow === o.option} onChange={() => dispatch({ type: 'setFinalWindow', option: o.option })} className="mt-1 h-4 w-4 accent-primary" />
              <span className="flex flex-col">
                <span className="text-sm font-medium text-gray-900">{o.label}</span>
                <span className="text-xs text-gray-500">{o.detail}</span>
              </span>
            </label>
          ))}
          {a.finalWindow === 'custom' && (
            <div className="flex flex-wrap gap-4 pl-6">
              <DateField label="Window start" value={a.windowStart} min={dates.start} max={dates.end} onChange={d => dispatch({ type: 'setWindowDates', start: d, end: a.windowEnd })} />
              <DateField label="Window end" value={a.windowEnd} min={dates.start} max={dates.end} onChange={d => dispatch({ type: 'setWindowDates', start: a.windowStart, end: d })} />
            </div>
          )}
          {a.finalWindow === 'endpoint' && (
            <div className="pl-6">
              <DateField label="Measurement date" value={a.endpointDate} min={dates.start} max={dates.end} onChange={d => dispatch({ type: 'setEndpointDate', date: d })} />
            </div>
          )}
          <FieldError message={errors.finalWindow ?? errors.window} />
          {examples.total && <InfoLine>Totals add up across the window.</InfoLine>}
        </fieldset>
      )}
      {a.patternKind === 'final' && !dates && <InfoLine>Choose the goal dates first (step 4).</InfoLine>}
    </div>
  );
};

// ─── Steps 6–8 (next phase) ───────────────────────────────────────────────────

const PLACEHOLDER_TEXT: Record<string, string> = {
  target: 'The historical actual for your sites, the baseline period, and the target condition and value.',
  requirement: 'For recurring goals: every interval, or at least a percentage of intervals.',
  review: 'Why the goal matters, a full review of your answers, then Save Draft or Activate Goal.',
};

export const PlaceholderStep: React.FC<{ stepId: string }> = ({ stepId }) => (
  <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 text-sm text-gray-600">
    <p className="font-semibold text-gray-800">Coming in the next phase.</p>
    <p className="mt-1">{PLACEHOLDER_TEXT[stepId]}</p>
  </div>
);
