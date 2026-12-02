// Fulfillment planner and simulated adapters (NXT-78524..78528, BRD §3 steps 13-20, UI-10/11).
//
// Approval freezes answers; the planner turns the approved snapshot into operations and manual tasks.
// "Apply Configuration" then runs the pending operations through an adapter per destination.
// SIMULATED: adapters build the payload that a real adapter would send, stop before the write,
// and return a mock response. Nothing is sent anywhere.

import { getSchoolYear } from '../../../utils/schoolYear';
import { formatAnswer, isAnswered, parseEmails } from './questionEngine';
import { newId } from './ids';
import type {
  Answers,
  AnswerValue,
  ChargeLimitAnswer,
  FulfillmentGroup,
  FulfillmentOp,
  GracePeriodAnswer,
  ManualTask,
  QuestionDef,
} from './types';

/**
 * ALLSCHMEAL polarity is unknown (mapping-review.md, POS-01, low confidence).
 * Guess: claiming at the serving site is the "Yes" value. Flip this one constant if the SME disagrees.
 */
export const ALLSCHMEAL_SERVING_IS_YES = true;

export const GROUP_LABEL: Record<FulfillmentGroup, string> = {
  SystemSettings: 'System Settings',
  Site: 'Site Configuration',
  FamilyHub: 'FamilyHub',
  ProgramOther: 'Program & Other',
};

const PATRON_TYPES: Record<string, string[]> = {
  student: ['Free', 'Reduced', 'Paid'],
  adult: ['Staff', 'Prog Adult'],
};

interface PlannedWrite {
  target: string;
  value: unknown;
  displayValue: string;
}

export interface Plan {
  ops: FulfillmentOp[];
  manualTasks: ManualTask[];
}

function yes(v: AnswerValue | undefined): boolean {
  return v === true;
}

/** Per-question transformations that are not a straight pass-through. In production these become metadata ("transformation", BRD §4.2). */
function transformSingle(def: QuestionDef, answer: AnswerValue, now: string): PlannedWrite {
  switch (def.id) {
    case 'GO-01': {
      // Guess (mapping-review.md GO-01): a date inside the current school year -> ONLINEFRE, otherwise ONFRELAST.
      const date = String(answer);
      const inCurrentYear = getSchoolYear(now.slice(0, 10)).label === getSchoolYear(date).label;
      const code = inCurrentYear ? 'ONLINEFRE' : 'ONFRELAST';
      return { target: code, value: date, displayValue: `${date} -> ${code}` };
    }
    case 'EL-03': {
      const v = answer as GracePeriodAnswer;
      // Guess: start = July 1 of the academic year's first year (matches the SME screenshot's 07/01 start).
      const start = `${v.academicYearStart}-07-01`;
      return {
        target: `Carryover Eligibility ${v.academicYearStart} - ${v.academicYearStart + 1} (Set For All Sites)`,
        value: { start, end: v.endDate },
        displayValue: `${start} - ${v.endDate}`,
      };
    }
    case 'POS-01': {
      const serving = answer === 'Serving';
      const value = ALLSCHMEAL_SERVING_IS_YES ? serving : !serving;
      return { target: 'ALLSCHMEAL', value, displayValue: `${String(answer)} -> ${value ? 'Yes' : 'No'}` };
    }
    case 'POS-13':
      return {
        target: 'Performance-Based Incentive row',
        value: { startingMonth: now.slice(0, 7), endingMonth: null, additionalRate: 0.09 },
        displayValue: `Start ${now.slice(0, 7)}, rate 0.09, no end month`,
      };
    case 'FH-07': {
      const list = parseEmails(String(answer));
      return { target: def.target, value: list.join(','), displayValue: list.join(', ') };
    }
    default: {
      const display = formatAnswer(def, answer);
      return { target: def.target, value: answer, displayValue: display };
    }
  }
}

