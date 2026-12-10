import { beforeEach, describe, expect, it } from 'vitest';
import { MOCK_GOALS } from '../data/mockGoals';
import { bulkUpdateGoals, cancelGoal, getGoal, getVariantExamples, resetGoalsStore, STALE_PREVIEW_REASON } from '../goalsMockService';
import { getCardActions } from '../ui/goalCardView';
import { countGoalsByState, filterGoals, getGoalHealth, getGoalStatus, NO_GOAL_FILTERS, summarizeHealth, type HealthFilter } from '../ui/goalList';
import { buildClonedGoal } from '../setup/setupSave';
import {
  buildCloneRows,
  cloneAnswers,
  formatCloneSummary,
  getActivateAllMessage,
  getCloneBaselineText,
  getCloneDatesCell,
  getCloneRowStatus,
  summarizeCloneRows,
} from '../setup/setupClone';
import { getStatementHint, resolveDates, resolvePattern, setupReducer, createCloneSetupState, toStatementInput } from '../setup/setupState';
import { buildGoalStatement } from '../ui/goalStatement';
import { getSiteStartHelper } from '../setup/setupTarget';
import type { Goal } from '../types';
import {
  applyBulkChange,
  buildBulkPreview,
  buildBulkUpdatedGoal,
  describeBulkDifference,
  getBulkEligibility,
  getBulkMethods,
  getRevisionNote,
  groupByUnit,
  splitBulkSelection,
  validateBulkValue,
} from './bulkUpdate';
import { buildCancelledGoal, canCancel } from './goalCancel';

const goal = (id: string) => MOCK_GOALS.find(g => g.id === id) as Goal;
const NOW = '2026-12-09T10:15:00';
const sy2627 = MOCK_GOALS.filter(g => g.definition.schoolYear === 2026);

beforeEach(() => resetGoalsStore());

// ─── Clone (NXT-78518) ────────────────────────────────────────────────────────

describe('clone: what a copy carries over (§12.1)', () => {
  it('copies the definition and purpose, never results, Revised, history or cancellation', () => {
    const g8 = goal('G8'); // Active, Revised
    const { answers } = cloneAnswers(g8);
    const copy = buildClonedGoal(g8, answers, false, NOW);
    expect(copy.definition.kpi).toBe('Breakfast');
    expect(copy.definition.target).toEqual({ kind: 'atLeast', value: 29.5 });
    expect(copy.definition.sites.siteIds).toEqual(g8.definition.sites.siteIds);
    expect(copy.definition.scope).toBe('combined');
    expect(copy.definition.dates).toEqual(g8.definition.dates);
    expect(copy.definition.purpose).toBe(g8.definition.purpose);
    expect(copy.isRevised).toBe(false);
    expect(copy.originalDefinition).toBeNull();
    expect(copy.cancellation).toBeNull();
    expect(copy.state).toBe('draft');
    expect(copy.results.progress.variant).toBe('draft');
    expect(copy.clonedFromGoalId).toBe('G8');
    expect(copy.results.history).toHaveLength(1);
    expect(copy.results.history[0]).toMatchObject({ action: 'Cloned from', relatedGoalId: 'G8' });
  });
  it('a cancelled goal clones without its cancellation; activating adds Activated', () => {
    const copy = buildClonedGoal(goal('G13'), cloneAnswers(goal('G13')).answers, true, NOW);
    expect(copy.cancellation).toBeNull();
    expect(copy.state).toBe('active');
    expect(copy.results.history.map(h => h.action)).toEqual(['Activated', 'Cloned from']);
  });
  it('the baseline is suggested again, not copied', () => {
    const { answers } = cloneAnswers(goal('G4'));
    expect(answers.baselineSaved).toBeNull();
    expect(answers.baselinePeriod).toBe('lastYear');
  });
  it('same year: everything as it was, no review flags', () => {
    const c = cloneAnswers(goal('G8'));
    expect(c.reasons).toEqual([]);
    expect(c.review).toEqual({});
    expect(resolveDates(c.answers)).toMatchObject({ start: '2026-11-02', end: '2027-01-29' });
  });
});

