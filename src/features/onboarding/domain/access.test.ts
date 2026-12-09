import { describe, expect, it } from 'vitest';
import {
  canAddNew,
  canApplyConfiguration,
  canCancelRecord,
  canEditChecklistAnswers,
  canEditRecord,
  canReturnOrApprove,
  canViewChecklist,
  canViewList,
  getPersona,
  PERSONAS,
  isInternal,
} from './access';
import { isItemEditable } from './checklist';
import { approveItems, createRecord, submitItems, type Outcome } from './lifecycle';
import { QUESTION_DEFS } from './questions';
import type { District, Implementer, OnboardingRecord } from './types';

/** A bare record for rules that only look at status and district. */
const rec = (over: Partial<OnboardingRecord> = {}, districtId = 'dist-001'): OnboardingRecord => ({ id: 'r', districtId, status: 'Active', ...over }) as OnboardingRecord;

const ctx = { actor: 'Tester', now: '2026-12-01T12:00:00.000Z' };
const district: District = { id: 'dist-001', name: 'Test ISD', sites: ['A', 'B'], licensedModules: ['pos'], licenseInfoAvailable: true, implementationComplete: false, isDemoDistrict: false };
const implementer: Implementer = { id: 'i1', name: 'Imp' };
const must = (o: Outcome): OnboardingRecord => {
  if (!o.ok) throw new Error(o.error);
  return o.record;
};
const real = () => must(createRecord({ district, implementer, moduleIds: ['pos'], dueDate: '2026-12-15' }, [], QUESTION_DEFS, ctx));

describe('simulated access rules', () => {
  const cs = getPersona('cs');
  const ts = getPersona('ts');
  const csView = getPersona('cs-view');
  const director = getPersona('director');
  const viewer = getPersona('district-view');

  it('Tech Support can do everything Customer Support can', () => {
    for (const check of [canViewList, canAddNew] as const) expect(check(ts).allowed).toBe(check(cs).allowed);
    for (const check of [canEditRecord, canCancelRecord, canReturnOrApprove, canEditChecklistAnswers] as const) expect(check(ts, rec()).allowed).toBe(check(cs, rec()).allowed);
    expect(isInternal(ts)).toBe(true);
  });
  it('districts never see the internal list or Add New', () => {
    expect(canViewList(director).allowed).toBe(false);
    expect(canAddNew(director).allowed).toBe(false);
  });
  it('Cancel needs Delete; view-only Customer Support cannot add, edit or cancel', () => {
    expect(canCancelRecord(csView, rec()).allowed).toBe(false);
    expect(canEditRecord(csView, rec()).allowed).toBe(false);
    expect(canAddNew(csView).allowed).toBe(false);
    expect(canViewList(csView).allowed).toBe(true);
  });
  it('Closed and Cancelled records cannot be edited or cancelled', () => {
    expect(canEditRecord(cs, rec({ status: 'Closed' })).allowed).toBe(false);
    expect(canCancelRecord(cs, rec({ status: 'Cancelled' })).allowed).toBe(false);
  });
  it('districts see only their own district', () => {
    expect(canViewChecklist(director, rec()).allowed).toBe(true);
    expect(canViewChecklist(director, rec({}, 'dist-999')).allowed).toBe(false);
    expect(canEditChecklistAnswers(director, rec({}, 'dist-999')).allowed).toBe(false);
  });

  it('Customer Support can answer the checklist on the district’s behalf, like the district’s own Director', () => {
    expect(canEditChecklistAnswers(cs, rec()).allowed).toBe(true);
    expect(canEditChecklistAnswers(ts, rec()).allowed).toBe(true);
    expect(canEditChecklistAnswers(director, rec()).allowed).toBe(true);
  });
  it('view-only users cannot change answers, and nobody can on a Closed or Cancelled record', () => {
    expect(canEditChecklistAnswers(viewer, rec()).allowed).toBe(false);
    expect(canEditChecklistAnswers(csView, rec()).allowed).toBe(false);
    expect(canEditChecklistAnswers(cs, rec({ status: 'Closed' })).allowed).toBe(false);
    expect(canEditChecklistAnswers(director, rec({ status: 'Cancelled' })).allowed).toBe(false);
  });

  it('whether one answer can still be edited depends on that answer’s own status', () => {
    let r = real();
    const item = (id: string) => r.checklist.items.find((i) => i.questionId === id)!;
    expect(isItemEditable(item('POS-18'))).toBe(true); // not answered yet
    r = must(submitItems(r, ['POS-18'], { 'POS-18': true }, QUESTION_DEFS, ctx));
    expect(isItemEditable(item('POS-18'))).toBe(false); // submitted: locked
    expect(isItemEditable(item('POS-01'))).toBe(true); // other answers unaffected
    r = must(approveItems(r, ['POS-18'], QUESTION_DEFS, district.sites, ctx));
    expect(isItemEditable(item('POS-18'))).toBe(false); // approved: locked
  });

  it('only internal Edit users can approve, return or apply; applying needs at least one approved answer', () => {
    expect(canReturnOrApprove(cs, rec()).allowed).toBe(true);
    expect(canReturnOrApprove(csView, rec()).allowed).toBe(false);
    expect(canReturnOrApprove(director, rec()).allowed).toBe(false);
    expect(canReturnOrApprove(cs, rec({ status: 'Closed' })).allowed).toBe(false);

    let r = real();
    expect(canApplyConfiguration(cs, r).allowed).toBe(false);
    expect(canApplyConfiguration(cs, r).reason).toMatch(/approve at least one/i);
    r = must(submitItems(r, ['POS-18'], { 'POS-18': true }, QUESTION_DEFS, ctx, { approve: true, sites: district.sites }));
    expect(canApplyConfiguration(cs, r).allowed).toBe(true);
    expect(canApplyConfiguration(csView, r).allowed).toBe(false);
    expect(canApplyConfiguration(director, r).allowed).toBe(false);
  });

  it('gives every disabled check a reason for the tooltip', () => {
    expect(canAddNew(csView).reason).toBeTruthy();
    expect(canEditChecklistAnswers(viewer, rec()).reason).toBeTruthy();
    expect(PERSONAS.length).toBeGreaterThanOrEqual(5);
  });
});
