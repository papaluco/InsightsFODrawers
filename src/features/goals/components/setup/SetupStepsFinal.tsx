// NXT-78516 guided setup, steps 6–8 (BRD §5.1, §5.5, §6.2, §7.2, §8.2): baseline and target, success requirement,
// purpose and review. Rules live in setup/setupTarget.ts, setupState.ts and setupReview.ts.
import React, { useId } from 'react';
import { AlertTriangle, ArrowRight, Info } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { TREND_AXIS_TICK, TREND_GRID_PROPS, TREND_TARGET_LINE_COLOR, TREND_TOOLTIP_CONTENT_STYLE } from '../../../../components/Common/charts/trendChartStyles';
import { getSiteById } from '../../../../data/siteRegistry';
import { Notice, Pill } from '../../../onboarding/components/ui/primitives';
import { inputCls } from '../../../onboarding/components/ui/styles';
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
  getGoalSites,
  getTarget,
  PURPOSE_MAX,
  resolveDates,
  siteCount,
  toStatementInput,
  type SetupStepId,
} from '../../setup/setupState';
import {
  BASELINE_PERIOD_LABELS,
  getRequirementCount,
  getTargetDirectionNote,
  getTargetHelper,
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

const NumberInput: React.FC<{ id: string; value: string; unit: MeasureUnit; onChange: (text: string) => void; invalid: boolean }> = ({ id, value, unit, onChange, invalid }) => {
  const { prefix, suffix } = ADORNMENT[unit];
  return (
    <div className={`flex w-48 items-center overflow-hidden rounded-lg border bg-white focus-within:ring-2 focus-within:ring-primary/20 ${invalid ? 'border-red-400' : 'border-gray-300 focus-within:border-primary'}`}>
      {prefix && <span className="pl-3 text-sm text-gray-500">{prefix}</span>}
      <input id={id} inputMode="decimal" value={value} onChange={e => onChange(e.target.value)} aria-invalid={invalid} className="w-full border-0 bg-transparent px-3 py-2 text-sm text-gray-900 outline-none" />
      {suffix && <span className="pr-3 text-sm text-gray-500">{suffix}</span>}
    </div>
  );
};

/** Compact monthly history (last school year and this year to date), with the baseline period shaded. */
const HistoryChart: React.FC<{ state: StepProps['state']; baseline: BaselineResult | null; grey: boolean }> = ({ state, baseline, grey }) => {
  const a = state.answers;
  const measure = getMeasureFor(a.kpi, a.wasteUnit);
  const sites = getGoalSites(a.sites);
  if (!a.kpi || !measure || !sites) return null;
  const points = getHistory(a.kpi, measure, sites.siteIds, a.schoolYear);
  if (!points.some(p => p.value !== null)) return null;
  const inPeriod = baseline?.start && baseline.end ? points.filter(p => p.key >= baseline.start!.slice(0, 7) && p.key <= baseline.end!.slice(0, 7)) : [];
  const target = getTarget(a);
  const targetValue = target && target.kind !== 'range' ? target.value : null;
  // Same rounded ticks as the drawer's trend charts (Phase 7 review), with the target inside the range.
  const values = points.map(p => p.value).filter((v): v is number => v !== null);
  if (targetValue !== null && measure.aggregation !== 'total') values.push(targetValue);
  const axis = getNiceAxis(values, measure.unit, false);
  return (
    <div className="h-[180px] w-full" role="img" aria-label={`Monthly ${getGoalKpiSubject(a.kpi)} history for the selected sites`}>
      <ResponsiveContainer width="100%" height="100%" debounce={1} initialDimension={{ width: 1, height: 1 }}>
        <LineChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid {...TREND_GRID_PROPS} />
          {inPeriod.length > 0 && <ReferenceArea x1={inPeriod[0].label} x2={inPeriod[inPeriod.length - 1].label} fill="#eef2ff" fillOpacity={0.9} label={{ value: 'Baseline period', position: 'insideTop', fontSize: 10, fill: '#6366f1' }} />}
          <XAxis dataKey="label" tick={TREND_AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24} />
          <YAxis tick={TREND_AXIS_TICK} axisLine={false} tickLine={false} width={64} domain={axis.domain} ticks={axis.ticks} interval={0} tickFormatter={(v: number) => formatGoalValue(v, measure.unit)} />
          <Tooltip contentStyle={TREND_TOOLTIP_CONTENT_STYLE} formatter={v => [formatGoalValue(Number(v), measure.unit), grey ? 'All selected sites' : 'Actual']} />
          {targetValue !== null && measure.aggregation !== 'total' && <ReferenceLine y={targetValue} stroke={TREND_TARGET_LINE_COLOR} strokeDasharray="5 3" />}
          <Line dataKey="value" stroke={grey ? '#9ca3af' : '#4f46e5'} strokeWidth={2} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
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
              <>
                <p className="text-sm text-gray-800">Each site's baseline for {baseline.periodLabel}:</p>
                <table className="min-w-full text-sm">
                  <tbody className="divide-y divide-gray-100">
                    {baseline.siteValues.map(v => (
                      <tr key={v.siteId ?? 'group'}>
                        <td className="py-1.5 pr-4 text-gray-700">{getSiteById(v.siteId as number)?.siteName}</td>
                        <td className="py-1.5 font-semibold text-gray-900">{v.value === null ? 'Unavailable' : `${formatGoalValue(v.value, measure.unit)}${baseline.perInterval}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(() => {
                  const vals = baseline.siteValues.map(v => v.value).filter((v): v is number => v !== null);
                  return vals.length > 1 ? <p className="text-xs text-gray-500">Range: {formatGoalValue(Math.min(...vals), measure.unit)}–{formatGoalValue(Math.max(...vals), measure.unit)}</p> : null;
                })()}
              </>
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
        {a.targetKind === 'range' ? (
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
              <label htmlFor={ids.value} className="text-sm font-medium text-gray-700">
                Target{perIntervalLabel}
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
  const pct = a.requirementKind === 'percent' && /^\d+$/.test(a.requirementPercent) ? Number(a.requirementPercent) : null;
  const count = getRequirementCount(a.cadence, dates.start, dates.end, a.schoolYear, a.requirementKind === 'percent' ? pct : null);
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Success requirement</legend>
        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-3">
          <input type="radio" name="requirement" checked={a.requirementKind === 'every'} onChange={() => dispatch({ type: 'setRequirementKind', kind: 'every' })} className="h-4 w-4 accent-primary" />
          <span className="text-sm font-semibold text-gray-900">Every {noun}</span>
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
        </label>
      </fieldset>
      <FieldError message={state.errors.requirementPercent} />
      <p className="flex items-center gap-1.5 text-sm font-medium text-gray-800">
        = {count.required} of {count.eligible} eligible {noun}s
        <InfoTip label="About eligible intervals" text={`${noun.charAt(0).toUpperCase()}${noun.slice(1)}s with no operating days (such as winter break) aren't eligible and don't count either way.`} />
      </p>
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
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[minmax(0,14rem)_1fr]">
          {answers.map(ans => {
            const change = changeFor(ans.question);
            return (
              <React.Fragment key={ans.question}>
                <dt className="text-gray-500">{ans.question}</dt>
                <dd className="flex flex-wrap items-start justify-between gap-2">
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
                    className="rounded text-sm font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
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
