import { describe, expect, it } from 'vitest';
import { QUESTION_DEFS } from './questions';
import {
  applyConfiguration,
  approveChecklist,
  attentionReasons,
  availableDistricts,
  cancelRecord,
  districtUnavailableReason,
  withImplementationFlags,
  closeRecord,
  completeConfiguration,
  completeDataExchange,
  completeManualTask,
  completeOnboarding,
  createRecord,
  editRecord,
  recordDxRun,
  returnChecklist,
  saveChecklist,
  saveDxConfig,
  submitChecklist,
  verifyDxItem,
  completionBlockers,
  type Ctx,
  type Outcome,
} from './lifecycle';
import type { Answers, District, Implementer, OnboardingRecord } from './types';
import { awaitingAnswers, checklistCounts, checklistStatus, isItemEditable } from './checklist';
import { approveItems, requestHelp, resolveHelp, returnItems, submitItems } from './lifecycle';
import { workRow } from './workload';

const ctx = (now = '2026-12-01T12:00:00.000Z'): Ctx => ({ actor: 'Tester', now });
const district: District = { id: 'd1', name: 'Test ISD', sites: ['North HS', 'South ES'], licensedModules: ['pos'], licenseInfoAvailable: true, implementationComplete: false, isDemoDistrict: false };
const implementer: Implementer = { id: 'i1', name: 'Imp One' };

function must(o: Outcome): OnboardingRecord {
  if (!o.ok) throw new Error(o.error);
  return o.record;
}

function newRecord(modules: Array<'eligibility' | 'familyhub' | 'pos'> = ['familyhub']) {
  return must(createRecord({ district, implementer, moduleIds: modules, dueDate: '2026-12-15' }, [], QUESTION_DEFS, ctx()));
}

const FH_ANSWERS: Answers = {
  'GO-02': '2027-01-10',
  'FH-01': true,
  'FH-02': false,
  'FH-03': true,
  'FH-04': false,
  'FH-05': true,
  'FH-06': true,
  'FH-07': 'finance@test.org',
};

function approved(): OnboardingRecord {
  let r = newRecord();
  r = must(submitChecklist(r, FH_ANSWERS, QUESTION_DEFS, ctx()));
  return must(approveChecklist(r, QUESTION_DEFS, district.sites, ctx()));
}

describe('create', () => {
  it('creates a Draft record with a generated checklist and an audit trail', () => {
    const o = createRecord({ district, implementer, moduleIds: ['familyhub'], dueDate: '2026-12-15' }, [], QUESTION_DEFS, ctx());
    expect(o.ok && o.record.status).toBe('Draft');
    expect(o.ok && o.record.checklist.items.length).toBeGreaterThan(0);
    expect(o.ok && o.events.some((e) => e.action === 'Created')).toBe(true);
  });
  it('blocks a second open record for the same district but allows one after Cancelled', () => {
    const r = newRecord();
    expect(createRecord({ district, implementer, moduleIds: ['pos'], dueDate: '2026-12-15' }, [r], QUESTION_DEFS, ctx()).ok).toBe(false);
    const cancelled = must(cancelRecord(r, 'No longer needed', ctx()));
    expect(createRecord({ district, implementer, moduleIds: ['pos'], dueDate: '2026-12-15' }, [cancelled], QUESTION_DEFS, ctx()).ok).toBe(true);
  });
  it('one onboarding per district: Completed and Closed keep the district out; only Cancelled frees it', () => {
    const base = newRecord();
    for (const status of ['Draft', 'Active', 'Completed', 'Closed'] as const) {
      const r = { ...base, status };
      expect(districtUnavailableReason(district, [r])).toContain('already has an onboarding');
      expect(availableDistricts([district], [r])).toEqual([]);
      expect(createRecord({ district, implementer, moduleIds: ['pos'], dueDate: '2026-12-15' }, [r], QUESTION_DEFS, ctx()).ok).toBe(false);
    }
    const cancelled = { ...base, status: 'Cancelled' as const };
    expect(districtUnavailableReason(district, [cancelled])).toBeNull();
    expect(availableDistricts([district], [cancelled])).toEqual([district]);
  });
  it('excludes districts already marked Implementation complete, even with no onboarding record', () => {
    const live: District = { ...district, id: 'd-live', name: 'Live ISD', implementationComplete: true };
    expect(districtUnavailableReason(live, [])).toContain('Implementation complete');
    expect(availableDistricts([district, live], [])).toEqual([district]);
    const demo: District = { ...district, id: 'd-demo', name: 'Demo ISD', isDemoDistrict: true };
    expect(districtUnavailableReason(demo, [])).toContain('demo district');
    expect(availableDistricts([district, demo], [])).toEqual([district]);
    expect(createRecord({ district: live, implementer, moduleIds: ['pos'], dueDate: '2026-12-15' }, [], QUESTION_DEFS, ctx()).ok).toBe(false);
  });
  it('requires a district, implementer, a module and a due date', () => {
    expect(createRecord({ district, implementer, moduleIds: [], dueDate: '2026-12-15' }, [], QUESTION_DEFS, ctx()).ok).toBe(false);
    expect(createRecord({ district, implementer, moduleIds: ['pos'], dueDate: '' }, [], QUESTION_DEFS, ctx()).ok).toBe(false);
  });
});

