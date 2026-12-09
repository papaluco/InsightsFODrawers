import { describe, expect, it } from 'vitest';
import { createSeed } from '../services/seed';
import { MOCK_IMPLEMENTERS } from '../data/mockCatalog';
import { hasSettingsOrImportsWork, workloadFor, workRow } from './workload';
import { contactDraft } from './contact';
import { contactCustomer } from './lifecycle';

const NOW = new Date().toISOString();
const { records } = createSeed();
const open = (r: { status: string }) => r.status === 'Draft' || r.status === 'Active';

describe('implementer workload', () => {
  it('lists only that implementer’s open records and adds up their work', () => {
    for (const imp of MOCK_IMPLEMENTERS) {
      const w = workloadFor(records, imp.id, NOW);
      expect(w.rows.every((x) => x.record.leadImplementerId === imp.id && open(x.record))).toBe(true);
      expect(w.totals.districts).toBe(w.rows.length);
      expect(w.totals.toReview).toBe(w.rows.reduce((n, x) => n + x.toReview, 0));
    }
    const everyone = MOCK_IMPLEMENTERS.reduce((n, i) => n + workloadFor(records, i.id, NOW).rows.length, 0);
    expect(everyone).toBe(records.filter(open).length);
  });

  it('puts records with answers waiting for review first', () => {
    for (const imp of MOCK_IMPLEMENTERS) {
      const { rows } = workloadFor(records, imp.id, NOW);
      for (let i = 1; i < rows.length; i++) expect(rows[i - 1].toReview).toBeGreaterThanOrEqual(rows[i].toReview);
    }
  });

  it('shows what waits on the reviewer, what waits on the customer and what needs fixing', () => {
    const riverbend = workRow(records.find((r) => r.districtName === 'Riverbend USD')!, NOW);
    expect(riverbend.toReview).toBeGreaterThan(0); // everything submitted, nothing approved yet
    const cedar = workRow(records.find((r) => r.districtName === 'Cedar Valley SD')!, NOW);
    expect(cedar.returned).toBeGreaterThan(0);
    expect(cedar.waitingOnCustomer).toBeGreaterThan(0);
    expect(cedar.overdue).toBe(true);
    const oakmont = workRow(records.find((r) => r.districtName === 'Oakmont ISD')!, NOW);
    expect(oakmont.failedSettings).toBeGreaterThan(0);
    expect(oakmont.toReview).toBe(0); // all approved
  });

  it('an implementer with no open records has an empty workload', () => {
    expect(workloadFor(records, 'imp-nobody', NOW).rows).toEqual([]);
  });
});

describe('contact the customer (UI only)', () => {
  const cedar = records.find((r) => r.districtName === 'Cedar Valley SD')!;
  it('drafts a message from what is outstanding and records the contact without changing the record', () => {
    expect(contactDraft(cedar, 'Email')).toMatch(/Cedar Valley SD/);
    expect(contactDraft(cedar, 'Email')).toMatch(/sent back/);
    const o = contactCustomer(cedar, 'Email', 'Hello', { actor: 'Tester', now: NOW });
    expect(o.ok && o.events[0].action).toBe('Email to customer (mock)');
    expect(o.ok && o.record.checklist).toEqual(cedar.checklist);
  });
  it('needs a message and an open record', () => {
    expect(contactCustomer(cedar, 'Phone', '  ', { actor: 'T', now: NOW }).ok).toBe(false);
    expect(contactCustomer({ ...cedar, status: 'Closed' }, 'Phone', 'x', { actor: 'T', now: NOW }).ok).toBe(false);
  });
});

describe('Settings and imports focus', () => {
  it('includes imports not yet verified, matching the Imports open column', () => {
    const now = new Date().toISOString();
    const rows = createSeed().records.filter((r) => r.status === 'Draft' || r.status === 'Active').map((r) => workRow(r, now));
    const onlyImports = rows.find((w) => w.importsOpen > 0 && w.toApply + w.failedSettings + w.manualTasks + w.failedImports === 0);
    expect(onlyImports).toBeDefined();
    expect(hasSettingsOrImportsWork(onlyImports!)).toBe(true);
  });
});