describe('clone: dates across school years (§12.3)', () => {
  it('smart presets resolve again in the new year', () => {
    const c = cloneAnswers(goal('G4'), 2027); // First semester
    expect(resolveDates(c.answers)).toEqual({ smartDateLabel: 'First semester', start: '2027-08-16', end: '2027-12-17' });
    expect(c.reasons).toEqual([]);
    expect(c.review.target).toMatch(/SY 2027–28, so the baseline was suggested again/);
  });
  it('custom dates are cleared and need review', () => {
    const c = cloneAnswers(goal('G8'), 2027);
    expect(c.answers.customStart).toBeNull();
    expect(resolveDates(c.answers)).toBeNull();
    expect(c.reasons).toEqual(['Custom dates need review']);
    expect(c.review.dates).toMatch(/Choose dates in SY 2027–28/);
  });
  it('measurement windows and endpoints move with the year (52 weeks)', () => {
    const g1 = cloneAnswers(goal('G1'), 2027);
    expect(resolvePattern(g1.answers)).toEqual({ kind: 'final', timing: { kind: 'window', start: '2028-05-01', end: '2028-05-26' } });
    const g10 = cloneAnswers(goal('G10'), 2027);
    expect(resolvePattern(g10.answers)).toEqual({ kind: 'final', timing: { kind: 'endpoint', date: '2027-12-17' } });
    expect(g10.reasons).toEqual([]);
  });
  it('dates cell: destination first, then the preset and the source dates (Phase 10 review)', () => {
    const [row] = buildCloneRows([goal('G4')], 2027);
    expect(getCloneDatesCell(row)).toEqual({ dates: 'Aug 16 – Dec 17, 2027', detail: 'First semester · was Aug 17 – Dec 18, 2026' });
    const [same] = buildCloneRows([goal('G4')], 2026);
    expect(getCloneDatesCell(same)).toEqual({ dates: 'Aug 17 – Dec 18, 2026', detail: 'First semester' });
    const [custom] = buildCloneRows([goal('G8')], 2027);
    expect(getCloneDatesCell(custom)).toEqual({ dates: 'Choose new dates', detail: 'Custom · was Nov 2, 2026 – Jan 29, 2027' });
  });
});

describe('clone: batch rows (§12.2)', () => {
  it('Clone All SY 2026–27 → 2027–28: custom dates need review, G12 is incomplete, the rest are ready', () => {
    const rows = buildCloneRows(sy2627, 2027);
    const by = (id: string) => getCloneRowStatus(rows.find(r => r.source.id === id)!);
    expect(by('G8')).toEqual({ kind: 'review', reasons: ['Custom dates need review'] });
    expect(by('G12')).toEqual({ kind: 'incomplete', missing: ['Measurement pattern', 'Target'] });
    expect(by('G1')).toEqual({ kind: 'ready' });
    expect(by('G10')).toEqual({ kind: 'ready' });
    // G5 ("First grading period", not a preset here), G6, G7 and G17 also have custom dates.
    for (const id of ['G5', 'G6', 'G7', 'G17']) expect(by(id).kind).toBe('review');
    expect(summarizeCloneRows(rows)).toEqual({ ready: 8, review: 5, incomplete: 1 });
  });
  it('same year: only what was never set keeps a copy from being ready', () => {
    const rows = buildCloneRows(sy2627, 2026);
    expect(summarizeCloneRows(rows)).toEqual({ ready: 13, review: 0, incomplete: 1 });
  });
  it('deselected rows are left out of the counts; the summary and confirm text', () => {
    const rows = buildCloneRows(sy2627, 2027).map(r => (r.source.id === 'G7' ? { ...r, included: false } : r));
    const s = summarizeCloneRows(rows);
    expect(formatCloneSummary(s)).toBe('8 ready · 4 need review · 1 incomplete');
    expect(getActivateAllMessage(s)).toBe('Activate 8 ready goals. 5 will be saved as drafts to finish later.');
  });
  it('a reviewed row (reasons cleared) is ready once complete', () => {
    const [row] = buildCloneRows([goal('G8')], 2027);
    const fixed = { ...row, answers: { ...row.answers, customStart: '2027-11-01', customEnd: '2028-01-28' }, reasons: [] };
    expect(getCloneRowStatus(fixed)).toEqual({ kind: 'ready' });
  });
  it('next-year baselines use SY 2026–27 to date, or Unavailable', () => {
    const rows = buildCloneRows([goal('G1'), goal('G2'), goal('G10'), goal('G9')], 2027);
    expect(getCloneBaselineText(rows[0]).period).toBe('SY 2026–27 to date');
    expect(getCloneBaselineText(rows[1]).value).toMatch(/by site$/);
    expect(getCloneBaselineText(rows[2]).period).toBe('SY 2026–27 to date');
    // G9 is a final total: no same-length window in SY 2026–27 yet (Phase 10 review).
    expect(getCloneBaselineText(rows[3])).toEqual({ value: 'Unavailable', period: null });
  });
  it('same year: G9 suggests the same window last year ($47,320)', () => {
    const [row] = buildCloneRows([goal('G9')], 2026);
    expect(getCloneBaselineText(row)).toEqual({ value: '$47,320', period: 'same dates, SY 2025–26' });
  });
  it('statements of copies and new goals never say "per week every week"', () => {
    for (const g of MOCK_GOALS) {
      for (const year of [2026, 2027]) expect(buildGoalStatement(toStatementInput(cloneAnswers(g, year).answers))).not.toMatch(/per week every week/);
    }
    expect(buildGoalStatement(toStatementInput(cloneAnswers(goal('G17')).answers))).toContain('2,000 every week');
  });
  it('a clone opens at Review; changing the year in step 4 flags the baseline step', () => {
    const c = cloneAnswers(goal('G2'));
    const s = createCloneSetupState(goal('G2'), c.answers, c.review);
    expect(s.current).toBe('review');
    expect(s.review).toEqual({});
    const moved = setupReducer(s, { type: 'setSchoolYear', schoolYear: 2027 });
    expect(moved.review.target).toMatch(/school year changed/);
  });
});

