// Seed data: a handful of onboarding records in different states, built by running the real domain rules
// so the demo list is never empty and every state is reachable. Timestamps are relative to "now".
import { BULK_DISTRICT_IDS, MOCK_DISTRICTS, MOCK_IMPLEMENTERS } from '../data/mockCatalog';
import {
  applyConfiguration,
  approveChecklist,
  requestHelp,
  approveItems,
  cancelRecord,
  closeRecord,
  completeConfiguration,
  completeDataExchange,
  completeManualTask,
  completeOnboarding,
  createRecord,
  recordDxRun,
  returnChecklist,
  returnItems,
  saveChecklist,
  saveDxConfig,
  submitChecklist,
  submitItems,
  verifyDxItem,
  type Ctx,
  type Outcome,
} from '../domain/lifecycle';
import { QUESTION_DEFS } from '../domain/questions';
import type { Answers, AuditEvent, ModuleId, OnboardingRecord } from '../domain/types';

const DAY = 86_400_000;

function must(o: Outcome, events: AuditEvent[]): OnboardingRecord {
  if (!o.ok) throw new Error(`Seed failed: ${o.error}`);
  events.push(...o.events);
  return o.record;
}

/** A complete, valid set of answers for every module (visible branches only matter at submit). */
export function sampleAnswers(sites: string[], now: number): Answers {
  const date = (days: number) => new Date(now + days * DAY).toISOString().slice(0, 10);
  return {
    'GO-01': date(20),
    'GO-02': date(30),
    'GO-03': date(45),
    'EL-01': true,
    'EL-02': true,
    'EL-03': { academicYearStart: 2026, endDate: '2026-10-30' },
    'EL-04': 'Received Date',
    'EL-05': 'File Date (Back Dated)',
    'EL-06': true,
    'EL-07': false,
    'EL-08': true,
    'EL-09': true,
    'EL-10': 'SNAP: 9 digits. TANF: 10 digits.',
    'FH-01': true,
    'FH-02': false,
    'FH-03': true,
    'FH-04': true,
    'FH-05': true,
    'FH-06': false,
    'FH-07': 'finance@district.example.org',
    'POS-01': 'Serving',
    'POS-02': 'AF',
    'POS-03': 92,
    'POS-05': true,
    'POS-06': false,
    'POS-07': true,
    'POS-08': true,
    'POS-09': [{ sites: sites.slice(0, 2) }],
    'POS-10': false,
    'POS-12': true,
    'POS-13': true,
    'POS-14': ['SBP', 'NSLP'],
    'POS-15': 'Under 60%',
    'POS-16': true,
    'POS-17': 25,
    'POS-18': true,
    'POS-19': { kind: 'unlimited' },
    'POS-20': { kind: 'amount', amount: 5 },
    'POS-21': { kind: 'unlimited' },
    'POS-22': { kind: 'unlimited' },
    'POS-23': true,
    'POS-24': 'Sale only with some cash',
    'POS-25': true,
  };
}


// ---- Bulk seed: realistic volumes (about 28 in flight, 24 completed, a few cancelled) ----------------
// Deterministic (fixed PRNG seed) so the demo looks the same every time. Built through the real domain rules.

/** Small deterministic PRNG (mulberry32). */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Stage = 'draft' | 'partial' | 'pending' | 'returned' | 'approved' | 'applyFail' | 'manualPartial' | 'dxPartial' | 'ready' | 'mixed' | 'completed' | 'closed' | 'cancelled';

/** How many bulk records to create per state: 24 in flight, 24 completed or closed, 4 cancelled. */
const BULK_PLAN: Array<[Stage, number]> = [
  ['draft', 3], ['partial', 3], ['pending', 3], ['returned', 2], ['approved', 1], ['applyFail', 1],
  ['manualPartial', 2], ['dxPartial', 3], ['ready', 1], ['mixed', 5],
  ['completed', 7], ['closed', 17],
  ['cancelled', 4],
];

const RETURN_REASONS = [
  'Please confirm the back-dating options with your eligibility lead.',
  'The site groupings look incomplete.',
  'The finance contact email address looks wrong.',
  'Please double-check the charge limit amounts.',
];
const CANCEL_REASONS = [
  'District postponed implementation to next school year.',
  'District merged with a neighboring district.',
  'Contract was not renewed.',
  'Duplicate request; handled under another record.',
];

