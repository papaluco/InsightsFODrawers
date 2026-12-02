import { describe, expect, it } from 'vitest';
import { conditionText, destinationText, inputKindLabel } from './labels';
import { QUESTION_BY_ID, QUESTION_DEFS } from './questions';

describe('plain-English labels', () => {
  it('has a readable label for every input kind used by the questions', () => {
    for (const d of QUESTION_DEFS) expect(inputKindLabel(d.input), d.id).toMatch(/^[A-Z]/);
    expect(inputKindLabel('date')).toBe('A date');
  });
  it('describes conditions as sentences', () => {
    expect(conditionText(null)).toBe('Always shown');
    expect(conditionText(QUESTION_BY_ID['EL-07'].showWhen)).toBe('Only when EL-06 is Yes');
    expect(conditionText(QUESTION_BY_ID['POS-03'].showWhen)).toBe('Only when POS-02 is AF');
    expect(conditionText(QUESTION_BY_ID['POS-15'].showWhen)).toBe('Only when POS-14 includes NSLP (proposed)');
  });
  it('says where an answer goes, including when it goes nowhere', () => {
    expect(destinationText(QUESTION_BY_ID['GO-01'])).toBe('System Settings · ONLINEFRE | ONFRELAST');
    expect(destinationText(QUESTION_BY_ID['EL-01'])).toMatch(/^Nowhere/);
    expect(destinationText(QUESTION_BY_ID['EL-06'])).toMatch(/other questions/);
  });
});
