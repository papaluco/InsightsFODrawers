import { describe, expect, it } from 'vitest';
import { QUESTION_BY_ID, QUESTION_DEFS } from './questions';
import {
  groupByModule,
  isAnswered,
  isVisible,
  progress,
  syncChecklist,
  validateAnswer,
  validateForSubmit,
  visibleQuestions,
} from './questionEngine';
import type { Answers } from './types';

const q = (id: string) => QUESTION_BY_ID[id];

describe('question definitions', () => {
  it('loads all 45 definitions, each with a mapping decision', () => {
    expect(QUESTION_DEFS).toHaveLength(45);
    expect(new Set(QUESTION_DEFS.map((d) => d.id)).size).toBe(45);
  });
});

describe('internal instructions', () => {
  it('drop the first-draft review flags but keep the real instruction text', () => {
    for (const d of QUESTION_DEFS) {
      expect(d.internalInstructions, d.id).not.toMatch(/Review:/);
      expect(d.internalInstructions, d.id).not.toMatch(/flag for implementation review/);
    }
    expect(QUESTION_BY_ID['POS-03'].internalInstructions).toContain('Only process when POS-02 = AF');
    expect(QUESTION_BY_ID['POS-03'].internalInstructions).not.toContain('Confirm field and numeric representation');
    expect(QUESTION_BY_ID['GO-01'].internalInstructions).toContain('Select code depending on date.');
  });
});

describe('isAnswered keeps false, 0 and Unlimited distinct from blank', () => {
  it('treats false and 0 as answered', () => {
    expect(isAnswered(q('EL-09'), false)).toBe(true);
    expect(isAnswered(q('POS-17'), 0)).toBe(true);
  });
  it('treats blank and missing as unanswered', () => {
    expect(isAnswered(q('FH-07'), '')).toBe(false);
    expect(isAnswered(q('EL-09'), undefined)).toBe(false);
  });
  it('treats Unlimited as answered and an amount without a number as not', () => {
    expect(isAnswered(q('POS-19'), { kind: 'unlimited' })).toBe(true);
    expect(isAnswered(q('POS-19'), { kind: 'amount' })).toBe(false);
    expect(isAnswered(q('POS-19'), { kind: 'amount', amount: 0 })).toBe(true);
  });
});

describe('conditional visibility', () => {
  const items = syncChecklist([], ['eligibility', 'pos'], QUESTION_DEFS).items;
  it('hides EL-07/08 until EL-06 is Yes', () => {
    expect(isVisible(q('EL-07'), {}, QUESTION_BY_ID)).toBe(false);
    expect(isVisible(q('EL-07'), { 'EL-06': false }, QUESTION_BY_ID)).toBe(false);
    expect(isVisible(q('EL-07'), { 'EL-06': true }, QUESTION_BY_ID)).toBe(true);
  });
  it('chooses AF vs ADA branches', () => {
    expect(isVisible(q('POS-03'), { 'POS-02': 'AF' }, QUESTION_BY_ID)).toBe(true);
    expect(isVisible(q('POS-04'), { 'POS-02': 'AF' }, QUESTION_BY_ID)).toBe(false);
    expect(isVisible(q('POS-04'), { 'POS-02': 'ADA' }, QUESTION_BY_ID)).toBe(true);
  });
  it('supports contains for NSLP', () => {
    expect(isVisible(q('POS-15'), { 'POS-14': ['SBP'] }, QUESTION_BY_ID)).toBe(false);
    expect(isVisible(q('POS-15'), { 'POS-14': ['SBP', 'NSLP'] }, QUESTION_BY_ID)).toBe(true);
  });
  it('excludes hidden answers from validation and progress but does not delete them', () => {
    const answers: Answers = { 'EL-06': false, 'EL-07': true };
    const visible = visibleQuestions(items, answers, QUESTION_BY_ID).map((d) => d.id);
    expect(visible).not.toContain('EL-07');
    expect(answers['EL-07']).toBe(true);
    const errs = validateForSubmit(items, answers, QUESTION_BY_ID).errors;
    expect(errs['EL-07']).toBeUndefined();
  });
});