function createBulk(base: number, events: AuditEvent[]): OnboardingRecord[] {
  const rnd = mulberry32(20261201);
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const chance = (p: number) => rnd() < p;
  let districtIndex = 0;
  const out: OnboardingRecord[] = [];

  for (const [stage, count] of BULK_PLAN) {
    for (let n = 0; n < count; n++) {
      const districtId = BULK_DISTRICT_IDS[districtIndex++];
      const district = MOCK_DISTRICTS.find((d) => d.id === districtId)!;
      const short = district.name.split(' ')[0];
      const implementer = MOCK_IMPLEMENTERS[int(0, MOCK_IMPLEMENTERS.length - 1)];
      const roll = rnd();
      const modules: ModuleId[] =
        roll < 0.3 ? ['eligibility', 'familyhub', 'pos'] : roll < 0.55 ? ['eligibility', 'pos'] : roll < 0.75 ? ['familyhub', 'pos'] : roll < 0.88 ? ['eligibility'] : ['pos'];

      // Days after creation at which each step happens (sequential).
      const tSubmit = int(2, 14);
      const tApprove = tSubmit + int(1, 6);
      const tApply = tApprove + int(0, 2);
      const tManual = tApply + int(1, 5);
      const tConfig = tManual + int(0, 2);
      const tDx = tConfig + int(3, 14);
      const tComplete = tDx + int(0, 3);
      const tClose = tComplete + int(1, 10);

      const lastStep: Record<Stage, number> = {
        draft: 0, partial: tSubmit - 1, pending: tSubmit, returned: tSubmit + 2, approved: tApprove, applyFail: tApply, manualPartial: tManual,
        dxPartial: tDx, ready: tDx, mixed: tApply, completed: tComplete, closed: tClose, cancelled: int(3, 20),
      };
      const inFlight = stage !== 'completed' && stage !== 'closed' && stage !== 'cancelled';
      const createdAgo = Math.ceil(lastStep[stage]) + (inFlight ? int(1, 8) : int(3, 110));
      const at = (t: number, actor = implementer.name): Ctx => ({ actor, now: new Date(base - (createdAgo - t) * DAY).toISOString() });
      const dueDate = new Date(base + (int(14, 24) - createdAgo) * DAY).toISOString().slice(0, 10);

      let r = must(createRecord({ district, implementer, moduleIds: modules, dueDate }, [], QUESTION_DEFS, at(0)), events);

      // Varied but valid answers.
      const answers = sampleAnswers(district.sites, base);
      if (chance(0.3)) { answers['POS-02'] = 'ADA'; delete answers['POS-03']; }
      if (chance(0.3)) answers['EL-06'] = false;
      if (chance(0.4)) answers['POS-12'] = false;
      if (chance(0.4)) answers['POS-13'] = false;
      if (chance(0.4)) answers['POS-25'] = false;
      if (chance(0.3)) answers['POS-16'] = false;
      if (chance(0.4)) answers['POS-23'] = false;
      const submitter = `${short} Director`;

      const reachSubmit = () => { r = must(submitChecklist(r, answers, QUESTION_DEFS, at(tSubmit, submitter)), events); };
      const reachApprove = () => { r = must(approveChecklist(r, QUESTION_DEFS, district.sites, at(tApprove)), events); };
      const reachApply = (failOne: boolean) => {
        const failIds = failOne ? [r.fulfillment.ops[int(0, r.fulfillment.ops.length - 1)].id] : [];
        r = must(applyConfiguration(r, failIds, at(tApply)), events);
      };
      const reachManual = (all: boolean) => {
        const tasks = r.fulfillment.manualTasks;
        const todo = all ? tasks : tasks.slice(0, Math.floor(tasks.length / 2));
        for (const t of todo) r = must(completeManualTask(r, t.id, at(tManual)), events);
      };
      const reachConfig = () => { r = must(completeConfiguration(r, at(tConfig)), events); };
      const reachDx = (items: number, failLast: boolean) => {
        const list = r.dataExchange.items.slice(0, items);
        list.forEach((item, i) => {
          const t = tConfig + ((tDx - tConfig) * (i + 1)) / (list.length + 1);
          r = must(saveDxConfig(r, item.id, at(t)), events);
          const failed = failLast && i === list.length - 1;
          r = must(recordDxRun(r, item.id, failed ? 'Failed' : 'Success', at(t)), events);
          if (!failed) r = must(verifyDxItem(r, item.id, at(t)), events);
        });
      };
      const reachDxComplete = () => { r = must(completeDataExchange(r, at(tDx)), events); };

      switch (stage) {
        case 'draft':
          break;
        case 'partial': {
          const keys = Object.keys(answers);
          const partial = Object.fromEntries(keys.slice(0, int(3, Math.max(4, keys.length - 10))).map((k) => [k, answers[k]]));
          r = must(saveChecklist(r, partial, at(int(1, Math.max(1, tSubmit - 1)), submitter)), events);
          break;
        }
        case 'pending':
          reachSubmit();
          break;
        case 'returned':
          reachSubmit();
          r = must(returnChecklist(r, RETURN_REASONS[int(0, RETURN_REASONS.length - 1)], at(tSubmit + 2)), events);
          break;
        case 'approved':
          reachSubmit(); reachApprove();
          break;
        case 'mixed': {
          // Review is per answer: some answers approved and applied, some waiting for review, one returned, the rest not answered yet.
          const ids = r.checklist.items.filter((i) => !i.retired && i.questionId in answers).map((i) => i.questionId);
          const answered = ids.slice(0, Math.max(6, Math.ceil(ids.length * 0.7)));
          const partial = Object.fromEntries(answered.map((k) => [k, answers[k]]));
          r = must(submitItems(r, answered, partial, QUESTION_DEFS, at(tSubmit, submitter)), events);
          const waiting = r.checklist.items.filter((i) => i.status === 'Pending Review').map((i) => i.questionId);
          const approvedNow = waiting.slice(0, Math.ceil(waiting.length * 0.5));
          r = must(approveItems(r, approvedNow, QUESTION_DEFS, district.sites, at(tApprove)), events);
          const returnId = waiting[waiting.length - 1];
          if (returnId && !approvedNow.includes(returnId)) {
            r = must(returnItems(r, [returnId], RETURN_REASONS[int(0, RETURN_REASONS.length - 1)], at(tApprove)), events);
          }
          if (r.fulfillment.ops.some((o) => o.status === 'Pending')) r = must(applyConfiguration(r, [], at(tApply)), events);
          break;
        }
        case 'applyFail':
          reachSubmit(); reachApprove(); reachApply(true);
          break;
        case 'manualPartial':
          reachSubmit(); reachApprove(); reachApply(false); reachManual(false);
          break;
        case 'dxPartial': {
          reachSubmit(); reachApprove(); reachApply(false); reachManual(true); reachConfig();
          reachDx(int(0, r.dataExchange.items.length - 1), chance(0.4));
          break;
        }
        case 'ready':
        case 'completed':
        case 'closed':
          reachSubmit(); reachApprove(); reachApply(false); reachManual(true); reachConfig();
          reachDx(r.dataExchange.items.length, false); reachDxComplete();
          if (stage !== 'ready') r = must(completeOnboarding(r, at(tComplete)), events);
          if (stage === 'closed') r = must(closeRecord(r, at(tClose)), events);
          break;
        case 'cancelled':
          if (chance(0.5)) r = must(saveChecklist(r, { 'GO-01': answers['GO-01'] }, at(1, submitter)), events);
          r = must(cancelRecord(r, CANCEL_REASONS[int(0, CANCEL_REASONS.length - 1)], at(lastStep.cancelled)), events);
          break;
      }
      // Keep the persisted demo data small: full simulated adapter responses are kept only on the named records.
      out.push({ ...r, fulfillment: { ...r.fulfillment, ops: r.fulfillment.ops.map((o) => ({ ...o, response: null })) } });
    }
  }
  return out;
}