/** Shared writes (spec §6): one write per key, so control and follow-up questions cannot conflict. */
function combineShared(
  key: string,
  members: QuestionDef[],
  answers: Answers,
  visible: Set<string>,
): PlannedWrite | null {
  if (key === 'MAXAMTRC') {
    const control = answers['POS-16'];
    if (!isAnswered(members[0], control)) return null;
    // Review is per question: a Yes is not plannable until its amount (POS-17) has also been approved.
    if (!yes(control)) return { target: 'MAXAMTRC', value: 0, displayValue: '0' };
    const amount = answers['POS-17'];
    if (typeof amount !== 'number' || !visible.has('POS-17')) return null;
    return { target: 'MAXAMTRC', value: amount, displayValue: String(amount) };
  }
  if (key === 'BABECL') {
    // Guess: if there is no override we write nothing (we do not invent a "no override" value).
    if (!yes(answers['POS-23'])) return null;
    const pick = answers['POS-24'];
    if (typeof pick !== 'string' || !visible.has('POS-24')) return null;
    return { target: 'BABECL', value: pick, displayValue: pick };
  }
  if (key.startsWith('CHARGE_LIMIT:')) {
    const [, who, kind] = key.split(':');
    const def = members[0];
    const a = answers[def.id] as ChargeLimitAnswer | undefined;
    if (!a || !isAnswered(def, a)) return null;
    const patrons = PATRON_TYPES[who];
    const label = a.kind === 'unlimited' ? 'Unlimited' : `$${(a.amount ?? 0).toFixed(2)}`;
    return {
      target: `Charge Limits (District Default) - ${kind === 'meal' ? 'Meal' : 'A La Carte'}: ${patrons.join(', ')}`,
      value: Object.fromEntries(patrons.map((p) => [p, a.kind === 'unlimited' ? 'Unlimited' : a.amount])),
      displayValue: label,
    };
  }
  return null;
}

function flagFor(def: QuestionDef): string | null {
  if (def.id === 'GO-02') return 'Stub adapter: FamilyHub update capability is unconfirmed. Mock success only.';
  if (def.confidence === 'low') return 'Low-confidence mapping; SME review pending (see mapping-review.md).';
  return null;
}

function makeOp(
  key: string,
  def: QuestionDef,
  write: PlannedWrite,
  siteName: string | null,
  questionIds: string[],
): FulfillmentOp {
  return {
    id: siteName ? `${key}@${siteName}` : key,
    key,
    questionIds,
    group: def.group ?? 'ProgramOther',
    system: def.system,
    target: write.target,
    siteName,
    value: write.value,
    displayValue: write.displayValue,
    status: 'Pending',
    attempts: 0,
    lastAttemptAt: null,
    error: null,
    response: null,
    flag: flagFor(def),
  };
}

/**
 * Builds operations and manual tasks from the approved snapshot.
 * Hidden, informational and control questions produce nothing (UI-10).
 */
export function buildPlan(
  snapshot: Answers,
  visibleIds: string[],
  byId: Record<string, QuestionDef>,
  sites: string[],
  now: string,
): Plan {
  const visible = new Set(visibleIds);
  const ordered = visibleIds.map((id) => byId[id]).filter(Boolean).sort((a, b) => a.order - b.order);
  const ops: FulfillmentOp[] = [];
  const manualTasks: ManualTask[] = [];
  const sharedKeys = new Map<string, QuestionDef[]>();

  for (const def of ordered) {
    const answer = snapshot[def.id];

    if (def.mode === 'manual') {
      if (def.applyWhen === 'yes' && !yes(answer)) continue;
      const isLink = /^https?:/.test(def.target);
      manualTasks.push({
        id: `task-${def.id}`,
        questionId: def.id,
        title: def.text,
        response: def.internalOnly ? 'Required based on the district’s attendance answer (ADA)' : formatAnswer(def, answer),
        instructions: def.internalInstructions,
        destination: def.system,
        link: isLink ? def.target : null,
        status: 'Pending',
        completedBy: null,
        completedAt: null,
      });
      continue;
    }

    if (def.mode !== 'automated') continue;
    if (def.applyWhen === 'yes' && !yes(answer)) continue;

    if (def.writeKey) {
      sharedKeys.set(def.writeKey, [...(sharedKeys.get(def.writeKey) ?? []), def]);
      continue;
    }
    if (!isAnswered(def, answer)) continue;

    const write = transformSingle(def, answer, now);
    if (def.group === 'Site' && def.scope === 'allSites') {
      for (const s of sites) ops.push(makeOp(def.id, def, write, s, [def.id]));
    } else {
      ops.push(makeOp(def.id, def, write, def.scope === 'allSites' ? 'All sites' : null, [def.id]));
    }
  }

  for (const [key, members] of sharedKeys) {
    const write = combineShared(key, members, snapshot, visible);
    if (!write) continue;
    const primary = members[members.length - 1];
    ops.push(makeOp(key, primary, write, null, members.map((m) => m.id)));
  }

  ops.sort((a, b) => {
    const qa = byId[a.questionIds[0]].order;
    const qb = byId[b.questionIds[0]].order;
    return qa - qb || a.id.localeCompare(b.id);
  });
  return { ops, manualTasks };
}

