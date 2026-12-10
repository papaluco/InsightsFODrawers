// NXT-78516 guided setup, steps 6–8 (BRD §5.1, §5.5, §6.2, §7.2, §8.2): baseline and target, success requirement,
// purpose and review. Rules live in setup/setupTarget.ts, setupState.ts and setupReview.ts.
import React, { useId, useState } from 'react';
import { AlertTriangle, ArrowRight, Info } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TREND_AXIS_TICK, TREND_GRID_PROPS, TREND_TARGET_LINE_COLOR, TREND_TOOLTIP_CONTENT_STYLE } from '../../../../components/Common/charts/trendChartStyles';
import { getSiteById } from '../../../../data/siteRegistry';
import { Notice, Pill } from '../../../onboarding/components/ui/primitives';
import { btnSecondary, btnSm, inputCls } from '../../../onboarding/components/ui/styles';
import { InfoTip } from '../../../performanceComparison/components/InfoTip';
import { DEMO_TODAY } from '../../data/goalsCalendar';
import { getHistory, getSchoolYearRange } from '../../data/goalHistory';
import { getNiceAxis } from '../../ui/goalTrendView';
import type { Goal, MeasureUnit } from '../../types';
import { getBaselineValueText } from '../../ui/goalCardView';
import { getDefinitionAnswers } from '../../ui/goalDetailsView';
import { addDays } from '../../../../utils/dateOnly';
import { cadenceNoun, formatGoalDateRange, formatGoalValue } from '../../ui/goalFormat';
import { buildGoalStatement, getGoalKpiSubject } from '../../ui/goalStatement';
import { getMeasureFor } from '../../setup/setupMeasures';
import { buildDefinition, getActivationOutcome, getAnswerChanges, getEvaluationBullets, STEP_FOR_QUESTION } from '../../setup/setupReview';
import {
  computeSetupBaseline,
  EMPTY_SITE_TARGET,
  getGoalSites,
  getSiteTargetErrors,
  getSiteTargets,
  getTarget,
  PURPOSE_MAX,
  resolveDates,
  siteCount,
  toStatementInput,
  type SetupStepId,
  type SiteTargetText,
} from '../../setup/setupState';
import {
  BASELINE_PERIOD_LABELS,
  getRequirementCount,
  getRequirementRoundingNote,
  getSiteTargetsStartHelper,
  getTargetDelta,
  getTargetDirectionNote,
  getTargetHelper,
  validateRequirementPercent,
  type BaselinePeriodKind,
  type BaselineResult,
} from '../../setup/setupTarget';
import { FieldError, type StepProps } from './SetupSteps';
import DatePicker from 'react-datepicker';
import { fromLocalDate, toLocalDate } from '../../../../utils/dateOnly';

const InfoLine: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className="flex items-start gap-1.5 text-sm text-gray-600">
    <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" aria-hidden="true" />
    {children}
  </p>
);

// ─── Step 6: Baseline & target ────────────────────────────────────────────────

/** "Last school year's Lunch participation across All Sites was 29.4% (Aug 18, 2025 – May 29, 2026)." */
function baselineSentence(subject: string, sitesPhrase: string, r: BaselineResult, unit: MeasureUnit): string {
  if (r.value === null || !r.start || !r.end) return '';
  const v = `${formatGoalValue(r.value, unit)}${r.perInterval}`;
  const range = formatGoalDateRange(r.start, r.end);
  switch (r.period) {
    case 'lastYear':
      return `Last school year's ${subject} ${sitesPhrase} was ${v} (${range}).`;
    case 'sameDates':
      return `For the same dates last year, ${subject} ${sitesPhrase} was ${v} (${range}).`;
    case 'thisYearToDate':
      return `So far this school year, ${subject} ${sitesPhrase} is ${v} (${range}).`;
    default:
      return `From ${range}, ${subject} ${sitesPhrase} was ${v}.`;
  }
}

const PERIODS: BaselinePeriodKind[] = ['lastYear', 'sameDates', 'thisYearToDate', 'custom'];
const TARGET_KINDS = [
  { kind: 'atLeast' as const, label: 'At least' },
  { kind: 'atMost' as const, label: 'At most' },
  { kind: 'range' as const, label: 'Within a range' },
];
const ADORNMENT: Record<MeasureUnit, { prefix?: string; suffix?: string }> = {
  percent: { suffix: '%' },
  dollars: { prefix: '$' },
  count: { suffix: 'count' },
  mplh: { suffix: 'MPLH' },
  days: { suffix: 'days' },
};