describe('edit and cancel', () => {
  it('syncs the checklist on module changes and keeps answers', () => {
    let r = newRecord(['familyhub', 'pos']);
    r = must(saveChecklist(r, { 'POS-01': 'Serving' }, ctx()));
    const e = must(editRecord(r, { moduleIds: ['familyhub'] }, QUESTION_DEFS, ctx()));
    expect(e.checklist.answers['POS-01']).toBe('Serving');
    expect(e.checklist.items.find((i) => i.questionId === 'POS-01')?.retired).toBe(true);
  });
  it('flags a checklist with approved answers for re-review and reapplies nothing', () => {
    const r = approved();
    const opsBefore = JSON.stringify(r.fulfillment.ops);
    const approvedBefore = r.checklist.items.filter((i) => i.status === 'Approved').map((i) => [i.questionId, i.approvedValue]);
    const e = must(editRecord(r, { moduleIds: ['familyhub', 'pos'] }, QUESTION_DEFS, ctx()));
    expect(e.checklist.needsReReview).toBe(true);
    expect(e.checklist.items.filter((i) => i.status === 'Approved').map((i) => [i.questionId, i.approvedValue])).toEqual(approvedBefore);
    expect(JSON.stringify(e.fulfillment.ops)).toBe(opsBefore);
  });
  it('requires a reason to cancel and refuses to cancel Closed records', () => {
    const r = newRecord();
    expect(cancelRecord(r, '  ', ctx()).ok).toBe(false);
    expect(cancelRecord({ ...r, status: 'Closed' }, 'x', ctx()).ok).toBe(false);
  });
});

describe('checklist workflow', () => {
  it('activates a Draft record on first save', () => {
    const r = must(saveChecklist(newRecord(), { 'GO-02': '2027-01-10' }, ctx()));
    expect(r.status).toBe('Active');
  });
  it('rejects an invalid submission and returns the validation', () => {
    const o = submitChecklist(newRecord(), { 'FH-01': true }, QUESTION_DEFS, ctx());
    expect(o.ok).toBe(false);
    expect(!o.ok && o.validation?.firstInvalidId).toBe('GO-02');
  });
  it('runs submit -> return -> resubmit -> approve for the whole checklist and enforces transitions', () => {
    let r = must(submitChecklist(newRecord(), FH_ANSWERS, QUESTION_DEFS, ctx()));
    expect(checklistCounts(r).pending).toBe(checklistCounts(r).total);
    expect(saveChecklist(r, FH_ANSWERS, ctx()).ok).toBe(false); // every answer is locked after submit
    expect(returnChecklist(r, '', ctx()).ok).toBe(false);
    r = must(returnChecklist(r, 'Please confirm the finance email', ctx()));
    expect(checklistCounts(r).returned).toBe(checklistCounts(r).total);
    expect(approveChecklist(r, QUESTION_DEFS, district.sites, ctx()).ok).toBe(false); // nothing is pending, so nothing to approve
    r = must(submitChecklist(r, FH_ANSWERS, QUESTION_DEFS, ctx()));
    r = must(approveChecklist(r, QUESTION_DEFS, district.sites, ctx()));
    expect(checklistStatus(r)).toBe('Completed');
    expect(r.checklist.items.filter((i) => i.status === 'Approved').every((i) => i.approvedValue !== null && i.approvedBy === 'Tester')).toBe(true);
  });
  it('blocks every workflow action on a Cancelled parent', () => {
    const r = must(cancelRecord(newRecord(), 'done', ctx()));
    expect(saveChecklist(r, {}, ctx()).ok).toBe(false);
    expect(submitChecklist(r, FH_ANSWERS, QUESTION_DEFS, ctx()).ok).toBe(false);
  });
  it('writes mock notification events, never real ones', () => {
    const r = must(submitChecklist(newRecord(), FH_ANSWERS, QUESTION_DEFS, ctx()));
    const o = returnChecklist(r, 'fix', ctx());
    expect(o.ok && o.events.some((e) => e.action === 'Notification (mock)')).toBe(true);
  });
});