describe('validation', () => {
  it('validates emails individually', () => {
    expect(validateAnswer(q('FH-07'), 'a@b.com; c@d.org')).toBeNull();
    expect(validateAnswer(q('FH-07'), 'a@b.com, nope')).toMatch(/nope/);
  });
  it('validates percentages, dates and charge limits', () => {
    expect(validateAnswer(q('POS-03'), 101)).not.toBeNull();
    expect(validateAnswer(q('POS-03'), 95)).toBeNull();
    expect(validateAnswer(q('GO-01'), '2026-02-31')).not.toBeNull();
    expect(validateAnswer(q('POS-19'), { kind: 'amount', amount: -1 })).not.toBeNull();
  });
  it('flags incomplete or duplicate site groups and a parent outside the group', () => {
    expect(validateAnswer(q('POS-09'), [{ sites: ['A'] }])).not.toBeNull();
    expect(validateAnswer(q('POS-09'), [{ sites: ['A', 'A'] }])).not.toBeNull();
    expect(validateAnswer(q('POS-09'), [{ sites: ['A', 'B'] }])).toBeNull();
    expect(validateAnswer(q('POS-11'), [{ sites: ['A', 'B'], parentSite: 'C' }])).not.toBeNull();
    expect(validateAnswer(q('POS-11'), [{ sites: ['A', 'B'], parentSite: 'A' }])).toBeNull();
  });
  it('requires visible district questions on submit and focuses the first invalid one', () => {
    const items = syncChecklist([], ['familyhub'], QUESTION_DEFS).items;
    const r = validateForSubmit(items, { 'FH-01': true }, QUESTION_BY_ID);
    expect(r.firstInvalidId).toBe('GO-02');
    expect(r.errors['FH-02']).toBeDefined();
  });
});

describe('checklist generation and sync', () => {
  it('does not duplicate a question shared by modules (FH-04 is in FamilyHub and POS)', () => {
    const items = syncChecklist([], ['familyhub', 'pos'], QUESTION_DEFS).items;
    expect(items.filter((i) => i.questionId === 'FH-04')).toHaveLength(1);
    const sections = groupByModule(visibleQuestions(items, {}, QUESTION_BY_ID), ['familyhub', 'pos']);
    expect(sections.flatMap((s) => s.questions).filter((d) => d.id === 'FH-04')).toHaveLength(1);
  });
  it('retires removed modules, keeps shared questions, and restores on re-add', () => {
    const first = syncChecklist([], ['familyhub', 'pos'], QUESTION_DEFS);
    const removed = syncChecklist(first.items, ['familyhub'], QUESTION_DEFS);
    expect(removed.retired).toContain('POS-01');
    expect(removed.retired).not.toContain('FH-04'); // still needed by FamilyHub
    const readded = syncChecklist(removed.items, ['familyhub', 'pos'], QUESTION_DEFS);
    expect(readded.restored).toContain('POS-01');
    expect(readded.added).toHaveLength(0);
    expect(readded.items.filter((i) => i.questionId === 'POS-01')).toHaveLength(1);
  });
  it('progress counts only visible, required, district-facing questions', () => {
    const items = syncChecklist([], ['pos'], QUESTION_DEFS).items;
    const p = progress(items, { 'POS-02': 'ADA' }, QUESTION_BY_ID);
    expect(p.answered).toBe(1);
    // POS-04 (internal ADA task) must not count toward district progress.
    expect(visibleQuestions(items, { 'POS-02': 'ADA' }, QUESTION_BY_ID).map((d) => d.id)).toContain('POS-04');
    const withoutTask = progress(items, { 'POS-02': 'ADA' }, QUESTION_BY_ID).total;
    const withAf = progress(items, { 'POS-02': 'AF' }, QUESTION_BY_ID).total;
    expect(withAf).toBe(withoutTask + 1); // AF reveals one answerable question (POS-03); ADA reveals none
  });
});