// ---- Simulated adapters ------------------------------------------------------------------------------
export interface AdapterOutcome {
  ok: boolean;
  response: string;
  error: string | null;
}

/** Builds the request a real adapter would send and returns a mock response. */
export function simulateAdapter(op: FulfillmentOp, forcedError: string | null): AdapterOutcome {
  const request = {
    adapter: GROUP_LABEL[op.group],
    system: op.system,
    target: op.target,
    site: op.siteName,
    value: op.value,
    requestId: newId('req'),
  };
  if (forcedError) {
    return {
      ok: false,
      response: JSON.stringify({ request, response: { status: 500, message: forcedError } }),
      error: forcedError,
    };
  }
  return {
    ok: true,
    response: JSON.stringify({ request, response: { status: 200, message: 'Mock success. No real system was changed.' } }),
    error: null,
  };
}

/**
 * Runs the given operations. `failIds` forces a failure for demos (partial failure, targeted retry).
 * Only operations whose status is in `runStatuses` are attempted; others are returned unchanged.
 */
export function runOps(
  ops: FulfillmentOp[],
  runStatuses: Array<FulfillmentOp['status']>,
  failIds: string[],
  now: string,
  /** Optional filter, e.g. only the settings that belong to selected questions. */
  only?: (op: FulfillmentOp) => boolean,
): { ops: FulfillmentOp[]; attempted: string[] } {
  const attempted: string[] = [];
  const next = ops.map((op) => {
    if (!runStatuses.includes(op.status) || (only && !only(op))) return op;
    attempted.push(op.id);
    const forced = failIds.includes(op.id) ? `Simulated failure from ${GROUP_LABEL[op.group]} (demo control).` : null;
    const out = simulateAdapter(op, forced);
    return {
      ...op,
      status: out.ok ? ('Completed' as const) : ('Failed' as const),
      attempts: op.attempts + 1,
      lastAttemptAt: now,
      error: out.error,
      response: out.response,
    };
  });
  return { ops: next, attempted };
}

/**
 * Adds newly plannable work to what already exists. Existing operations and tasks (pending, completed or failed)
 * are kept exactly as they are: approved answers are locked, so their plan never changes.
 */
export function mergePlan(
  existing: { ops: FulfillmentOp[]; manualTasks: ManualTask[] },
  plan: Plan,
  byId: Record<string, QuestionDef>,
): Plan {
  const haveOp = new Set(existing.ops.map((o) => o.id));
  const haveTask = new Set(existing.manualTasks.map((t) => t.id));
  const ops = [...existing.ops, ...plan.ops.filter((o) => !haveOp.has(o.id))];
  const manualTasks = [...existing.manualTasks, ...plan.manualTasks.filter((t) => !haveTask.has(t.id))];
  const order = (ids: string[]) => Math.min(...ids.map((q) => byId[q]?.order ?? 9999));
  ops.sort((a, b) => order(a.questionIds) - order(b.questionIds) || a.id.localeCompare(b.id));
  manualTasks.sort((a, b) => (byId[a.questionId]?.order ?? 9999) - (byId[b.questionId]?.order ?? 9999));
  return { ops, manualTasks };
}

/** Counts used by the Fulfillment header (UI-10). */
export function countOps(ops: FulfillmentOp[], tasks: ManualTask[]) {
  const all = [...ops.map((o) => o.status), ...tasks.map((t) => t.status)];
  return {
    pending: all.filter((s) => s === 'Pending').length,
    completed: all.filter((s) => s === 'Completed').length,
    failed: all.filter((s) => s === 'Failed').length,
    total: all.length,
  };
}