const NumberInput: React.FC<{ id: string; value: string; unit: MeasureUnit; onChange: (text: string) => void; invalid: boolean; label?: string; compact?: boolean }> = ({
  id,
  value,
  unit,
  onChange,
  invalid,
  label,
  compact = false,
}) => {
  const { prefix, suffix } = ADORNMENT[unit];
  return (
    <div className={`flex ${compact ? 'w-32' : 'w-48'} items-center overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-primary/20 ${invalid ? 'border-red-400' : 'border-gray-300 focus-within:border-primary'}`}>
      {prefix && <span className="pl-3 text-sm text-gray-500">{prefix}</span>}
      <input id={id} aria-label={label} inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} aria-invalid={invalid} className={`w-full border-0 bg-transparent ${compact ? 'px-2.5 py-1.5' : 'px-3 py-2'} text-sm text-gray-900 outline-none`} />
      {suffix && <span className="pr-3 text-sm text-gray-500">{suffix}</span>}
    </div>
  );
};

const SUMMER_KEYS = ['summer-a', 'summer-b'];

/**
 * X-axis tick: the month, with the year under the first month of each calendar year shown (Aug and Jan), so the
 * labels sit evenly within each school year (Phase 9 review).
 */
const MonthTick: React.FC<{ x?: number; y?: number; payload?: { value: string } }> = ({ x = 0, y = 0, payload }) => {
  const key = payload?.value ?? '';
  if (SUMMER_KEYS.includes(key)) return null;
  const month = Number(key.slice(5, 7));
  const showYear = month === 8 || month === 1;
  return (
    <g transform={`translate(${x},${y})`}>
      <text textAnchor="middle" fontSize={10} fill="#6b7280" dy={10}>
        {MONTH_SHORT[month - 1]}
      </text>
      {showYear && (
        <text textAnchor="middle" fontSize={10} fill="#9ca3af" dy={22}>
          {key.slice(0, 4)}
        </text>
      )}
    </g>
  );
};

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Compact monthly history (last school year and this one), with the baseline period shaded and the summer shown as
 * a labeled gap between the two school years.
 */