describe('fulfillment', () => {
  it('does not apply anything on approval; Apply is a separate step', () => {
    const r = approved();
    expect(r.fulfillment.ops.every((o) => o.status === 'Pending' && o.attempts === 0)).toBe(true);
  });
  it('keeps FH-04 (a System Setting) out of the FamilyHub group and flags the GO-02 stub', () => {
    const r = approved();
    expect(r.fulfillment.ops.find((o) => o.questionIds.includes('FH-04'))?.group).toBe('SystemSettings');
    expect(r.fulfillment.ops.find((o) => o.questionIds.includes('GO-02'))?.flag).toMatch(/Stub/);
  });
  it('preserves successes on partial failure and retries only the failed operation', () => {
    const r = approved();
    const failId = r.fulfillment.ops[0].id;
    const a = must(applyConfiguration(r, [failId], ctx()));
    expect(a.fulfillment.ops.find((o) => o.id === failId)?.status).toBe('Failed');
    const okCount = a.fulfillment.ops.filter((o) => o.status === 'Completed').length;
    expect(okCount).toBe(r.fulfillment.ops.length - 1);
    const attemptsBefore = a.fulfillment.ops.filter((o) => o.status === 'Completed').map((o) => o.attempts);
    const b = must(applyConfiguration(a, [], ctx(), true));
    expect(b.fulfillment.ops.every((o) => o.status === 'Completed')).toBe(true);
    expect(b.fulfillment.ops.filter((o) => attemptsBefore.length && o.id !== failId).every((o) => o.attempts === 1)).toBe(true);
  });
  it('blocks Complete Configuration while anything is Failed or Pending', () => {
    const r = approved();
    expect(completeConfiguration(r, ctx()).ok).toBe(false);
    const a = must(applyConfiguration(r, [r.fulfillment.ops[0].id], ctx()));
    expect(completeConfiguration(a, ctx()).ok).toBe(false);
  });
  it('coalesces shared writes and honors Yes-only rules', () => {
    let r = newRecord(['pos']);
    const answers: Answers = {
      'GO-03': '2027-02-01',
      'POS-01': 'Serving',
      'POS-02': 'AF',
      'POS-03': 90,
      'POS-05': false,
      'POS-07': true,
      'POS-08': false,
      'POS-10': false,
      'POS-12': false,
      'POS-13': false,
      'POS-14': ['SBP'],
      'POS-16': true,
      'POS-17': 25,
      'POS-18': false,
      'POS-19': { kind: 'unlimited' },
      'POS-20': { kind: 'amount', amount: 5 },
      'POS-21': { kind: 'unlimited' },
      'POS-22': { kind: 'unlimited' },
      'POS-23': false,
      'POS-25': true,
      'FH-04': true,
    };
    r = must(submitChecklist(r, answers, QUESTION_DEFS, ctx()));
    r = must(approveChecklist(r, QUESTION_DEFS, district.sites, ctx()));
    const ops = r.fulfillment.ops;
    expect(ops.filter((o) => o.key === 'MAXAMTRC')).toHaveLength(1);
    expect(ops.find((o) => o.key === 'MAXAMTRC')?.value).toBe(25);
    expect(ops.some((o) => o.key === 'BABECL')).toBe(false); // POS-23 = No -> no write
    expect(ops.some((o) => o.questionIds.includes('POS-13'))).toBe(false); // Yes-only
    expect(ops.filter((o) => o.questionIds.includes('POS-05'))).toHaveLength(district.sites.length); // per site
    const tasks = r.fulfillment.manualTasks.map((t) => t.questionId);
    expect(tasks).toContain('POS-25');
    expect(tasks).not.toContain('POS-12');
    expect(tasks).toContain('POS-14');
    const al = ops.find((o) => o.key === 'CHARGE_LIMIT:student:alacarte');
    expect(al?.value).toEqual({ Free: 5, Reduced: 5, Paid: 5 });
  });
});

