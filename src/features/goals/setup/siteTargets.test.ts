// Per-site targets on individual goals (Phase 10 review: "each site measured on its own gets its own target").
import { describe, expect, it } from 'vitest';
import { buildBulkPreview, buildBulkUpdatedGoal } from '../actions/bulkUpdate';
import { MOCK_GOALS } from '../data/mockGoals';
import type { Goal } from '../types';
import { buildGoalStatement } from '../ui/goalStatement';
import { describeTargetSentence, formatTargetSummary, listSiteTargets } from '../ui/goalTargets';
import { cloneAnswers } from './setupClone';
import { buildDefinition, getAnswerChanges } from './setupReview';
import { createSetupState, getSiteTargets, getTarget, isStepComplete, setupReducer, toStatementInput, usesSiteTargets, type SetupAction, type SetupState } from './setupState';
import { getSiteTargetsStartHelper, getTargetDelta } from './setupTarget';

const goal = (id: string) => MOCK_GOALS.find(g => g.id === id) as Goal;
const run = (state: SetupState, ...actions: SetupAction[]) => actions.reduce(setupReducer, state);
const HIGH = [12, 13, 14, 15, 16];

/** Breakfast at the five high sites, measured individually, full year, monthly. */
function individual(): SetupState {
  return run(
    createSetupState(),
    { type: 'setKpi', kpi: 'Breakfast' },
    { type: 'setSites', sites: HIGH },
    { type: 'setScope', scope: 'individual' },
    { type: 'setDatePreset', preset: 'fullYear' },
    { type: 'setPatternKind', kind: 'recurring' },
    { type: 'setCadence', cadence: 'monthly' },
  );
}

describe('setup: a target per site for individual goals', () => {
  it('individual goals with several sites use per-site targets; combined and single-site goals don\'t', () => {
    expect(usesSiteTargets(individual().answers)).toBe(true);
    expect(usesSiteTargets(run(individual(), { type: 'setScope', scope: 'combined' }).answers)).toBe(false);
  });
  it('"Set all to" fills every site; one site can then differ', () => {
    let s = run(individual(), { type: 'setAllSiteTargets', field: 'value', text: '29' });
    expect(getSiteTargets(s.answers)?.map(t => t.target)).toEqual(HIGH.map(() => ({ kind: 'atLeast', value: 29 })));
    expect(getTarget(s.answers)).toEqual({ kind: 'atLeast', value: 29 });
    s = run(s, { type: 'setSiteTarget', siteId: 14, field: 'value', text: '31' });
    expect(getTarget(s.answers)).toEqual({ kind: 'atLeast', value: null });
    expect(getSiteTargets(s.answers)?.find(t => t.siteId === 14)?.target).toEqual({ kind: 'atLeast', value: 31 });
  });
  it('every site needs a valid target before moving on', () => {
    let s = run(individual(), { type: 'setSiteTarget', siteId: 12, field: 'value', text: '29' });
    expect(isStepComplete('target', s.answers)).toBe(false);
    s = run(s, { type: 'goToStep', step: 'target' }, { type: 'next' });
    expect(s.errors.siteTargets).toBe('Enter a valid target for 4 sites.');
    s = run(s, { type: 'setAllSiteTargets', field: 'value', text: '29' }, { type: 'setSiteTarget', siteId: 13, field: 'value', text: '120' });
    s = run(s, { type: 'next' });
    expect(s.errors.siteTargets).toBe('Enter a valid target for 1 site.');
    s = run(s, { type: 'setSiteTarget', siteId: 13, field: 'value', text: '30' });
    expect(isStepComplete('target', s.answers)).toBe(true);
  });
  it('switching between one target and per-site targets carries the values over', () => {
    const combined = run(individual(), { type: 'setScope', scope: 'combined' }, { type: 'setTargetText', field: 'targetValue', text: '29' });
    const toIndividual = run(combined, { type: 'setScope', scope: 'individual' });
    expect(getSiteTargets(toIndividual.answers)?.every(t => t.target.kind !== 'range' && t.target.value === 29)).toBe(true);
    const back = run(run(individual(), { type: 'setAllSiteTargets', field: 'value', text: '31' }), { type: 'setScope', scope: 'combined' });
    expect(back.answers.targetValue).toBe('31');
  });
  it('the saved definition and the statement carry each site\'s target', () => {
    const s = run(
      individual(),
      { type: 'setAllSiteTargets', field: 'value', text: '29' },
      { type: 'setSiteTarget', siteId: 12, field: 'value', text: '31' },
    );
    const d = buildDefinition(s.answers);
    expect(d?.siteTargets?.find(t => t.siteId === 12)?.target).toEqual({ kind: 'atLeast', value: 31 });
    expect(buildGoalStatement(toStatementInput(s.answers))).toMatch(/to at least 29–31% by site every month during .* at each site in High Sites$/);
  });
  it('editing a saved per-site goal loads each site\'s target', () => {
    const s = createSetupState(goal('G2'));
    expect(Object.values(s.answers.siteTargetTexts).map(t => t.value)).toEqual(['60', '60', '60', '60', '60']);
  });
});

