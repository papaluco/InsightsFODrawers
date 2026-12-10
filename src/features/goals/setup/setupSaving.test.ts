import { beforeEach, describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import { getHistory } from '../data/goalHistory';
import { createGoal, getGoal, getGoals, resetGoalsStore, updateGoal } from '../goalsMockService';
import { buildGoalStatement } from '../ui/goalStatement';
import { getMeasureFor } from './setupMeasures';
import { buildEditedGoal, buildNewGoal, getActivatedProgress, getFirstResultsExpected } from './setupSave';
import { buildDefinition, classifyEdit, getActivationOutcome, getEvaluationBullets, getMissingForActivation } from './setupReview';
import { createSetupState, setupReducer, toStatementInput, type SetupAction, type SetupState } from './setupState';
import { computeBaseline, getRequirementCount, getRequirementRoundingNote, getTargetDirectionNote, getTargetHelper, validateRequirementPercent, validateTarget } from './setupTarget';

const goal = (id: string) => MOCK_GOALS.find(g => g.id === id)!;
const run = (state: SetupState, ...actions: SetupAction[]) => actions.reduce(setupReducer, state);
const NOW = '2026-12-09T10:15:00';

/** G4 scenario: Revenue, Roosevelt High, First semester, weekly, at least $1,000, 80% of weeks. */
function g4Answers(): SetupState {
  return run(
    createSetupState(),
    { type: 'setKpi', kpi: 'Revenue' },
    { type: 'setSites', sites: [12] },
    { type: 'setDatePreset', preset: 'firstSemester' },
    { type: 'setPatternKind', kind: 'recurring' },
    { type: 'setCadence', cadence: 'weekly' },
    { type: 'setBaselinePeriod', period: 'sameDates' },
    { type: 'setTargetText', field: 'targetValue', text: '1000' },
    { type: 'setRequirementKind', kind: 'percent' },
    { type: 'setRequirementPercent', text: '80' },
  );
}

describe('target validation per unit', () => {
  const t = (targetKind: 'atLeast' | 'atMost' | 'range' | null, targetValue = '', targetMin = '', targetMax = '') => ({ targetKind, targetValue, targetMin, targetMax });
  it('requires a condition and a number', () => {
    expect(validateTarget(t(null), 'percent').targetKind).toMatch(/Choose/);
    expect(validateTarget(t('atLeast'), 'percent').targetValue).toBe('Enter a target.');
    expect(validateTarget(t('atLeast', 'abc'), 'percent').targetValue).toBe('Enter a number.');
  });
  it('limits: 0–100 for %, ≥ 0 for $ and counts, > 0 for MPLH', () => {
    expect(validateTarget(t('atLeast', '101'), 'percent').targetValue).toBe('Enter a percentage from 0 to 100.');
    expect(validateTarget(t('atLeast', '30'), 'percent')).toEqual({});
    expect(validateTarget(t('atLeast', '-5'), 'dollars').targetValue).toBe('Enter a number of 0 or more.');
    expect(validateTarget(t('atLeast', '$1,000'), 'dollars')).toEqual({});
    expect(validateTarget(t('atLeast', '0'), 'mplh').targetValue).toBe('Enter a number greater than 0.');
    expect(validateTarget(t('atLeast', '0'), 'count')).toEqual({});
  });
  it('range bounds in order', () => {
    expect(validateTarget(t('range', '', '14', '10'), 'days').targetMax).toBe('The lower bound must be at or below the upper bound.');
    expect(validateTarget(t('range', '', '10', '14'), 'days')).toEqual({});
  });
  it('a new goal choosing its first measure and sites does not flag Baseline & target', () => {
    const s = run(createSetupState(), { type: 'setKpi', kpi: 'Lunch' }, { type: 'setSites', sites: [12] });
    expect(s.review.target).toBeUndefined();
  });
});

describe('target helper text is explicit', () => {
  it('percentage points for %', () => {
    expect(getTargetHelper(29.4, { kind: 'atLeast', value: 30 }, 'percent')).toBe('+0.6 pts from 29.4% to 30%');
    expect(getTargetHelper(8.6, { kind: 'atMost', value: 8 }, 'percent')).toBe('−0.6 pts from 8.6% to 8%');
  });
  it('amount and relative % for $ and counts, per interval for recurring totals', () => {
    expect(getTargetHelper(940, { kind: 'atLeast', value: 1000 }, 'dollars', ' per week')).toBe('+$60 per week (+6.4%)');
    expect(getTargetHelper(1960, { kind: 'atLeast', value: 2000 }, 'count', ' per week')).toBe('+40 per week (+2.0%)');
  });
  it('MPLH and days use their own units; ranges compare to the band', () => {
    expect(getTargetHelper(15.8, { kind: 'atLeast', value: 16 }, 'mplh')).toBe('+0.20 from 15.80 to 16.00');
    expect(getTargetHelper(15.2, { kind: 'range', min: 10, max: 14 }, 'days')).toBe('Your starting point (15.2 days) is 1.2 days above the band.');
  });
  it('soft note when the target is worse than the baseline in the KPI direction', () => {
    expect(getTargetDirectionNote('Lunch', 29.4, { kind: 'atLeast', value: 29 })).toBe('This target is below your starting point.');
    expect(getTargetDirectionNote('Waste', 8.6, { kind: 'atMost', value: 9 })).toBe('This target is above your starting point.');
    expect(getTargetDirectionNote('Lunch', 29.4, { kind: 'atLeast', value: 30 })).toBeNull();
  });
});

describe('baseline from history (spec scenarios reproduce their baselines)', () => {
  const lunch = getMeasureFor('Lunch', null)!;
  const revenue = getMeasureFor('Revenue', null)!;
  const base = { scope: null, goalYear: 2026, goalDates: { start: '2026-08-17', end: '2026-12-18' }, cadence: null, customStart: null, customEnd: null } as const;
  it('G1: Lunch, All Sites, last school year = 29.4%', () => {
    const ids = Array.from({ length: 18 }, (_, i) => i + 1);
    expect(computeBaseline({ ...base, kpi: 'Lunch', measure: lunch, siteIds: ids, period: 'lastYear' })).toMatchObject({ status: 'available', value: 29.4, periodLabel: 'SY 2025–26' });
  });
  it('G4: Revenue, Roosevelt High, same weeks = $940 per week', () => {
    expect(computeBaseline({ ...base, kpi: 'Revenue', measure: revenue, siteIds: [12], cadence: 'weekly', period: 'sameDates' })).toMatchObject({
      value: 940,
      perInterval: ' per week',
      periodLabel: 'same weeks, SY 2025–26',
    });
  });
  it('G2: individual sites get their own baselines', () => {
    const r = computeBaseline({ ...base, kpi: 'Lunch', measure: lunch, siteIds: [1, 2, 3, 4, 5], scope: 'individual', period: 'lastYear' });
    expect(r.siteValues.map(v => v.value)).toEqual([61.8, 60.9, 57.2, 63.1, 58.4]);
  });
  it('SY 2027–28: last school year is still running, so it is used to date, with a note (Phase 9 review)', () => {
    const r = computeBaseline({ ...base, kpi: 'Lunch', measure: lunch, siteIds: [1], goalYear: 2027, goalDates: null, period: 'lastYear' });
    expect(r).toMatchObject({ status: 'available', periodLabel: 'SY 2026–27 to date', start: '2026-08-17', end: '2026-12-08' });
    expect(r.note).toBe('SY 2026–27 is still in progress; results through Dec 8 are used.');
    expect(r.value).not.toBeNull();
  });
  it('unavailable only when there is no data at all (never 0)', () => {
    const r = computeBaseline({ ...base, kpi: 'Lunch', measure: lunch, siteIds: [1], goalYear: 2027, goalDates: null, period: 'thisYearToDate' });
    expect(r).toMatchObject({ status: 'unavailable', value: null });
  });
  // Phase 10 review: final cumulative totals compare with a window of the same length, never "to date".
  const meals = getMeasureFor('Meals', null)!;
  const g9Window = { start: '2027-01-04', end: '2027-05-28' };
  const g9 = { ...base, kpi: 'Revenue' as const, measure: revenue, siteIds: [9], goalDates: g9Window, measurementWindow: g9Window };
  it('G9 (final total): last school year = the same window 52 weeks earlier = $47,320', () => {
    expect(computeBaseline({ ...g9, period: 'lastYear' })).toMatchObject({
      status: 'available',
      value: 47320,
      start: '2026-01-05',
      end: '2026-05-29',
      periodLabel: 'same dates, SY 2025–26',
      perInterval: '',
    });
    expect(computeBaseline({ ...g9, period: 'sameDates' }).value).toBe(47320);
  });
  it('G14 (final total over a full year): the whole of SY 2024–25', () => {
    const ids = Array.from({ length: 18 }, (_, i) => i + 1);
    const w = { start: '2025-08-18', end: '2026-05-29' };
    expect(computeBaseline({ ...base, kpi: 'Meals', measure: meals, siteIds: ids, goalYear: 2025, goalDates: w, measurementWindow: w, period: 'lastYear' })).toMatchObject({
      value: 1174880,
      periodLabel: 'SY 2024–25',
    });
  });
  it('final totals never fall back to this year to date; no same-length window = Unavailable', () => {
    // G9 cloned into SY 2027–28: the same window in SY 2026–27 isn't over yet.
    const next = { start: '2028-01-03', end: '2028-05-26' };
    const r = computeBaseline({ ...g9, goalYear: 2027, goalDates: next, measurementWindow: next, period: 'lastYear' });
    expect(r).toMatchObject({ status: 'unavailable', value: null, note: null });
    expect(r.reason).toMatch(/aren't recorded yet/);
    expect(computeBaseline({ ...g9, period: 'thisYearToDate' })).toMatchObject({ status: 'unavailable' });
  });
  it('final totals: a custom period must be the same length as the window', () => {
    expect(computeBaseline({ ...g9, period: 'custom', customStart: '2026-01-05', customEnd: '2026-03-31' }).reason).toBe('Choose a period of 145 days, the same length as the measurement window.');
    expect(computeBaseline({ ...g9, period: 'custom', customStart: '2025-12-01', customEnd: '2026-04-24' }).status).toBe('available');
  });
  it('rates, ratios and per-interval averages still fall back to to date', () => {
    const w = { start: '2028-05-01', end: '2028-05-26' };
    expect(computeBaseline({ ...base, kpi: 'Lunch', measure: lunch, siteIds: [1], goalYear: 2027, goalDates: w, measurementWindow: w, period: 'lastYear' }).periodLabel).toBe('SY 2026–27 to date');
    expect(computeBaseline({ ...base, kpi: 'Revenue', measure: revenue, siteIds: [12], goalYear: 2027, goalDates: null, cadence: 'weekly', period: 'lastYear' }).periodLabel).toBe('SY 2026–27 to date');
  });
  it('history is deterministic', () => {
    expect(getHistory('Lunch', lunch, [1, 2], 2026)).toEqual(getHistory('Lunch', lunch, [1, 2], 2026));
  });
});

describe('success requirement count', () => {
  it('a percentage that rounds up to every interval says so and suggests one that allows a miss (Phase 10 review)', () => {
    expect(getRequirementRoundingNote(4, 80, 'quarter')).toBe(
      'With 4 eligible quarters, 80% rounds up to all 4, the same as Every quarter. To allow one miss, use 75% (3 of 4).',
    );
    expect(getRequirementRoundingNote(4, 75, 'quarter')).toBeNull();
    expect(getRequirementRoundingNote(18, 80, 'week')).toBeNull(); // 15 of 18
    expect(getRequirementRoundingNote(2, 60, 'semester')).toBe(
      'With 2 eligible semesters, 60% rounds up to all 2, the same as Every semester. To allow one miss, use 50% (1 of 2).',
    );
    expect(getRequirementRoundingNote(1, 80, 'month')).toBeNull();
    expect(getRequirementRoundingNote(4, 100, 'quarter')).toBeNull();
  });
  it('G4: 80% of 18 eligible weeks = 15', () => {
    expect(getRequirementCount('weekly', '2026-08-17', '2026-12-18', 2026, 80)).toEqual({ eligible: 18, required: 15 });
  });
  it('excluded weeks are not eligible (G17 dates: 11 of 13)', () => {
    expect(getRequirementCount('weekly', '2026-11-02', '2027-01-29', 2026, null)).toEqual({ eligible: 11, required: 11 });
  });
  it('whole numbers 1–100 only', () => {
    expect(validateRequirementPercent('80')).toBeNull();
    expect(validateRequirementPercent('0')).toMatch(/1 to 100/);
    expect(validateRequirementPercent('80.5')).toMatch(/whole number/);
  });
});

describe('review: missing items, evaluation, activation', () => {
  it('Activate lists what is missing, with steps to jump to', () => {
    const s = run(createSetupState(), { type: 'setKpi', kpi: 'Revenue' });
    expect(getMissingForActivation(s.answers).map(m => m.step)).toEqual(['sites', 'dates', 'pattern', 'target', 'review']);
    const g4 = g4Answers();
    expect(getMissingForActivation(g4.answers)).toEqual([{ step: 'review', label: 'Purpose (required to activate)' }]);
    expect(getMissingForActivation(run(g4, { type: 'setPurpose', text: 'Keep weekly revenue steady.' }).answers)).toEqual([]);
  });
  it('G4 statement, bullets and activation line', () => {
    const a = g4Answers().answers;
    expect(buildGoalStatement(toStatementInput(a))).toBe('Increase Revenue from $940 to at least $1,000 per week in at least 80% of weeks during Aug 17 – Dec 18, 2026 at Roosevelt High');
    expect(getEvaluationBullets(a)).toEqual([
      'Each week is checked against at least $1,000 per week.',
      'Short weeks use prorated targets.',
      "Weeks missing data show Awaiting Data and don't count as met or missed.",
      'The goal is achieved if at least 80% of weeks meet the target.',
    ]);
    expect(getActivationOutcome(a)).toBe('Activating makes this goal Active now.');
    const later = run(g4Answers(), { type: 'setDatePreset', preset: 'secondSemester' }).answers;
    expect(getActivationOutcome(later)).toBe('This goal will be Scheduled and start Jan 4, 2027 (in 26 days).');
  });
});

describe('edits: revision vs purpose-only (§8.3)', () => {
  it('a lowered target is a revision with old → new values', () => {
    const s = run(createSetupState(goal('G4')), { type: 'setTargetText', field: 'targetValue', text: '950' });
    const { goal: edited, kind, changes } = buildEditedGoal(goal('G4'), s.answers, NOW);
    expect(kind).toBe('revision');
    expect(changes).toEqual([{ question: "What's the target?", field: 'Target', from: 'At least $1,000 per week', to: 'At least $950 per week' }]);
    expect(edited.isRevised).toBe(true);
    expect(edited.originalDefinition?.target).toEqual({ kind: 'atLeast', value: 1000 });
    expect(edited.results.history[0]).toMatchObject({ action: 'Revised', changes: [{ field: 'Target', from: 'At least $1,000 per week', to: 'At least $950 per week' }] });
  });
  it('a purpose-only change is an Edited entry and not a revision', () => {
    const s = run(createSetupState(goal('G4')), { type: 'setPurpose', text: 'Updated purpose.' });
    const before = goal('G4').definition;
    const after = buildDefinition(s.answers)!;
    expect(classifyEdit(before, after).kind).toBe('purpose');
    const { goal: edited } = buildEditedGoal(goal('G4'), s.answers, NOW);
    expect(edited.isRevised).toBe(false);
    expect(edited.results.history[0].action).toBe('Edited');
  });
  it('opening Edit without changes is no change; Edit opens at Review', () => {
    const s = createSetupState(goal('G4'));
    expect(s.mode).toBe('edit');
    expect(s.current).toBe('review');
    expect(classifyEdit(goal('G4').definition, buildDefinition(s.answers)!).kind).toBe('none');
  });
});

describe('createGoal / updateGoal (in memory)', () => {
  beforeEach(() => resetGoalsStore());
  it('creates an activated goal, then lists it; backdated, so it is evaluating since its start (§6.1)', async () => {
    const built = buildNewGoal(run(g4Answers(), { type: 'setPurpose', text: 'Test' }).answers, true, NOW);
    expect(built.state).toBe('active');
    expect(built.results.progress).toEqual({ variant: 'evaluating', since: '2026-08-17', ended: false });
    expect(built.results.history.map(h => h.action)).toEqual(['Activated', 'Created']);
    const saved = await createGoal(built, { delayMs: 0 });
    expect(saved.id).toBe('G18');
    expect((await getGoals(2026, { delayMs: 0 })).map(g => g.id)).toContain('G18');
  });
  it('a draft saves with its missing items; updateGoal replaces it', async () => {
    const draft = await createGoal(buildNewGoal(run(createSetupState(), { type: 'setKpi', kpi: 'Lunch' }).answers, false, NOW), { delayMs: 0 });
    expect(draft.state).toBe('draft');
    expect(draft.results.progress).toMatchObject({ variant: 'draft' });
    await updateGoal({ ...draft, definition: { ...draft.definition, purpose: 'x' } }, { delayMs: 0 });
    expect((await getGoal(draft.id, { delayMs: 0 }))?.definition.purpose).toBe('x');
  });
  it('activated progress: no results yet until the first interval or window finishes; evaluating after (§6.1, §8.2)', () => {
    const d = goal('G4').definition;
    const thisWeek = { ...d, dates: { smartDateLabel: 'Custom', start: '2026-12-07', end: '2027-03-26' } };
    expect(getActivatedProgress(thisWeek)).toEqual({ variant: 'noResults', expectedAfter: '2026-12-11' });
    expect(getActivatedProgress(d)).toEqual({ variant: 'evaluating', since: '2026-08-17', ended: false });
    const ended = { ...d, dates: { smartDateLabel: 'Custom', start: '2026-10-05', end: '2026-11-20' } };
    expect(getActivatedProgress(ended)).toEqual({ variant: 'evaluating', since: '2026-10-05', ended: true });
    // G1: started in August, but its window is in May, so nothing has finished yet.
    expect(getActivatedProgress(goal('G1').definition)).toEqual({ variant: 'noResults', expectedAfter: '2027-05-28' });
  });
  it('first results: weekly after the current week, final after the window', () => {
    expect(getFirstResultsExpected(goal('G1').definition)).toBe('2027-05-28');
    expect(getFirstResultsExpected(goal('G4').definition)).toBe('2026-12-11');
  });
});