// ─── Bulk Update (NXT-78519) ──────────────────────────────────────────────────

describe('bulk update: eligibility and groups (§13.1–13.2)', () => {
  it('Draft, Scheduled and Active with a single-value target only', () => {
    expect(getBulkEligibility(goal('G4'))).toEqual({ eligible: true });
    expect(getBulkEligibility(goal('G9'))).toEqual({ eligible: true });
    expect(getBulkEligibility(goal('G6'))).toEqual({ eligible: false, reason: "Completed goals can't be updated" });
    expect(getBulkEligibility(goal('G5'))).toEqual({ eligible: false, reason: "Completed goals can't be updated" });
    expect(getBulkEligibility(goal('G13'))).toEqual({ eligible: false, reason: "Cancelled goals can't be updated" });
    expect(getBulkEligibility(goal('G11'))).toEqual({ eligible: false, reason: 'Range targets must be edited individually' });
    expect(getBulkEligibility(goal('G12'))).toEqual({ eligible: false, reason: 'No target set yet' });
  });
  it('G1, G2, G4, G6, G11: two ineligible, then % (2) and $ (1)', () => {
    const { eligible, ineligible } = splitBulkSelection(['G1', 'G2', 'G4', 'G6', 'G11'].map(goal));
    expect(ineligible.map(x => x.goal.id)).toEqual(['G6', 'G11']);
    expect(groupByUnit(eligible).map(g => [g.group, g.goals.map(x => x.id)])).toEqual([
      ['percent', ['G1', 'G2']],
      ['dollars', ['G4']],
    ]);
  });
  it('methods by unit', () => {
    expect(getBulkMethods('percent').map(m => m.label)).toEqual(['percentage points']);
    expect(getBulkMethods('dollars').map(m => m.label)).toEqual(['dollar amount', 'percent of current target']);
    expect(getBulkMethods('count').map(m => m.label)).toEqual(['amount', 'percent of current target']);
  });
});

