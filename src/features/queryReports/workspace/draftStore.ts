// The last unsaved query, kept as a draft per user (brief Q1/Q2: "The last unsaved query is kept as a draft and offered in the
// Open panel"; plan 3.6: "Queriosity's unsaved draft lives in localStorage per user"). Pure apart from the storage passed in.

import type { ParameterInput } from '../engine/parameters';
import type { Draft } from './draft';

export interface StoredDraft {
  version: 1;
  userId: number;
  savedAt: string;
  draft: Draft;
  inputs: Record<string, ParameterInput>;
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const key = (userId: number) => `qr-queriosity-draft:${userId}`;
const browserStorage = (): KeyValueStorage | null => {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
};

export function saveDraft(userId: number, draft: Draft, inputs: Record<string, ParameterInput>, now: Date, store: KeyValueStorage | null = browserStorage()): void {
  const value: StoredDraft = { version: 1, userId, savedAt: now.toISOString(), draft, inputs };
  try {
    store?.setItem(key(userId), JSON.stringify(value));
  } catch {
    /* storage full or blocked: the draft is a convenience */
  }
}

export function loadDraft(userId: number, store: KeyValueStorage | null = browserStorage()): StoredDraft | null {
  try {
    const raw = store?.getItem(key(userId));
    if (!raw) return null;
    const v = JSON.parse(raw) as StoredDraft;
    return v && v.version === 1 && v.userId === userId && v.draft ? v : null;
  } catch {
    return null;
  }
}

export function clearDraft(userId: number, store: KeyValueStorage | null = browserStorage()): void {
  try {
    store?.removeItem(key(userId));
  } catch {
    /* ignore */
  }
}

/** A draft worth keeping: it has a module and something in it. */
export const draftHasContent = (d: Draft): boolean => !!d.module && (d.mode === 'Visual' ? d.visual.fields.length > 0 : d.sqlText.trim().length > 0);