describe('target wording with per-site targets', () => {
  const g2 = goal('G2').definition;
  const varied = { ...g2, target: { kind: 'atLeast' as const, value: null }, siteTargets: g2.siteTargets!.map((t, i) => ({ ...t, target: { kind: 'atLeast' as const, value: 58 + i } })) };
  it('all sites the same reads like one target', () => {
    expect(formatTargetSummary(g2)).toBe('≥ 60%');
    expect(describeTargetSentence(g2)).toBe('At least 60% at every site');
    // G2's statement is unchanged by the new field.
    expect(buildGoalStatement(g2)).toBe('Increase Lunch participation to at least 60% in at least 80% of months during Aug 17, 2026 – May 28, 2027 at each site in Selected Elementary Sites');
  });
  it('different targets read as a range by site', () => {
    expect(formatTargetSummary(varied)).toBe('≥ 58–62% by site');
    expect(describeTargetSentence(varied)).toBe('At least 58–62%, by site');
    expect(listSiteTargets(varied).map(t => `${t.name} ${t.text}`)[0]).toBe('Lincoln Elementary ≥ 58%');
    expect(buildGoalStatement(varied)).toContain('to at least 58–62% by site in at least 80% of months');
  });
  it('a change to one site\'s target is listed for that site', () => {
    const changed = { ...varied, siteTargets: varied.siteTargets.map(t => (t.siteId === 3 ? { ...t, target: { kind: 'atLeast' as const, value: 57 } } : t)) };
    expect(getAnswerChanges(varied, changed)).toEqual([{ question: "What's the target?", field: 'Target (Monroe Elementary)', from: '≥ 60%', to: '≥ 57%' }]);
  });
  it('the per-site table helpers', () => {
    expect(getTargetDelta(57.2, 60, 'percent')).toBe('+2.8 pts');
    expect(getTargetDelta(940, 1000, 'dollars')).toBe('+$60 (+6.4%)');
    expect(getTargetDelta(null, 60, 'percent')).toBeNull();
    const rows = [
      { baseline: 61.8, target: { kind: 'atLeast' as const, value: 60 } },
      { baseline: 57.2, target: { kind: 'atLeast' as const, value: 59 } },
      { baseline: 58.4, target: { kind: 'atLeast' as const, value: 58 } },
    ];
    expect(getSiteTargetsStartHelper(rows, 'percent')).toBe('Sites start between 57.2% and 61.8%; 1 site starts below its target.');
  });
});

describe('clone and bulk update keep per-site targets', () => {
  it('a clone copies each site\'s target', () => {
    const { answers } = cloneAnswers(goal('G2'));
    expect(getSiteTargets(answers)?.length).toBe(5);
    expect(buildDefinition(answers)?.siteTargets?.every(t => t.target.kind !== 'range' && t.target.value === 60)).toBe(true);
  });
  it('bulk update applies the change to every site\'s target', () => {
    const change = { direction: 'increase' as const, method: 'points' as const, value: 1 };
    const [row] = buildBulkPreview([goal('G2')], change);
    expect(row.proposedSiteTargets?.map(t => (t.target.kind !== 'range' ? t.target.value : null))).toEqual([61, 61, 61, 61, 61]);
    expect(row.currentText).toBe('At least 60% at every site');
    expect(row.proposedText).toBe('At least 61% at every site');
    expect(row.change).toBe('+1 pt at each site');
    const updated = buildBulkUpdatedGoal(row, change, 'percent', '2026-12-10T09:00:00');
    expect(updated.definition.siteTargets?.[0].target).toEqual({ kind: 'atLeast', value: 61 });
    expect(updated.results.history[0].changes).toEqual([{ field: 'Target', from: 'At least 60% at every site', to: 'At least 61% at every site' }]);
  });
});
