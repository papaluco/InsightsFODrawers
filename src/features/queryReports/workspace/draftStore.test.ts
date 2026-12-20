import { describe, expect, it } from 'vitest';
import { clearDraft, draftHasContent, loadDraft, saveDraft, type KeyValueStorage } from './draftStore';
import { newDraft } from './draft';
import { emptyVisual } from './model';

const memory = (): KeyValueStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};
const now = new Date('2026-12-09T14:15:00Z');

describe('the unsaved draft (Queriosity Q1/Q2)', () => {
  it('is kept per user and read back', () => {
    const store = memory();
    const d = { ...newDraft(101), name: 'Weekly meals', module: 'DataExchange' as const };
    saveDraft(101003, d, { DateRange: { smart: 'LastWeek' } }, now, store);
    expect(loadDraft(101003, store)?.draft.name).toBe('Weekly meals');
    expect(loadDraft(101003, store)?.inputs).toEqual({ DateRange: { smart: 'LastWeek' } });
    expect(loadDraft(101002, store)).toBeNull(); // another user has none
  });
  it('is gone after Discard', () => {
    const store = memory();
    saveDraft(1, newDraft(101), {}, now, store);
    clearDraft(1, store);
    expect(loadDraft(1, store)).toBeNull();
  });
  it('ignores a damaged or foreign value', () => {
    const store = memory();
    store.setItem('qr-queriosity-draft:5', 'not json');
    expect(loadDraft(5, store)).toBeNull();
    store.setItem('qr-queriosity-draft:5', JSON.stringify({ version: 1, userId: 9, draft: {} }));
    expect(loadDraft(5, store)).toBeNull();
  });
  it('only a draft with a module and content is worth keeping', () => {
    expect(draftHasContent(newDraft(101))).toBe(false);
    const withField = { ...newDraft(101), module: 'System' as const, visual: { ...emptyVisual(), fields: [{ id: 'f1', source: { table: 'dbo.PR_Site', column: 'SiteName' } }] } };
    expect(draftHasContent(withField)).toBe(true);
  });
});