describe('bulk update: math and limits (§13.3–13.4)', () => {
  it('per unit and method, rounded as shown', () => {
    expect(applyBulkChange(30, 'percent', { direction: 'increase', method: 'points', value: 1 })).toBe(31);
    expect(applyBulkChange(29.5, 'percent', { direction: 'decrease', method: 'points', value: 0.5 })).toBe(29);
    expect(applyBulkChange(1000, 'dollars', { direction: 'increase', method: 'percent', value: 10 })).toBe(1100);
    expect(applyBulkChange(1000, 'dollars', { direction: 'decrease', method: 'amount', value: 50 })).toBe(950);
    expect(applyBulkChange(2000, 'count', { direction: 'increase', method: 'percent', value: 2.5 })).toBe(2050);
    expect(applyBulkChange(16, 'mplh', { direction: 'increase', method: 'percent', value: 3 })).toBe(16.48);
  });
  it('explicit change text', () => {
    expect(describeBulkDifference(30, 31, 'percent', 'points')).toBe('+1 pt');
    expect(describeBulkDifference(60, 58.5, 'percent', 'points')).toBe('−1.5 pts');
    expect(describeBulkDifference(1000, 1100, 'dollars', 'percent')).toBe('+$100 (+10%)');
    expect(describeBulkDifference(1000, 950, 'dollars', 'amount')).toBe('−$50');
  });
  it('value input: required, numeric, above 0', () => {
    expect(validateBulkValue('')).toBe('Enter an amount.');
    expect(validateBulkValue('abc')).toBe('Enter a number.');
    expect(validateBulkValue('0')).toBe('Enter a number greater than 0.');
    expect(validateBulkValue('10%')).toBeNull();
  });
  it('targets past a KPI limit are excluded with a reason; conditions stay', () => {
    const rows = buildBulkPreview([goal('G1'), goal('G2')], { direction: 'increase', method: 'points', value: 45 });
    expect(rows[0]).toMatchObject({ current: { kind: 'atLeast', value: 30 }, proposed: { kind: 'atLeast', value: 75 }, error: null });
    // G2 has per-site targets (all 60%): the change applies to each site, and the error names the site.
    expect(rows[1]).toMatchObject({ proposed: { kind: 'atLeast', value: 105 }, error: 'Lincoln Elementary: Would be 105%, above 100%' });
  });
  it('the revision note counts Scheduled and Active goals only', () => {
    const rows = buildBulkPreview([goal('G4'), goal('G9')], { direction: 'increase', method: 'percent', value: 10 });
    expect(getRevisionNote(rows)).toBe("2 active goals will be revised: their original commitments are kept, results are recalculated, and they'll show Revised.");
  });
  it('active goals are revised with Original vs Current; history has old → new and the method', () => {
    const [row] = buildBulkPreview([goal('G4')], { direction: 'increase', method: 'percent', value: 10 });
    const updated = buildBulkUpdatedGoal(row, { direction: 'increase', method: 'percent', value: 10 }, 'dollars', NOW);
    expect(updated.definition.target).toEqual({ kind: 'atLeast', value: 1100 });
    expect(updated.isRevised).toBe(true);
    expect(updated.originalDefinition?.target).toEqual({ kind: 'atLeast', value: 1000 });
    expect(updated.results.history[0]).toMatchObject({
      action: 'Bulk updated',
      changes: [{ field: 'Target', from: 'At least $1,000 per week', to: 'At least $1,100 per week' }],
    });
    expect(updated.results.history[0].note).toMatch(/^Increase by 10% of the current target\./);
  });
  it('saves each goal; a simulated failure fails one with the stale-preview reason', async () => {
    const [row1, row2] = buildBulkPreview([goal('G1'), goal('G4')].map(g => g), { direction: 'increase', method: 'points', value: 1 });
    const change = { direction: 'increase' as const, method: 'points' as const, value: 1 };
    const updates = [row1, row2].map(r => ({ before: r.goal, after: buildBulkUpdatedGoal(r, change, 'percent', NOW) }));
    const results = await bulkUpdateGoals(updates, { delayMs: 0, simulateFailure: true });
    expect(results.map(r => r.ok)).toEqual([true, false]);
    expect(results[1]).toMatchObject({ ok: false, reason: STALE_PREVIEW_REASON });
    expect((await getGoal('G1', { delayMs: 0 }))?.definition.target).toEqual({ kind: 'atLeast', value: 31 });
    expect((await getGoal('G4', { delayMs: 0 }))?.definition.target).toEqual({ kind: 'atLeast', value: 1000 });
  });
});

// ─── Cancel (NXT-78520) ───────────────────────────────────────────────────────

describe('cancel (§8.4)', () => {
  it('Draft, Scheduled and Active only', () => {
    expect(['G4', 'G9', 'G12'].every(id => canCancel(goal(id)))).toBe(true);
    expect(['G6', 'G13'].some(id => canCancel(goal(id)))).toBe(false);
  });
  it('state, date, reason and a Cancelled history entry with the previous state', () => {
    const c = buildCancelledGoal(goal('G4'), '  Grab-and-go line closed.  ', NOW);
    expect(c.state).toBe('cancelled');
    expect(c.cancellation).toEqual({ cancelledOn: '2026-12-09', cancelledBy: 'Demo Admin', reason: 'Grab-and-go line closed.' });
    expect(c.results.history[0]).toMatchObject({ action: 'Cancelled', changes: [{ field: 'Status', from: 'Active', to: 'Cancelled' }], note: 'Grab-and-go line closed.' });
    // Results so far stay; nothing unfinished is evaluated any more.
    expect(c.results.intervals?.some(i => i.result === 'pending' || i.result === 'inProgress')).toBe(false);
    expect(c.results.intervals?.filter(i => i.result === 'met')).toHaveLength(13);
  });
  it('is idempotent: cancelling twice adds one history entry', async () => {
    const first = await cancelGoal('G4', 'Reason', NOW, { delayMs: 0 });
    const second = await cancelGoal('G4', 'Reason', NOW, { delayMs: 0 });
    expect(second.results.history.filter(h => h.action === 'Cancelled')).toHaveLength(1);
    expect(second).toEqual(first);
    expect(buildCancelledGoal(first, 'Again', NOW)).toBe(first);
  });
  it('an empty reason is saved as no reason', () => {
    expect(buildCancelledGoal(goal('G9'), '   ', NOW).cancellation?.reason).toBeNull();
  });
});