export function createSeed(): { records: OnboardingRecord[]; events: AuditEvent[] } {
  const base = Date.now();
  const events: AuditEvent[] = [];
  const staff = (days: number, actor = 'Jordan Rivera'): Ctx => ({ actor, now: new Date(base - days * DAY).toISOString() });
  const imp = (i: number) => MOCK_IMPLEMENTERS[i];
  const dist = (id: string) => MOCK_DISTRICTS.find((d) => d.id === id)!;
  const due = (days: number) => new Date(base + days * DAY).toISOString().slice(0, 10);
  const make = (districtId: string, modules: ModuleId[], implIdx: number, dueDays: number, createdDaysAgo: number) =>
    must(
      createRecord({ district: dist(districtId), implementer: imp(implIdx), moduleIds: modules, dueDate: due(dueDays) }, [], QUESTION_DEFS, staff(createdDaysAgo)),
      events,
    );

  const records: OnboardingRecord[] = [];

  // 1. Lakeside ISD: fresh Draft. District personas (Director/Admin/view-only) belong to this district.
  //    Two help requests: one with a question and the Lead Implementer emailed, one flagged for the next call.
  {
    let r = make('dist-001', ['eligibility', 'familyhub', 'pos'], 0, 10, 1);
    r = must(requestHelp(r, 'EL-03', { note: 'Is this the last day of the grace period, or the day after it ends?', emailLead: true }, staff(0.5, 'Dana Whitfield')), events);
    r = must(requestHelp(r, 'POS-02', { emailLead: false }, staff(0.5, 'Dana Whitfield')), events);
    records.push(r);
  }

  // 2. Riverbend USD: submitted, awaiting Customer Support review.
  {
    const d = dist('dist-002');
    let r = make('dist-002', ['eligibility', 'pos'], 1, 6, 9);
    r = must(submitChecklist(r, sampleAnswers(d.sites, base), QUESTION_DEFS, staff(3, 'Riverbend Director')), events);
    records.push(r);
  }

  // 3. Oakmont ISD: approved and applied with one simulated failure; Data Exchange underway.
  {
    const d = dist('dist-003');
    let r = make('dist-003', ['familyhub', 'pos'], 2, 3, 16);
    r = must(submitChecklist(r, sampleAnswers(d.sites, base), QUESTION_DEFS, staff(8, 'Oakmont Admin')), events);
    r = must(approveChecklist(r, QUESTION_DEFS, d.sites, staff(6)), events);
    r = must(applyConfiguration(r, [r.fulfillment.ops[1].id], staff(5)), events);
    const first = r.dataExchange.items[0];
    r = must(saveDxConfig(r, first.id, staff(4)), events);
    r = must(recordDxRun(r, first.id, 'Success', staff(3)), events);
    r = must(verifyDxItem(r, first.id, staff(3)), events);
    records.push(r);
  }

  // 4. Cedar Valley SD: returned for correction and past its due date (Needs attention).
  {
    const d = dist('dist-004');
    let r = make('dist-004', ['eligibility'], 3, -5, 25);
    r = must(saveChecklist(r, sampleAnswers(d.sites, base), staff(14, 'Cedar Valley Director')), events);
    r = must(submitChecklist(r, sampleAnswers(d.sites, base), QUESTION_DEFS, staff(12, 'Cedar Valley Director')), events);
    r = must(returnChecklist(r, 'Please confirm the back-dating options with your eligibility lead.', staff(10)), events);
    records.push(r);
  }

  // 5. Summit County Schools: everything done and marked Completed (ready to be Closed).
  {
    const d = dist('dist-005');
    let r = make('dist-005', ['eligibility', 'familyhub', 'pos'], 0, -20, 60);
    r = must(submitChecklist(r, sampleAnswers(d.sites, base), QUESTION_DEFS, staff(50, 'Summit Director')), events);
    r = must(approveChecklist(r, QUESTION_DEFS, d.sites, staff(45)), events);
    r = must(applyConfiguration(r, [], staff(44)), events);
    for (const t of r.fulfillment.manualTasks) r = must(completeManualTask(r, t.id, staff(40)), events);
    r = must(completeConfiguration(r, staff(39)), events);
    for (const i of r.dataExchange.items) {
      r = must(saveDxConfig(r, i.id, staff(34)), events);
      r = must(recordDxRun(r, i.id, 'Success', staff(33)), events);
      r = must(verifyDxItem(r, i.id, staff(32)), events);
    }
    r = must(completeDataExchange(r, staff(31)), events);
    r = must(completeOnboarding(r, staff(30)), events);
    records.push(r);
  }

  // 6. Harbor City USD: Closed (archived).
  {
    const d = dist('dist-006');
    let r = make('dist-006', ['eligibility', 'pos'], 1, -90, 120);
    r = must(submitChecklist(r, sampleAnswers(d.sites, base), QUESTION_DEFS, staff(110, 'Harbor Director')), events);
    r = must(approveChecklist(r, QUESTION_DEFS, d.sites, staff(105)), events);
    r = must(applyConfiguration(r, [], staff(104)), events);
    for (const t of r.fulfillment.manualTasks) r = must(completeManualTask(r, t.id, staff(100)), events);
    r = must(completeConfiguration(r, staff(99)), events);
    for (const i of r.dataExchange.items) {
      r = must(saveDxConfig(r, i.id, staff(94)), events);
      r = must(recordDxRun(r, i.id, 'Success', staff(93)), events);
      r = must(verifyDxItem(r, i.id, staff(92)), events);
    }
    r = must(completeDataExchange(r, staff(91)), events);
    r = must(completeOnboarding(r, staff(90)), events);
    r = must(closeRecord(r, staff(85)), events);
    records.push(r);
  }

  // 7. Pine Ridge ISD: Cancelled.
  {
    let r = make('dist-007', ['pos'], 2, -30, 40);
    r = must(cancelRecord(r, 'District postponed implementation to next school year.', staff(20)), events);
    records.push(r);
  }

  records.push(...createBulk(base, events));

  return { records, events };
}
