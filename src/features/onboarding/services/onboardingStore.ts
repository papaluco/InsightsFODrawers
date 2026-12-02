// The prototype's data service: one persisted store that holds records, audit events, question-help overrides
// and the simulated signed-in persona. Components call these actions; every action runs the pure domain rules
// in ../domain, records audit events, and returns a result the UI can show. Nothing leaves the browser.
//
// PRODUCTION NOTE: replace this file with real API calls. The domain functions are the rules to port.

import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PERSONA_ID, getPersona, type Persona } from '../domain/access';
import * as rules from '../domain/lifecycle';
import { applyHelpOverrides, QUESTION_DEFS, type HelpOverride } from '../domain/questions';
import type { Answers, AuditEvent, ModuleId, OnboardingRecord, QuestionDef } from '../domain/types';
import type { SubmissionResult } from '../domain/questionEngine';
import { getDistrict, getImplementers } from './catalog';
import { createSeed } from './seed';

export type ActionResult =
  | { ok: true; record?: OnboardingRecord; /** Answers skipped by a submit because they were missing or invalid. */ validation?: SubmissionResult }
  | { ok: false; error: string; validation?: SubmissionResult };

interface State {
  records: OnboardingRecord[];
  events: AuditEvent[];
  helpOverrides: Record<string, HelpOverride>;
  personaId: string;
  /** Operation ids that will fail on the next Apply/Retry (demo control for partial failure). */
  failIds: string[];
}

interface Actions {
  setPersona: (id: string) => void;
  resetDemo: () => void;
  toggleFailId: (opId: string) => void;

  create: (input: { districtId: string; implementerId: string; moduleIds: ModuleId[]; dueDate: string }) => ActionResult;
  edit: (id: string, input: { implementerId?: string; moduleIds?: ModuleId[]; dueDate?: string }) => ActionResult;
  cancel: (id: string, reason: string) => ActionResult;

  // Review is per question: these take the questions they apply to.
  saveChecklist: (id: string, answers: Answers) => ActionResult;
  submitItems: (id: string, questionIds: string[], answers: Answers, opts?: { approve?: boolean }) => ActionResult;
  returnItems: (id: string, questionIds: string[], reason: string) => ActionResult;
  approveItems: (id: string, questionIds: string[]) => ActionResult;

  applyConfiguration: (id: string, retryOnly: boolean, onlyQuestionIds?: string[]) => ActionResult;
  completeManualTask: (id: string, taskId: string) => ActionResult;
  completeConfiguration: (id: string) => ActionResult;

  saveDxConfig: (id: string, itemId: string) => ActionResult;
  recordDxRun: (id: string, itemId: string, outcome: 'Success' | 'Failed') => ActionResult;
  verifyDxItem: (id: string, itemId: string) => ActionResult;
  completeDataExchange: (id: string) => ActionResult;

  completeOnboarding: (id: string) => ActionResult;
  close: (id: string) => ActionResult;

  saveHelpOverride: (questionId: string, override: HelpOverride) => ActionResult;
  contactCustomer: (id: string, channel: 'Email' | 'Phone', message: string) => ActionResult;
}

export type OnboardingStore = State & Actions;

function initialState(): State {
  const seed = createSeed();
  return { records: seed.records, events: seed.events, helpOverrides: {}, personaId: DEFAULT_PERSONA_ID, failIds: [] };
}