describe('Data Exchange verification (mock)', () => {
  it('does not treat created as Configured, and needs successful evidence to verify', () => {
    let r = newRecord();
    const id = r.dataExchange.items[0].id;
    expect(r.dataExchange.items[0].configStatus).toBe('Pending');
    expect(verifyDxItem(r, id, ctx()).ok).toBe(false);
    r = must(saveDxConfig(r, id, ctx()));
    expect(verifyDxItem(r, id, ctx()).ok).toBe(false); // no run yet
    r = must(recordDxRun(r, id, 'Failed', ctx()));
    expect(verifyDxItem(r, id, ctx()).ok).toBe(false);
    r = must(recordDxRun(r, id, 'Success', ctx('2026-12-01T13:00:00.000Z')));
    r = must(verifyDxItem(r, id, ctx('2026-12-01T14:00:00.000Z')));
    expect(r.dataExchange.items[0].verifyStatus).toBe('Verified');
  });
  it('goes stale after a configuration change or a later failed run', () => {
    let r = newRecord();
    const id = r.dataExchange.items[0].id;
    r = must(saveDxConfig(r, id, ctx()));
    r = must(recordDxRun(r, id, 'Success', ctx()));
    r = must(verifyDxItem(r, id, ctx()));
    const changed = must(saveDxConfig(r, id, ctx())); // saved again: revision bump
    expect(attentionReasons(changed, '2026-12-02T00:00:00.000Z').join()).toMatch(/out of date/);
    const failedLater = must(recordDxRun(r, id, 'Failed', ctx('2026-12-02T00:00:00.000Z')));
    expect(attentionReasons(failedLater, '2026-12-02T01:00:00.000Z').join()).toMatch(/out of date|failed/);
  });
});

describe('completion and close', () => {
  function fullyDone(): OnboardingRecord {
    let r = approved();
    r = must(applyConfiguration(r, [], ctx()));
    for (const t of r.fulfillment.manualTasks) r = must(completeManualTask(r, t.id, ctx()));
    r = must(completeConfiguration(r, ctx()));
    for (const i of r.dataExchange.items) {
      r = must(saveDxConfig(r, i.id, ctx()));
      r = must(recordDxRun(r, i.id, 'Success', ctx()));
      r = must(verifyDxItem(r, i.id, ctx()));
    }
    return must(completeDataExchange(r, ctx()));
  }
  it('marks the district Implementation complete only when the user asks', () => {
    const marked = (o: Outcome) => o.ok && o.events.some((e) => e.action === 'District marked Implementation complete');
    expect(marked(completeOnboarding(fullyDone(), ctx()))).toBe(false);
    expect(marked(completeOnboarding(fullyDone(), ctx(), { markImplementationComplete: false }))).toBe(false);
    expect(marked(completeOnboarding(fullyDone(), ctx(), { markImplementationComplete: true }))).toBe(true);
    expect(withImplementationFlags([district], { [district.id]: '2026-12-09' })[0].implementationComplete).toBe(true);
    expect(withImplementationFlags([district], {})[0].implementationComplete).toBe(false);
  });
  it('blocks Complete until every phase is done, then allows Complete and Close only in order', () => {
    expect(completeOnboarding(approved(), ctx()).ok).toBe(false);
    expect(completionBlockers(approved()).length).toBeGreaterThan(0);
    const r = fullyDone();
    expect(closeRecord(r, ctx()).ok).toBe(false); // not Completed yet
    const c = must(completeOnboarding(r, ctx()));
    expect(c.status).toBe('Completed');
    const closed = must(closeRecord(c, ctx()));
    expect(closed.status).toBe('Closed');
    expect(cancelRecord(closed, 'x', ctx()).ok).toBe(false);
    expect(editRecord(closed, { dueDate: '2027-01-01' }, QUESTION_DEFS, ctx()).ok).toBe(false);
  });
});

