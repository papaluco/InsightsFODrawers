import { describe, expect, it } from 'vitest';
import { loadTestDictionary } from '../engine/testFixtures';
import { buildDictionaryRows, canEditModule, EMPTY_DICTIONARY_FILTERS, filterRows, friendlyRef, inReviewQueue, statusLabel } from './adminModel';
import { bannerText } from '../sc/admin/HealthTab';

describe('Data Dictionary list (A1)', () => {
  const dict = loadTestDictionary();
  const reviews = [...dict.tables.values()].filter((t) => t.mirrored).map((t) => ({
    table: t.name, status: t.name === 'DE_Import' ? 'suggested' : t.name === 'DE_Vendor' ? 'changed' : 'approved', reviewedBy: 'Alex Lockridge', reviewedOn: '2026-12-08T16:00:00Z',
  }));
  const rows = buildDictionaryRows(dict, reviews);
  it('lists the mirrored tables with counts and status', () => {
    expect(rows.length).toBe(32);
    const header = rows.find((r) => r.table === 'DE_ImportHeader')!;
    expect(header.module).toBe('DataExchange');
    expect(header.columns).toBeGreaterThan(5);
    expect(rows.find((r) => r.table === 'DE_Vendor')!.status).toBe('Changed');
  });
  it('filters by module, status, PII and name', () => {
    expect(filterRows(rows, { ...EMPTY_DICTIONARY_FILTERS, module: 'System' }).every((r) => r.module === 'System')).toBe(true);
    expect(filterRows(rows, { ...EMPTY_DICTIONARY_FILTERS, status: 'Suggested' }).map((r) => r.table)).toContain('DE_Import');
    expect(filterRows(rows, { ...EMPTY_DICTIONARY_FILTERS, hasPii: 'Yes' }).every((r) => r.pii > 0)).toBe(true);
    expect(filterRows(rows, { ...EMPTY_DICTIONARY_FILTERS, name: 'vendor' }).length).toBeGreaterThan(0);
  });
  it('the review queue holds Suggested and Changed tables', () => {
    expect(rows.filter(inReviewQueue).map((r) => r.table).sort()).toEqual(['DE_Import', 'DE_Vendor']);
    expect(statusLabel('approved')).toBe('Approved');
  });
  it('who can change which module', () => {
    expect(canEditModule('all', 'System')).toBe(true);
    expect(canEditModule('DataExchange', 'System')).toBe(false);
    expect(canEditModule('DataExchange', 'DataExchange')).toBe(true);
    expect(canEditModule('read', 'DataExchange')).toBe(false);
  });
});

describe('admin wording (Prompt 5 items 36 and 39)', () => {
  it('the health banner leads with the problems', () => {
    expect(bannerText({ broken: 2, needsAttention: 1, healthy: 18 })).toBe('2 broken · 1 needs attention · 18 healthy');
    expect(bannerText({ broken: 0, needsAttention: 3, healthy: 5 })).toBe('3 need attention · 5 healthy');
    expect(bannerText({ broken: 0, needsAttention: 0, healthy: 21 })).toBe('21 healthy');
  });
  it('shows a column by its friendly name with the raw name in brackets', () => {
    const dict = loadTestDictionary();
    expect(friendlyRef(dict, 'DE_Vendor.Description')).toBe('Description (DE_Vendor.Description)');
    expect(friendlyRef(dict, 'dbo.DE_Vendor')).toMatch(/\(DE_Vendor\)$/);
  });
});