// ─── Evaluating goals (Phase 10 review) ───────────────────────────────────────

describe('goals activated after they ended', () => {
  const ended = getVariantExamples().find(g => g.id === 'NEW-ENDED') as Goal;
  it('count under Evaluating, not Active, and filter and sort as Evaluating', () => {
    const goals = [goal('G4'), ended];
    expect(getGoalStatus(ended)).toBe('evaluating');
    expect(countGoalsByState(goals).map(c => `${c.label} ${c.count}`)).toEqual(['Active 1', 'Evaluating 1']);
    expect(filterGoals(goals, { ...NO_GOAL_FILTERS, statuses: ['evaluating'] }).map(g => g.id)).toEqual(['NEW-ENDED']);
    expect(filterGoals(goals, { ...NO_GOAL_FILTERS, statuses: ['active'] }).map(g => g.id)).toEqual(['G4']);
  });
  it('offer Clone only (no Edit, no Cancel)', () => {
    expect(getCardActions(ended)).toEqual(['view', 'clone']);
    expect(getCardActions(goal('G4'))).toEqual(['view', 'edit', 'clone', 'cancel']);
  });
});

// ─── How running goals are doing (Summary card, Phase 10 review) ──────────────

describe('health summary', () => {
  it('only running goals (Active, Scheduled) carry a health; the rest have none', () => {
    for (const g of MOCK_GOALS) {
      const running = g.state === 'active' || g.state === 'scheduled';
      expect(g.results.health !== null, g.id).toBe(running);
    }
  });
  it('SY 2026–27 today: 3 meeting, 3 not meeting, 1 can no longer succeed, 2 not measured yet; 4 need attention', () => {
    const s = summarizeHealth(sy2627);
    expect(s).toEqual({ running: 9, counts: { meeting: 3, notMeeting: 3, cannotSucceed: 1, notMeasured: 2 }, needsAttention: 4 });
    const ids = (health: HealthFilter) => filterGoals(sy2627, { ...NO_GOAL_FILTERS, health }).map(g => g.id).sort();
    expect(ids('meeting')).toEqual(['G11', 'G17', 'G4']);
    expect(ids('needsAttention')).toEqual(['G10', 'G2', 'G3', 'G8']);
    expect(ids('notMeasured')).toEqual(['G1', 'G9']);
  });
  it('counts follow the KPI and Sites filters', () => {
    expect(summarizeHealth(filterGoals(sy2627, { ...NO_GOAL_FILTERS, kpis: ['Lunch'] })).counts).toEqual({ meeting: 0, notMeeting: 1, cannotSucceed: 1, notMeasured: 1 });
  });
  it('new goals start Not measured yet; evaluating and cancelled goals leave the summary', () => {
    const { answers } = cloneAnswers(goal('G4'));
    expect(buildClonedGoal(goal('G4'), answers, true, NOW).results.health).toBe('notMeasured');
    expect(buildClonedGoal(goal('G4'), answers, false, NOW).results.health).toBeNull();
    const ended = getVariantExamples().find(g => g.id === 'NEW-ENDED') as Goal;
    expect(getGoalHealth(ended)).toBeNull();
    expect(buildCancelledGoal(goal('G4'), '', NOW).results.health).toBeNull();
  });
});

// ─── Setup fixes (Phase 9 review) ─────────────────────────────────────────────

describe('setup fixes', () => {
  it('the statement hint points past the current step, or hides', () => {
    const { answers } = cloneAnswers(goal('G4'));
    const noPurpose = { ...answers, purpose: '' };
    expect(getStatementHint(noPurpose, 'requirement')).toBe('…add why it matters next');
    expect(getStatementHint(noPurpose, 'review')).toBeNull();
  });
  it('individual goals: where the sites start against the target', () => {
    const values = [61.8, 60.9, 57.2, 63.1, 58.4];
    expect(getSiteStartHelper(values, { kind: 'atLeast', value: 60 }, 'percent')).toBe('Sites start between 57.2% and 63.1%; 2 sites start below 60%.');
    expect(getSiteStartHelper(values, { kind: 'atLeast', value: 50 }, 'percent')).toBe('Sites start between 57.2% and 63.1%; none start below 50%.');
    expect(getSiteStartHelper(values, null, 'percent')).toBe('Sites start between 57.2% and 63.1%.');
  });
});