describe('needs attention', () => {
  it('flags overdue checklists, but not once submitted', () => {
    const r = newRecord();
    expect(attentionReasons(r, '2026-12-20T00:00:00.000Z').join()).toMatch(/due date passed/);
    const submitted = must(submitChecklist(r, FH_ANSWERS, QUESTION_DEFS, ctx()));
    expect(attentionReasons(submitted, '2026-12-20T00:00:00.000Z').join()).not.toMatch(/due date passed/);
  });
  it('flags 14 days without activity as a secondary rule and ignores closed or cancelled records', () => {
    const r = newRecord();
    expect(attentionReasons(r, '2026-12-14T12:00:00.000Z').join()).toMatch(/No activity for 13|^$/);
    expect(attentionReasons(r, '2026-12-16T12:00:00.000Z').join()).toMatch(/No activity for 15/);
    expect(attentionReasons({ ...r, status: 'Cancelled' }, '2027-06-01T00:00:00.000Z')).toEqual([]);
  });
});

// ---- Review is per answer (product owner decision) -------------------------------------------------------
describe('review is per answer', () => {
  const POS: Answers = {
    'GO-03': '2027-02-01', 'POS-01': 'Serving', 'POS-02': 'AF', 'POS-03': 90, 'POS-05': false, 'POS-07': true, 'POS-08': false, 'POS-10': false,
    'POS-12': false, 'POS-13': false, 'POS-14': ['SBP'], 'POS-16': true, 'POS-17': 25, 'POS-18': false,
    'POS-19': { kind: 'unlimited' }, 'POS-20': { kind: 'unlimited' }, 'POS-21': { kind: 'unlimited' }, 'POS-22': { kind: 'unlimited' },
    'POS-23': false, 'POS-25': false, 'FH-04': true,
  };
  const approve = (r: OnboardingRecord, ids: string[]) => must(approveItems(r, ids, QUESTION_DEFS, district.sites, ctx()));
  const submit = (r: OnboardingRecord, ids: string[], answers: Answers = POS) => must(submitItems(r, ids, answers, QUESTION_DEFS, ctx()));
  const item = (r: OnboardingRecord, id: string) => r.checklist.items.find((i) => i.questionId === id)!;

  it('submits and approves some answers while the rest stay untouched', () => {
    let r = newRecord(['pos']);
    r = submit(r, ['POS-01', 'POS-18', 'POS-07']);
    expect(item(r, 'POS-01').status).toBe('Pending Review');
    expect(item(r, 'POS-02').status).toBe('Draft'); // answered and saved, but never submitted
    expect(item(r, 'POS-19').status).toBe('Draft');
    r = approve(r, ['POS-01', 'POS-18']);
    expect(item(r, 'POS-01').status).toBe('Approved');
    expect(item(r, 'POS-07').status).toBe('Pending Review'); // still waiting for the reviewer
    expect(checklistStatus(r)).toBe('In Progress');
    expect(checklistCounts(r)).toMatchObject({ approved: 2, pending: 1 });
  });

  it('queues settings only for the approved answers', () => {
    let r = newRecord(['pos']);
    r = submit(r, ['POS-01', 'POS-18', 'POS-07']);
    expect(r.fulfillment.ops).toHaveLength(0); // submitting queues nothing
    r = approve(r, ['POS-18']);
    expect(r.fulfillment.ops.map((o) => o.questionIds[0])).toEqual(['POS-18']);
    r = approve(r, ['POS-01']);
    expect(r.fulfillment.ops.map((o) => o.questionIds[0]).sort()).toEqual(['POS-01', 'POS-18']);
  });

  it('applies only the selected approved answers', () => {
    let r = newRecord(['pos']);
    r = approve(submit(r, ['POS-01', 'POS-18']), ['POS-01', 'POS-18']);
    r = must(applyConfiguration(r, [], ctx(), false, ['POS-18']));
    expect(r.fulfillment.ops.find((o) => o.questionIds.includes('POS-18'))?.status).toBe('Completed');
    expect(r.fulfillment.ops.find((o) => o.questionIds.includes('POS-01'))?.status).toBe('Pending');
  });

  it('waits for both halves of a shared setting before queuing it (MAXAMTRC: POS-16 Yes needs the POS-17 amount)', () => {
    let r = newRecord(['pos']);
    r = approve(submit(r, ['POS-16', 'POS-17']), ['POS-16']);
    expect(r.fulfillment.ops.some((o) => o.key === 'MAXAMTRC')).toBe(false); // amount not approved yet
    r = approve(r, ['POS-17']);
    expect(r.fulfillment.ops.find((o) => o.key === 'MAXAMTRC')?.value).toBe(25);
  });

  it('returns single answers with their own reason and lets them be corrected and resubmitted', () => {
    let r = newRecord(['pos']);
    r = submit(r, ['POS-01', 'POS-18']);
    expect(returnItems(r, ['POS-01'], ' ', ctx()).ok).toBe(false);
    r = must(returnItems(r, ['POS-01'], 'Check the claiming site', ctx()));
    expect(item(r, 'POS-01')).toMatchObject({ status: 'Returned for Correction', returnReason: 'Check the claiming site' });
    expect(item(r, 'POS-18').status).toBe('Pending Review'); // untouched
    expect(isItemEditable(item(r, 'POS-01'))).toBe(true);
    r = submit(r, ['POS-01'], { ...POS, 'POS-01': 'Enrollment' });
    expect(item(r, 'POS-01').status).toBe('Pending Review');
    expect(r.checklist.answers['POS-01']).toBe('Enrollment');
  });

  it('locks submitted and approved answers but not drafts, and keeps locked values on save', () => {
    let r = newRecord(['pos']);
    r = submit(r, ['POS-01']);
    expect(isItemEditable(item(r, 'POS-01'))).toBe(false);
    r = must(saveChecklist(r, { ...POS, 'POS-01': 'Enrollment', 'POS-18': true }, ctx()));
    expect(r.checklist.answers['POS-01']).toBe('Serving'); // locked: change ignored
    expect(r.checklist.answers['POS-18']).toBe(true);
    expect(item(r, 'POS-18').status).toBe('Draft');
  });

  it('lets Customer Support enter an answer and send it straight through with Submit & approve', () => {
    const r = must(submitItems(newRecord(['pos']), ['POS-18'], POS, QUESTION_DEFS, ctx(), { approve: true, sites: district.sites }));
    expect(item(r, 'POS-18')).toMatchObject({ status: 'Approved', submittedBy: 'Tester', approvedBy: 'Tester' });
    expect(r.fulfillment.ops.map((o) => o.questionIds[0])).toEqual(['POS-18']);
  });

  it('skips missing or invalid answers, submits the rest, and reports what needs attention', () => {
    const o = submitItems(newRecord(['pos']), ['POS-01', 'POS-03', 'POS-02'], { 'POS-01': 'Serving', 'POS-02': 'AF', 'POS-03': 150 }, QUESTION_DEFS, ctx());
    expect(o.ok && o.validation?.errors['POS-03']).toMatch(/0 to 100/);
    expect(o.ok && item(o.record, 'POS-01').status).toBe('Pending Review');
    expect(o.ok && item(o.record, 'POS-03').status).toBe('Draft');
    expect(submitItems(newRecord(['pos']), ['POS-01'], {}, QUESTION_DEFS, ctx()).ok).toBe(false); // nothing answered
  });

  it('rolls the checklist up to just Not Started, In Progress or Completed', () => {
    let r = newRecord(['familyhub']);
    expect(checklistStatus(r)).toBe('Not Started');
    r = must(saveChecklist(r, { 'FH-01': true }, ctx()));
    expect(checklistStatus(r)).toBe('In Progress');
    const sent = must(submitChecklist(newRecord(['familyhub']), FH_ANSWERS, QUESTION_DEFS, ctx()));
    expect(checklistStatus(sent)).toBe('In Progress'); // submitted is not completed: nothing is approved yet
    const done = must(approveChecklist(sent, QUESTION_DEFS, district.sites, ctx()));
    expect(checklistStatus(done)).toBe('Completed');
  });

  it('counts the customer due date only while answers are still missing, returned or in draft', () => {
    const base = newRecord(['familyhub']);
    expect(attentionReasons(base, '2026-12-20T00:00:00.000Z').join()).toMatch(/due date passed/);
    const sent = must(submitChecklist(base, FH_ANSWERS, QUESTION_DEFS, ctx()));
    expect(attentionReasons(sent, '2026-12-20T00:00:00.000Z').join()).not.toMatch(/due date passed/);
  });
});

