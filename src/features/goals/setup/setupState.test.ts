import { describe, expect, it } from 'vitest';
import { SITE_TYPE_IDS } from '../../../data/siteRegistry';
import { MOCK_GOALS } from '../data/mockGoals';
import { buildGoalStatement } from '../ui/goalStatement';
import { getDatePresets, getFittingCadences, previewCadence } from './setupCalendar';
import { getMeasureFor } from './setupMeasures';
import {
  answersFromGoal,
  createSetupState,
  getFirstIncompleteStep,
  getGoalSites,
  getStatementHint,
  getStepStatus,
  getStepSummary,
  getVisibleSteps,
  isDirty,
  resolvePattern,
  setupReducer,
  toStatementInput,
  validateStep,
  type SetupAction,
  type SetupState,
} from './setupState';

const goal = (id: string) => MOCK_GOALS.find(g => g.id === id)!;
const run = (state: SetupState, ...actions: SetupAction[]) => actions.reduce(setupReducer, state);
const ROOSEVELT = 12;

/** The G4 scenario: Revenue, Roosevelt High, First semester, weekly. */
function g4Scenario(): SetupState {
  return run(
    createSetupState(),
    { type: 'setKpi', kpi: 'Revenue' },
    { type: 'next' },
    { type: 'setSites', sites: [ROOSEVELT] },
    { type: 'next' },
    { type: 'setDatePreset', preset: 'firstSemester' },
    { type: 'next' },
    { type: 'setPatternKind', kind: 'recurring' },
    { type: 'setCadence', cadence: 'weekly' },
    { type: 'next' },
  );
}

describe('setup: validation and inline errors', () => {
  it('Next on an unanswered step stays put and shows an inline error (never silently disabled)', () => {
    const s = run(createSetupState(), { type: 'next' });
    expect(s.current).toBe('measure');
    expect(s.errors.kpi).toBe('Choose what to measure.');
  });
  it('Waste needs its measure (dollars or percentage); participation and others do not', () => {
    const waste = run(createSetupState(), { type: 'setKpi', kpi: 'Waste' }, { type: 'next' });
    expect(waste.errors.wasteUnit).toMatch(/dollars or a percentage/);
    expect(run(waste, { type: 'setWasteUnit', unit: 'percent' }, { type: 'next' }).current).toBe('sites');
    expect(getMeasureFor('Lunch', null)?.label).toBe('Participation rate (%)');
    expect(getMeasureFor('Waste', 'percent')?.label).toBe('Waste (% of food cost)');
  });
  it('custom dates: start not after end, both within the school year', () => {
    const base = run(createSetupState(), { type: 'setCustomDates', start: '2026-12-10', end: '2026-12-01' });
    expect(validateStep('dates', base.answers).customEnd).toMatch(/on or after/);
    const outside = run(createSetupState(), { type: 'setCustomDates', start: '2026-08-01', end: '2026-09-30' });
    expect(validateStep('dates', outside.answers).customStart).toBe('Choose a date within SY 2026–27.');
  });
  it('final custom window must fall within the goal dates', () => {
    const s = run(g4Scenario(), { type: 'goToStep', step: 'pattern' }, { type: 'setPatternKind', kind: 'final' }, { type: 'setFinalWindow', option: 'custom' }, { type: 'setWindowDates', start: '2026-12-01', end: '2027-01-15' });
    expect(validateStep('pattern', s.answers).window).toBe('The window must fall within the goal dates.');
  });
});

describe('setup: step skipping', () => {
  it('Site scope is skipped for one site and asked for several', () => {
    const one = g4Scenario();
    expect(getVisibleSteps(one.answers).map(s => s.id)).not.toContain('scope');
    expect(getStepStatus('scope', one)).toBe('skipped');
    expect(getStepSummary('scope', one.answers)).toBe('Not needed for one site');
    const five = run(createSetupState(), { type: 'setKpi', kpi: 'Lunch' }, { type: 'next' }, { type: 'setSites', sites: [1, 2, 3, 4, 5] }, { type: 'next' });
    expect(five.current).toBe('scope');
    expect(run(five, { type: 'next' }).errors.scope).toBe('Choose Individual or Combined.');
  });
  it('the G4 scenario walks steps 1, 2, 4, 5 and lands on step 6', () => {
    const s = g4Scenario();
    expect(s.current).toBe('target');
    expect(['measure', 'sites', 'dates', 'pattern'].map(id => getStepStatus(id as never, s))).toEqual(['complete', 'complete', 'complete', 'complete']);
  });
});

describe('setup: calendar facts for step 5 (G4 scenario)', () => {
  it('First semester weekly: 18 weeks, 2 short weeks prorated (totals only)', () => {
    expect(previewCadence('weekly', '2026-08-17', '2026-12-18', 2026, true).text).toBe('18 weeks · 2 short weeks will have prorated targets');
    expect(previewCadence('weekly', '2026-08-17', '2026-12-18', 2026, false).text).toBe('18 weeks');
  });
  it('winter break weeks are counted as weeks that won\'t count (G17 dates)', () => {
    expect(previewCadence('weekly', '2026-11-02', '2027-01-29', 2026, true).text).toBe('13 weeks · 2 with no operating days won\'t count · 1 short week will have prorated targets');
  });
  it('cadences longer than the goal are hidden', () => {
    expect(getFittingCadences('2027-01-01', '2027-01-31')).toEqual(['daily', 'weekly', 'monthly']);
    expect(getFittingCadences('2026-08-17', '2027-05-28')).toEqual(['daily', 'weekly', 'monthly', 'quarterly', 'semester']);
  });
  it('presets resolve to calendar dates; relative ones only in the current year', () => {
    expect(getDatePresets(2026).map(p => `${p.label}: ${p.start} – ${p.end}`)).toEqual([
      'Full school year: 2026-08-17 – 2027-05-28',
      'First semester: 2026-08-17 – 2026-12-18',
      'Second semester: 2027-01-04 – 2027-05-28',
      'Rest of this school year: 2026-12-09 – 2027-05-28',
      'Next month: 2027-01-01 – 2027-01-31',
    ]);
    expect(getDatePresets(2027).map(p => p.id)).toEqual(['fullYear', 'firstSemester', 'secondSemester']);
  });
});