export const useOnboardingStore = create<OnboardingStore>()(
  persist(
    (set, get) => {
      const ctx = (): rules.Ctx => ({ actor: getPersona(get().personaId).userName, now: new Date().toISOString() });
      const defs = (): QuestionDef[] => applyHelpOverrides(QUESTION_DEFS, get().helpOverrides);

      /** Runs a domain rule against one record and stores the result and its audit events. */
      const commit = (id: string, fn: (r: OnboardingRecord, c: rules.Ctx) => rules.Outcome, extra?: Partial<State>): ActionResult => {
        const record = get().records.find((r) => r.id === id);
        if (!record) return { ok: false, error: 'Onboarding record not found.' };
        const outcome = fn(record, ctx());
        if (!outcome.ok) return outcome;
        set((s) => ({
          records: s.records.map((r) => (r.id === id ? outcome.record : r)),
          events: [...s.events, ...outcome.events],
          ...extra,
        }));
        return { ok: true, record: outcome.record, validation: outcome.validation };
      };

      return {
        ...initialState(),

        setPersona: (id) => set({ personaId: getPersona(id).id }),
        resetDemo: () => set({ ...initialState(), personaId: get().personaId }),
        toggleFailId: (opId) =>
          set((s) => ({ failIds: s.failIds.includes(opId) ? s.failIds.filter((x) => x !== opId) : [...s.failIds, opId] })),

        create: (input) => {
          const district = getDistrict(input.districtId);
          const implementer = getImplementers().find((i) => i.id === input.implementerId);
          if (!district) return { ok: false, error: 'Select a district.' };
          if (!implementer) return { ok: false, error: 'Select a Lead Implementer.' };
          const outcome = rules.createRecord({ district, implementer, moduleIds: input.moduleIds, dueDate: input.dueDate }, get().records, defs(), ctx());
          if (!outcome.ok) return outcome;
          set((s) => ({ records: [outcome.record, ...s.records], events: [...s.events, ...outcome.events] }));
          return { ok: true, record: outcome.record };
        },
        edit: (id, input) =>
          commit(id, (r, c) => {
            const implementer = input.implementerId ? getImplementers().find((i) => i.id === input.implementerId) : undefined;
            return rules.editRecord(r, { implementer, moduleIds: input.moduleIds, dueDate: input.dueDate }, defs(), c);
          }),
        cancel: (id, reason) => commit(id, (r, c) => rules.cancelRecord(r, reason, c)),

        saveChecklist: (id, answers) => commit(id, (r, c) => rules.saveChecklist(r, answers, c)),
        submitItems: (id, questionIds, answers, opts) =>
          commit(id, (r, c) => rules.submitItems(r, questionIds, answers, defs(), c, { approve: opts?.approve, sites: getDistrict(r.districtId)?.sites ?? [] })),
        returnItems: (id, questionIds, reason) => commit(id, (r, c) => rules.returnItems(r, questionIds, reason, c)),
        approveItems: (id, questionIds) =>
          commit(id, (r, c) => rules.approveItems(r, questionIds, defs(), getDistrict(r.districtId)?.sites ?? [], c)),

        applyConfiguration: (id, retryOnly, onlyQuestionIds) =>
          commit(id, (r, c) => rules.applyConfiguration(r, get().failIds, c, retryOnly, onlyQuestionIds), { failIds: [] }),
        completeManualTask: (id, taskId) => commit(id, (r, c) => rules.completeManualTask(r, taskId, c)),
        completeConfiguration: (id) => commit(id, (r, c) => rules.completeConfiguration(r, c)),

        saveDxConfig: (id, itemId) => commit(id, (r, c) => rules.saveDxConfig(r, itemId, c)),
        recordDxRun: (id, itemId, outcome) => commit(id, (r, c) => rules.recordDxRun(r, itemId, outcome, c)),
        verifyDxItem: (id, itemId) => commit(id, (r, c) => rules.verifyDxItem(r, itemId, c)),
        completeDataExchange: (id) => commit(id, (r, c) => rules.completeDataExchange(r, c)),

        completeOnboarding: (id) => commit(id, (r, c) => rules.completeOnboarding(r, c)),
        close: (id) => commit(id, (r, c) => rules.closeRecord(r, c)),

        contactCustomer: (id, channel, message) => commit(id, (r, c) => rules.contactCustomer(r, channel, message, c)),

        saveHelpOverride: (questionId, override) => {
          const before = get().helpOverrides[questionId] ?? {};
          const base = QUESTION_DEFS.find((q) => q.id === questionId);
          if (!base) return { ok: false, error: 'Question not found.' };
          const c = ctx();
          // Question text maintenance never touches answers, ids, mappings or fulfillment.
          set((s) => ({
            helpOverrides: { ...s.helpOverrides, [questionId]: { ...before, ...override } },
            events: [
              ...s.events,
              rules.audit(null, 'Question Settings', 'Question text updated', `${questionId}: help text or internal instructions edited.`, c, before, { ...before, ...override }),
            ],
          }));
          return { ok: true };
        },
      };
    },
    {
      // Bump the version when the persisted shape changes; older data is discarded cleanly (see migrate).
      name: 'onboarding-demo-v1',
      version: 3,
      migrate: () => initialState() as unknown as OnboardingStore,
    },
  ),
);

// ---- Convenience hooks ------------------------------------------------------------------------------
export function usePersona(): Persona {
  return getPersona(useOnboardingStore((s) => s.personaId));
}
export function useRecord(id: string | undefined): OnboardingRecord | undefined {
  return useOnboardingStore((s) => s.records.find((r) => r.id === id));
}

/** Definitions with Question Settings text overrides applied. */
export function useQuestionDefs(): QuestionDef[] {
  const overrides = useOnboardingStore((s) => s.helpOverrides);
  return useMemo(() => applyHelpOverrides(QUESTION_DEFS, overrides), [overrides]);
}