const HistoryChart: React.FC<{ state: StepProps['state']; baseline: BaselineResult | null; grey: boolean }> = ({ state, baseline, grey }) => {
  const a = state.answers;
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const sites = getGoalSites(a.sites);
  if (!a.kpi || !measure || !sites) return null;
  const history = getHistory(a.kpi, measure, sites.siteIds, a.schoolYear);
  if (!history.some(p => p.value !== null)) return null;
  const firstYear = history[0].schoolYear;
  const points = [
    ...history.filter(p => p.schoolYear === firstYear),
    ...SUMMER_KEYS.map(key => ({ key, label: 'Summer', value: null, schoolYear: firstYear })),
    ...history.filter(p => p.schoolYear !== firstYear),
  ];
  const inPeriod = baseline?.start && baseline.end ? history.filter(p => p.key >= baseline.start!.slice(0, 7) && p.key <= baseline.end!.slice(0, 7)) : [];
  const target = getTarget(a);
  const targetValue = target && target.kind !== 'range' ? target.value : null;
  // Same rounded ticks as the drawer's trend charts (Phase 7 review), with the target inside the range.
  const values = history.map(p => p.value).filter((v): v is number => v !== null);
  if (targetValue !== null && measure.aggregation !== 'total') values.push(targetValue);
  const axis = getNiceAxis(values, measure.unit, false);
  return (
    <div className="h-[200px] w-full" role="img" aria-label={`Monthly ${getGoalKpiSubject(a.kpi)} history for the selected sites`}>
      <ResponsiveContainer width="100%" height="100%" debounce={1} initialDimension={{ width: 1, height: 1 }}>
        <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid {...TREND_GRID_PROPS} />
          <ReferenceArea x1={SUMMER_KEYS[0]} x2={SUMMER_KEYS[1]} fill="#f3f4f6" fillOpacity={1} label={{ value: 'Summer', position: 'insideBottom', fontSize: 10, fill: '#6b7280' }} />
          {inPeriod.length > 0 && (
            <ReferenceArea x1={inPeriod[0].key} x2={inPeriod[inPeriod.length - 1].key} fill="#eef2ff" fillOpacity={0.9} label={{ value: 'Baseline period', position: 'insideTop', fontSize: 10, fill: '#6366f1' }} />
          )}
          <XAxis dataKey="key" tick={<MonthTick />} axisLine={false} tickLine={false} interval={0} height={30} />
          <YAxis tick={TREND_AXIS_TICK} axisLine={false} tickLine={false} width={64} domain={axis.domain} ticks={axis.ticks} interval={0} tickFormatter={(v: number) => formatGoalValue(v, measure.unit)} />
          <Tooltip
            contentStyle={TREND_TOOLTIP_CONTENT_STYLE}
            labelFormatter={key => points.find(p => p.key === key)?.label ?? String(key)}
            formatter={v => [formatGoalValue(Number(v), measure.unit), grey ? 'All selected sites' : 'Actual']}
          />
          {targetValue !== null && measure.aggregation !== 'total' && <ReferenceLine y={targetValue} stroke={TREND_TARGET_LINE_COLOR} strokeDasharray="5 3" />}
          <Line dataKey="value" stroke={grey ? '#9ca3af' : '#4f46e5'} strokeWidth={2} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

/**
 * Individual goals (each site measured on its own): each site gets its own target (Phase 10 review). One condition
 * for the goal, then a row per site with its baseline, its target and the change; "Set all to" fills every row.
 */
const SiteTargetsTable: React.FC<StepProps & { perIntervalLabel: string }> = ({ state, dispatch, perIntervalLabel }) => {
  const a = state.answers;
  const measure = getMeasureFor(a.kpi, a.wasteUnit) as NonNullable<ReturnType<typeof getMeasureFor>>;
  const range = a.targetKind === 'range';
  const [all, setAll] = useState<SiteTargetText>(EMPTY_SITE_TARGET);
  const allIds = { value: useId(), min: useId(), max: useId() };
  const siteIds = getGoalSites(a.sites)?.siteIds ?? [];
  // Baselines: the saved ones (Continue setup, Edit) or the ones suggested for the chosen period.
  const computed = computeSetupBaseline(a);
  const saved = a.baselineSaved;
  const baselineOf = (siteId: number): number | null =>
    saved?.status === 'available' ? (saved.values.find(v => v.siteId === siteId)?.value ?? null) : (computed?.siteValues.find(v => v.siteId === siteId)?.value ?? null);
  const siteTargets = getSiteTargets(a) ?? [];
  const showErrors = !!state.errors.siteTargets;
  const errors = showErrors ? getSiteTargetErrors(a) : {};
  const helper = getSiteTargetsStartHelper(
    siteIds.map(id => ({ baseline: baselineOf(id), target: siteTargets.find(s => s.siteId === id)?.target ?? null })),
    measure.unit,
  );
  const apply = () => {
    if (range) {
      if (all.min.trim()) dispatch({ type: 'setAllSiteTargets', field: 'min', text: all.min });
      if (all.max.trim()) dispatch({ type: 'setAllSiteTargets', field: 'max', text: all.max });
    } else if (all.value.trim()) dispatch({ type: 'setAllSiteTargets', field: 'value', text: all.value });
  };
  const canApply = range ? !!(all.min.trim() || all.max.trim()) : !!all.value.trim();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5">
        {range ? (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor={allIds.min} className="text-sm font-medium text-gray-700">
                Set all: from{perIntervalLabel}
              </label>
              <NumberInput id={allIds.min} value={all.min} unit={measure.unit} onChange={t => setAll(x => ({ ...x, min: t }))} invalid={false} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={allIds.max} className="text-sm font-medium text-gray-700">
                to
              </label>
              <NumberInput id={allIds.max} value={all.max} unit={measure.unit} onChange={t => setAll(x => ({ ...x, max: t }))} invalid={false} />
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-1">
            <label htmlFor={allIds.value} className="text-sm font-medium text-gray-700">
              Set all to{perIntervalLabel}
            </label>
            <NumberInput id={allIds.value} value={all.value} unit={measure.unit} onChange={t => setAll(x => ({ ...x, value: t }))} invalid={false} />
          </div>
        )}
        <button type="button" onClick={apply} disabled={!canApply} className={`${btnSecondary} ${btnSm} mb-1`}>
          Apply to all sites
        </button>
        <span className="mb-1.5 text-xs text-gray-500">Then adjust any site below.</span>
      </div>

      <div className="overflow-x-auto rounded-lg border border-gray-200">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th scope="col" className="px-3 py-2">Site</th>
              <th scope="col" className="px-3 py-2">Baseline</th>
              <th scope="col" className="px-3 py-2">Target{perIntervalLabel}</th>
              <th scope="col" className="px-3 py-2">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {siteIds.map(siteId => {
              const name = getSiteById(siteId)?.siteName ?? `Site ${siteId}`;
              const text = a.siteTargetTexts[siteId] ?? EMPTY_SITE_TARGET;
              const base = baselineOf(siteId);
              const t = siteTargets.find(s => s.siteId === siteId)?.target ?? null;
              const delta = t && t.kind !== 'range' ? getTargetDelta(base, t.value, measure.unit) : null;
              const err = errors[siteId];
              return (
                <tr key={siteId} className="align-top">
                  <td className="px-3 py-2 font-medium text-gray-900">{name}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-gray-700">{base === null ? 'Unavailable' : formatGoalValue(base, measure.unit)}</td>
                  <td className="px-3 py-2">
                    {range ? (
                      <div className="flex items-center gap-2">
                        <NumberInput id={`site-${siteId}-min`} label={`${name} target from`} value={text.min} unit={measure.unit} onChange={v => dispatch({ type: 'setSiteTarget', siteId, field: 'min', text: v })} invalid={!!err} compact />
                        <span className="text-gray-500">to</span>
                        <NumberInput id={`site-${siteId}-max`} label={`${name} target to`} value={text.max} unit={measure.unit} onChange={v => dispatch({ type: 'setSiteTarget', siteId, field: 'max', text: v })} invalid={!!err} compact />
                      </div>
                    ) : (
                      <NumberInput id={`site-${siteId}-value`} label={`${name} target`} value={text.value} unit={measure.unit} onChange={v => dispatch({ type: 'setSiteTarget', siteId, field: 'value', text: v })} invalid={!!err} compact />
                    )}
                    {err && <span className="mt-1 block text-xs font-medium text-red-600">{err}</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-gray-700">{delta ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <FieldError message={state.errors.siteTargets} />
      {helper && <p className="text-sm text-gray-700">{helper}</p>}
    </div>
  );
};

export const TargetStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const a = state.answers;
  const ids = { value: useId(), min: useId(), max: useId() };
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const sites = getGoalSites(a.sites);
  if (!a.kpi || !measure || !sites) return <InfoLine>Choose what to measure and the sites first (steps 1 and 2).</InfoLine>;
  const individual = sites.siteIds.length > 1 && a.scope === 'individual';
  const baseline = computeSetupBaseline(a);
  const saved = a.baselineSaved;
  const subject = getGoalKpiSubject(a.kpi);
  const sitesPhrase = sites.siteIds.length === 1 ? `at ${sites.label}` : `across ${sites.label}`;
  const recurring = a.patternKind === 'recurring' && a.cadence;
  const perIntervalLabel = recurring && measure.aggregation === 'total' ? ` per ${cadenceNoun(a.cadence!)}` : '';
  const target = getTarget(a);
  // The helper compares against the group baseline (saved or computed).
  const groupBaseline = saved?.status === 'available' ? (saved.values.find(v => v.siteId === null)?.value ?? null) : (baseline?.value ?? null);
  const helper = getTargetHelper(groupBaseline, target, measure.unit, perIntervalLabel);
  const directionNote = getTargetDirectionNote(a.kpi, groupBaseline, target);
  const lastYear = getSchoolYearRange(a.schoolYear - 1);
  const errors = state.errors;

  return (
    <div className="flex flex-col gap-6">
      {/* Historical context, designed for Goals (not the Benchmark grid) */}
      <section aria-label="Historical context" className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-semibold text-gray-900">Starting point</h4>
          <InfoTip label="About the baseline" text="The baseline is saved when you activate. It won't change if past results are corrected later." />
        </div>
        <HistoryChart state={state} baseline={baseline} grey={individual} />
        <div role="radiogroup" aria-label="Baseline period" className="flex flex-wrap gap-2">
          {PERIODS.map(p => {
            const selected = !saved && a.baselinePeriod === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => dispatch({ type: 'setBaselinePeriod', period: p })}
                className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
                  selected ? 'border-primary bg-primary text-white' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                {BASELINE_PERIOD_LABELS[p]}
              </button>
            );
          })}
        </div>
        {!saved && a.baselinePeriod === 'custom' && lastYear && (
          <div className="flex flex-wrap gap-4">
            {(['start', 'end'] as const).map(edge => (
              <div key={edge} className="flex flex-col gap-1">
                <span className="text-sm font-medium text-gray-700">{edge === 'start' ? 'From' : 'To'}</span>
                <DatePicker
                  selected={(edge === 'start' ? a.baselineCustomStart : a.baselineCustomEnd) ? toLocalDate((edge === 'start' ? a.baselineCustomStart : a.baselineCustomEnd)!) : null}
                  onChange={(d: Date | null) =>
                    dispatch({
                      type: 'setBaselineCustom',
                      start: edge === 'start' ? (d ? fromLocalDate(d) : null) : a.baselineCustomStart,
                      end: edge === 'end' ? (d ? fromLocalDate(d) : null) : a.baselineCustomEnd,
                    })
                  }
                  minDate={toLocalDate(lastYear.start)}
                  maxDate={toLocalDate(addDays(DEMO_TODAY, -1))}
                  dateFormat="MMM d, yyyy"
                  placeholderText="Choose a date"
                  className={`${inputCls} !w-44`}
                  portalId="goal-setup-datepicker"
                  popperClassName="!z-[90]"
                />
              </div>
            ))}
          </div>
        )}
        {saved ? (
          // Continue setup and Edit keep the saved baseline until a period is chosen (or the measure or sites change).
          <p className="text-sm text-gray-800">
            Saved baseline: <span className="font-semibold">{saved.status === 'available' ? getBaselineValueText({ definition: { ...buildDefinition(a)!, baseline: saved } } as Goal) : 'Unavailable'}</span>
            <span className="block text-xs text-gray-500">Choosing a period above replaces it.</span>
          </p>
        ) : baseline?.status === 'available' ? (
          <>
            {baseline.note && <InfoLine>{baseline.note}</InfoLine>}
            {individual ? (
              // Each site's baseline sits beside its own target in the table below (Phase 10 review).
              (() => {
                const vals = baseline.siteValues.map(v => v.value).filter((v): v is number => v !== null);
                return (
                  <p className="text-sm text-gray-800">
                    Each site's baseline for {baseline.periodLabel} is shown with its target below
                    {vals.length > 1 ? ` (${formatGoalValue(Math.min(...vals), measure.unit)}–${formatGoalValue(Math.max(...vals), measure.unit)})` : ''}.
                  </p>
                );
              })()
            ) : (
              <p className="text-sm text-gray-800">{baselineSentence(subject, sitesPhrase, baseline, measure.unit)}</p>
            )}
          </>
        ) : (
          <p className="flex items-start gap-1.5 text-sm text-gray-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-insightsNeutral" aria-hidden="true" />
            <span>
              <span className="font-semibold">Baseline unavailable.</span> {baseline?.reason} You can still set a target.
            </span>
          </p>
        )}
      </section>

      {/* Target */}
      <section aria-label="Target" className="flex flex-col gap-3">
        <h4 className="text-sm font-semibold text-gray-900">Target</h4>
        <div role="radiogroup" aria-label="Target condition" className="inline-flex self-start overflow-hidden rounded-lg border border-gray-300">
          {TARGET_KINDS.map(t => (
            <button
              key={t.kind}
              type="button"
              role="radio"
              aria-checked={a.targetKind === t.kind}
              onClick={() => dispatch({ type: 'setTargetKind', kind: t.kind })}
              className={`px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50 ${
                a.targetKind === t.kind ? 'bg-primary text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <FieldError message={errors.targetKind} />
        {individual ? (
          a.targetKind && <SiteTargetsTable state={state} dispatch={dispatch} perIntervalLabel={perIntervalLabel} />
        ) : a.targetKind === 'range' ? (
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor={ids.min} className="text-sm font-medium text-gray-700">
                From{perIntervalLabel}
              </label>
              <NumberInput id={ids.min} value={a.targetMin} unit={measure.unit} onChange={t => dispatch({ type: 'setTargetText', field: 'targetMin', text: t })} invalid={!!errors.targetMin} />
              <FieldError message={errors.targetMin} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={ids.max} className="text-sm font-medium text-gray-700">
                To{perIntervalLabel}
              </label>
              <NumberInput id={ids.max} value={a.targetMax} unit={measure.unit} onChange={t => dispatch({ type: 'setTargetText', field: 'targetMax', text: t })} invalid={!!errors.targetMax} />
              <FieldError message={errors.targetMax} />
            </div>
          </div>
        ) : (
          a.targetKind && (
            <div className="flex flex-col gap-1">
              {/* "Value": the section is already titled Target (Phase 9 review). */}
              <label htmlFor={ids.value} className="text-sm font-medium text-gray-700">
                Value{perIntervalLabel}
              </label>
              <NumberInput id={ids.value} value={a.targetValue} unit={measure.unit} onChange={t => dispatch({ type: 'setTargetText', field: 'targetValue', text: t })} invalid={!!errors.targetValue} />
              <FieldError message={errors.targetValue} />
            </div>
          )
        )}
        {helper && <p className="text-sm font-medium text-gray-700">{helper}</p>}
        {directionNote && <InfoLine>{directionNote}</InfoLine>}
        {recurring && measure.aggregation === 'total' && <InfoLine>Short {cadenceNoun(a.cadence!)}s will use prorated targets based on operating days.</InfoLine>}
      </section>
    </div>
  );
};

// ─── Step 7: Success requirement ──────────────────────────────────────────────

export const RequirementStep: React.FC<StepProps> = ({ state, dispatch }) => {
  const a = state.answers;
  const pctId = useId();
  const dates = resolveDates(a);
  if (a.patternKind !== 'recurring' || !a.cadence || !dates) return <InfoLine>This step applies to recurring goals.</InfoLine>;
  const noun = cadenceNoun(a.cadence);
  const pct = /^\d+$/.test(a.requirementPercent) && !validateRequirementPercent(a.requirementPercent) ? Number(a.requirementPercent) : null;
  // Both options show their count (Phase 9 review): "= 18 of 18 eligible weeks", "= 15 of 18 eligible weeks".
  const every = getRequirementCount(a.cadence, dates.start, dates.end, a.schoolYear, null);
  const some = pct === null ? null : getRequirementCount(a.cadence, dates.start, dates.end, a.schoolYear, pct);
  const eligibleTip = (
    <InfoTip label="About eligible intervals" text={`${noun.charAt(0).toUpperCase()}${noun.slice(1)}s with no operating days (such as winter break) aren't eligible and don't count either way.`} />
  );
  const roundingNote = getRequirementRoundingNote(every.eligible, pct, noun);
  const countText = (c: { required: number; eligible: number }) => `= ${c.required} of ${c.eligible} eligible ${c.eligible === 1 ? noun : `${noun}s`}`;
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Success requirement</legend>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3">
          <input type="radio" name="requirement" checked={a.requirementKind === 'every'} onChange={() => dispatch({ type: 'setRequirementKind', kind: 'every' })} className="h-4 w-4 accent-primary" />
          <span className="text-sm font-semibold text-gray-900">Every {noun}</span>
          <span className="text-sm text-gray-600">{countText(every)}</span>
          {eligibleTip}
        </label>
        <label className="flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3">
          <input type="radio" name="requirement" checked={a.requirementKind === 'percent'} onChange={() => dispatch({ type: 'setRequirementKind', kind: 'percent' })} className="h-4 w-4 accent-primary" />
          <span className="text-sm font-semibold text-gray-900">At least</span>
          <input
            id={pctId}
            aria-label="Percentage of intervals"
            inputMode="numeric"
            value={a.requirementPercent}
            onFocus={() => a.requirementKind !== 'percent' && dispatch({ type: 'setRequirementKind', kind: 'percent' })}
            onChange={e => dispatch({ type: 'setRequirementPercent', text: e.target.value })}
            className={`${inputCls} !w-20 !py-1.5 text-center`}
          />
          <span className="text-sm font-semibold text-gray-900">% of {noun}s</span>
          {some && <span className="text-sm text-gray-600">{countText(some)}</span>}
          {some && eligibleTip}
        </label>
      </fieldset>
      <FieldError message={state.errors.requirementPercent} />
      {/* Phase 10 review: a percentage that rounds up to every interval is the same as "Every …". */}
      {roundingNote && <InfoLine>{roundingNote}</InfoLine>}

      {siteCount(a) > 1 && a.scope === 'individual' && <InfoLine>Each site must meet this on its own.</InfoLine>}
    </div>
  );
};

// ─── Step 8: Purpose & review ─────────────────────────────────────────────────

interface ReviewStepProps extends StepProps {
  /** Activate found missing answers: listed with links to their steps. */
  missing: Array<{ step: SetupStepId; label: string }>;
  /** Edit: the goal as saved (for Original → New). */
  original: Goal | null;
}

export const ReviewStep: React.FC<ReviewStepProps> = ({ state, dispatch, missing, original }) => {
  const a = state.answers;
  const purposeId = useId();
  const definition = buildDefinition(a);
  const answers = definition ? getDefinitionAnswers({ definition } as Goal) : [];
  const changes = original && definition ? getAnswerChanges(original.definition, definition) : [];
  const changeFor = (q: string) => changes.find(c => c.question === q);
  const bullets = getEvaluationBullets(a);
  const outcome = state.mode === 'edit' ? null : getActivationOutcome(a);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <label htmlFor={purposeId} className="flex items-center gap-2 text-sm font-semibold text-gray-900">
          Why is this goal important?
          {state.mode !== 'edit' && <Pill tone="gray">Required to activate</Pill>}
        </label>
        <textarea
          id={purposeId}
          rows={3}
          maxLength={PURPOSE_MAX}
          value={a.purpose}
          onChange={e => dispatch({ type: 'setPurpose', text: e.target.value })}
          className={inputCls}
          placeholder="For example: grow participation to strengthen next year's reimbursement."
        />
        <p className="self-end text-xs text-gray-500">
          {a.purpose.length}/{PURPOSE_MAX}
        </p>
      </div>

      {missing.length > 0 && (
        <Notice tone="amber">
          <p className="font-semibold">Finish these before activating:</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {missing.map(m => (
              <li key={m.step}>
                <button type="button" onClick={() => dispatch({ type: 'goToStep', step: m.step })} className="inline-flex items-center gap-1 rounded font-medium text-indigo-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50">
                  {m.label}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Notice>
      )}

      <section aria-label="Review" className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5">
        <p className="text-lg font-semibold leading-snug text-gray-900">{buildGoalStatement(toStatementInput(a)) || 'Your goal statement will appear here.'}</p>
        {/* Three columns so every Change link lines up on the right, long answers included (Phase 9 review). */}
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_auto]">
          {answers.map(ans => {
            const change = changeFor(ans.question);
            return (
              <React.Fragment key={ans.question}>
                <dt className="col-span-2 text-gray-500 sm:col-span-1">{ans.question}</dt>
                <dd className="contents">
                  <span className={ans.missing ? 'italic text-gray-400' : 'text-gray-900'}>
                    {change ? (
                      // Edit: Original → New.
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-gray-500 line-through decoration-gray-400">{change.from}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-gray-400" aria-label="changed to" />
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 font-semibold text-gray-900 ring-1 ring-amber-200">{change.to}</span>
                      </span>
                    ) : (
                      ans.answer
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'goToStep', step: STEP_FOR_QUESTION[ans.question] })}
                    aria-label={`Change: ${ans.question}`}
                    className="self-start justify-self-end rounded text-sm font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                  >
                    Change
                  </button>
                </dd>
              </React.Fragment>
            );
          })}
        </dl>
        {bullets.length > 0 && (
          <div>
            <h4 className="text-sm font-semibold text-gray-900">How it will be evaluated</h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-gray-700">
              {bullets.map(b => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )}
        {outcome && <InfoLine>{outcome}</InfoLine>}
      </section>
    </div>
  );
};