describe('setup: invalidation keeps other answers and flags the affected step', () => {
  it('shortening the dates moves a custom final window outside the goal', () => {
    const s = run(
      g4Scenario(),
      { type: 'goToStep', step: 'pattern' },
      { type: 'setPatternKind', kind: 'final' },
      { type: 'setFinalWindow', option: 'custom' },
      { type: 'goToStep', step: 'dates' },
      { type: 'setDatePreset', preset: 'secondSemester' },
    );
    expect(s.answers).toMatchObject({ kpi: 'Revenue', sites: [ROOSEVELT], patternKind: 'final', finalWindow: 'custom', windowStart: null, windowEnd: null });
    expect(s.review.pattern).toBe('Your date change moved this window outside the goal. Choose a new window.');
    expect(getStepStatus('pattern', s)).toBe('review');
    // Answering the step again clears its banner.
    expect(run(s, { type: 'setFinalWindow', option: 'goal' }).review.pattern).toBeUndefined();
  });
  it('a cadence longer than the new dates is cleared', () => {
    const s = run(g4Scenario(), { type: 'goToStep', step: 'pattern' }, { type: 'setCadence', cadence: 'quarterly' }, { type: 'setDatePreset', preset: 'nextMonth' });
    expect(s.answers.cadence).toBeNull();
    expect(s.answers.patternKind).toBe('recurring');
    expect(s.review.pattern).toMatch(/longer than the goal/);
  });
  it('reducing to one site clears the scope; changing KPI clears Waste\'s unit and an endpoint that no longer applies', () => {
    const scoped = run(createSetupState(), { type: 'setSites', sites: [1, 2] }, { type: 'setScope', scope: 'combined' }, { type: 'setSites', sites: [1] });
    expect(scoped.answers.scope).toBeNull();
    expect(scoped.review.scope).toMatch(/one site/);
    const waste = run(createSetupState(), { type: 'setKpi', kpi: 'Waste' }, { type: 'setWasteUnit', unit: 'dollars' }, { type: 'setKpi', kpi: 'Revenue' });
    expect(waste.answers.wasteUnit).toBeNull();
    const inv = run(createSetupState(), { type: 'setKpi', kpi: 'Inventory Value' }, { type: 'setDatePreset', preset: 'firstSemester' }, { type: 'setPatternKind', kind: 'final' }, { type: 'setFinalWindow', option: 'endpoint' }, { type: 'setKpi', kpi: 'Revenue' });
    expect(inv.answers).toMatchObject({ finalWindow: null, endpointDate: null, datePreset: 'firstSemester' });
    expect(inv.review.pattern).toMatch(/On a specific date/);
  });
});

describe('setup: statement, hints, dirty state', () => {
  it('the statement grows with the answers; the hint names the next missing piece', () => {
    const one = run(createSetupState(), { type: 'setKpi', kpi: 'Revenue' });
    expect(buildGoalStatement(toStatementInput(one.answers))).toBe('Revenue');
    expect(getStatementHint(one.answers)).toBe('…choose sites next');
    expect(buildGoalStatement(toStatementInput(g4Scenario().answers))).toBe('Revenue every week during Aug 17 – Dec 18, 2026 at Roosevelt High');
    expect(getStatementHint(g4Scenario().answers)).toBe('…set the target next');
  });
  it('dirty only after an answer changes', () => {
    expect(isDirty(createSetupState())).toBe(false);
    expect(isDirty(run(createSetupState(), { type: 'next' }))).toBe(false);
    expect(isDirty(run(createSetupState(), { type: 'setKpi', kpi: 'Lunch' }))).toBe(true);
  });
  it('sites are labeled in Sites wording', () => {
    expect(getGoalSites([1, 2, 3, 4, 5])?.label).toBe('Selected Elementary Sites');
    expect(getGoalSites([SITE_TYPE_IDS.high])?.label).toBe('High Sites');
    expect(getGoalSites([0])?.label).toBe('All Sites');
    expect(getGoalSites([1, 12])?.label).toBe('Selected Sites');
  });
});

describe('Continue setup prefills a Draft at its first incomplete step', () => {
  it('G12 opens at step 5 (measurement pattern missing)', () => {
    const s = createSetupState(goal('G12'));
    expect(s.mode).toBe('continue');
    expect(s.answers).toMatchObject({ kpi: 'ENP', datePreset: 'fullYear', scope: 'combined', patternKind: null });
    expect(s.current).toBe('pattern');
    expect(isDirty(s)).toBe(false);
  });
  it('G16 is complete through step 5; its May window reads as the last month of the goal', () => {
    const a = answersFromGoal(goal('G16'));
    expect(a).toMatchObject({ schoolYear: 2027, datePreset: 'fullYear', patternKind: 'final', finalWindow: 'lastMonth' });
    expect(resolvePattern(a)).toEqual({ kind: 'final', timing: { kind: 'window', start: '2028-05-01', end: '2028-05-26' } });
    expect(getFirstIncompleteStep(a)).toBe('review');
  });
});