describe('help requests (SME review, 2026-12-09)', () => {
  it('records a note, emails the Lead Implementer only when asked, and is not a status change', () => {
    const r = newRecord();
    const quiet = requestHelp(r, 'FH-07', { emailLead: false }, ctx());
    expect(quiet.ok && quiet.events.map((e) => e.action)).toEqual(['Help requested']);
    const o = requestHelp(r, 'FH-07', { note: 'Which finance contact?', emailLead: true }, ctx());
    if (!o.ok) throw new Error(o.error);
    expect(o.events.map((e) => e.action)).toEqual(['Help requested', 'Notification (mock)']);
    const item = o.record.checklist.items.find((i) => i.questionId === 'FH-07')!;
    expect(item.help).toMatchObject({ open: true, note: 'Which finance contact?', emailedLead: true });
    expect(item.status).toBe('Not Answered');
    expect(checklistCounts(o.record).help).toBe(1);
    expect(workRow(o.record, '2026-12-01T12:00:00.000Z').helpRequested).toBe(1);
  });
  it('is not allowed on an approved answer', () => {
    expect(requestHelp(approved(), 'FH-07', { emailLead: false }, ctx()).ok).toBe(false);
  });
  it('an answer waiting on our help does not keep the district past due', () => {
    const { 'FH-07': _omit, ...rest } = FH_ANSWERS;
    void _omit;
    let r = must(submitItems(newRecord(), Object.keys(rest), rest, QUESTION_DEFS, ctx()));
    expect(awaitingAnswers(r)).toBe(true);
    r = must(requestHelp(r, 'FH-07', { emailLead: false }, ctx()));
    expect(awaitingAnswers(r)).toBe(false);
  });
  it('closes when the answer is submitted, or when Customer Support resolves it with an optional reply', () => {
    let r = must(requestHelp(newRecord(), 'FH-07', { emailLead: false }, ctx()));
    const submitted = submitItems(r, ['FH-07'], { 'FH-07': 'a@b.org' }, QUESTION_DEFS, ctx());
    if (!submitted.ok) throw new Error(submitted.error);
    expect(submitted.record.checklist.items.find((i) => i.questionId === 'FH-07')!.help!.open).toBe(false);
    expect(submitted.events.some((e) => e.action === 'Help request closed')).toBe(true);

    r = must(requestHelp(newRecord(), 'FH-07', { emailLead: false }, ctx()));
    r = must(resolveHelp(r, 'FH-07', 'Use the business office address.', ctx()));
    expect(r.checklist.items.find((i) => i.questionId === 'FH-07')!.help).toMatchObject({ open: false, reply: 'Use the business office address.' });
    expect(resolveHelp(r, 'FH-07', '', ctx()).ok).toBe(false);
  });
});
