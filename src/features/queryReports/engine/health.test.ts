import { describe, expect, it } from 'vitest';
import { SAMPLE_REPORTS } from '../data/sampleContent';
import { findColumn, findTable } from './dictionary';
import { assessReport, columnRef, friendlyIssues, type ValidationInput } from './health';
import { effectOf, strongestChange, summarizeImpact } from './impact';
import { QR_DEMO_NOW } from './demoClock';
import { loadTestDictionary } from './testFixtures';

const input = (id: string): ValidationInput => {
  const r = SAMPLE_REPORTS.find((x) => x.id === id)!;
  return { id: r.id, name: r.name, mode: r.mode, scopeLevel: r.global ? 'Global' : 'District', regionIds: r.regionIds, visual: r.visual ?? null, sqlText: r.sqlText ?? null, parameters: r.parameters };
};

describe('report health (brief: Report health items 4 and 5)', () => {
  it('Healthy: a report that compiles for everyone, with its dependency index', () => {
    const dict = loadTestDictionary();
    const h = assessReport(input('qr_0001'), dict, [], QR_DEMO_NOW);
    expect(h.status).toBe('Healthy');
    expect(h.dependencies?.tables).toContain('dbo.DE_ImportHeader');
  });

  it('Needs attention: a report that uses PII columns works for CyberSoft but not for district users', () => {
    const h = assessReport(input('qr_0007'), loadTestDictionary(), [], QR_DEMO_NOW);
    expect(h.status).toBe('Needs attention');
    expect(h.issues.length).toBeGreaterThan(0);
  });

  it('Broken: SQL that names a column that no longer exists', () => {
    const h = assessReport(input('qr_0008'), loadTestDictionary(), [], QR_DEMO_NOW);
    expect(h.status).toBe('Broken');
    expect(h.dependencies).toBeNull();
  });

  it('Broken after a column is blocked in the Data Dictionary, and Healthy again when it is not', () => {
    const dict = loadTestDictionary();
    expect(assessReport(input('qr_0014'), dict, [], QR_DEMO_NOW).status).toBe('Healthy');
    findColumn(findTable(dict, 'DE_Vendor')!, 'Description')!.visibility = 'Blocked';
    const h = assessReport(input('qr_0014'), dict, [], QR_DEMO_NOW);
    expect(h.status).toBe('Broken');
    expect(h.issues.join(' ')).toMatch(/Description|block/i);
  });

  it('Needs attention (not Broken) after a column is Hidden: district users lose it, CyberSoft keeps it', () => {
    const dict = loadTestDictionary();
    findColumn(findTable(dict, 'DE_Vendor')!, 'Description')!.visibility = 'Hidden';
    expect(assessReport(input('qr_0014'), dict, [], QR_DEMO_NOW).status).toBe('Needs attention');
  });
});

describe('impact of a rule change (brief A3)', () => {
  it('Blocked breaks; Hidden and PII need attention', () => {
    expect(effectOf('Blocked')).toBe('Breaks');
    expect(effectOf('Hidden')).toBe('Needs attention');
    expect(effectOf('PII')).toBe('Needs attention');
    expect(strongestChange(['Hidden', 'Blocked'])).toBe('Blocked');
  });
  it('says "Used by 14 reports, 3 schedules, 2 templates"', () => {
    const mk = (n: number, kind: 'Report' | 'Template', scheduled = false) => Array.from({ length: n }, (_, i) => ({ id: `${kind}${i}${scheduled}`, name: 'x', kind, ownerName: null, scheduled, distributed: false, uses: [] }));
    const list = [...mk(11, 'Report'), ...mk(3, 'Report', true), ...mk(2, 'Template')];
    expect(summarizeImpact(list, 'Hidden').text).toBe('Used by 14 reports, 3 schedules, 2 templates');
  });
});

describe('one friendly wording for why a report is unhealthy (Prompt 5 items 38 and 39)', () => {
  it('names the column by its dictionary friendly name with the raw name in brackets', () => {
    const dict = loadTestDictionary();
    expect(columnRef(dict, 'dbo.DE_Vendor', 'Description')).toBe('Description (DE_Vendor.Description)');
    const col = findColumn(findTable(dict, 'DE_Vendor')!, 'Description')!;
    const before = col.friendlyName;
    col.friendlyName = 'Vendor notes';
    expect(columnRef(dict, 'DE_Vendor', 'Description')).toBe('Vendor notes (DE_Vendor.Description)');
    col.friendlyName = before; // the test dictionary is shared between tests
  });
  it('says what happened for blocked, missing, PII and hidden columns, whatever order the engine reports them', () => {
    const dict = loadTestDictionary();
    findColumn(findTable(dict, 'DE_Vendor')!, 'Description')!.visibility = 'Blocked';
    findColumn(findTable(dict, 'DE_Vendor')!, 'Status')!.visibility = 'Hidden';
    const issues = friendlyIssues([
      { severity: 'error', code: 'BLOCKED', message: 'x', table: 'DE_Vendor', column: 'Description' },
      { severity: 'error', code: 'BLOCKED', message: 'x', table: 'DE_Vendor', column: 'Status' },
      { severity: 'error', code: 'UNKNOWN', message: "Column VendorCode isn't in DE_Vendor." },
    ], dict);
    expect(issues).toEqual([
      'Description (DE_Vendor.Description) is blocked in the Data Dictionary.',
      'Vendor Code (DE_Vendor.VendorCode) no longer exists.',
      'Status (DE_Vendor.Status) is hidden from district users.',
    ]);
  });
  it('gives the same text for a report whether it was seeded or validated', () => {
    const dict = loadTestDictionary();
    expect(assessReport(input('qr_0008'), dict, [], QR_DEMO_NOW).issues).toEqual(['Vendor Code (DE_Vendor.VendorCode) no longer exists.']);
    expect(assessReport(input('qr_0007'), dict, [], QR_DEMO_NOW).issues[0]).toMatch(/^Uses PII columns: First Name \(DE_UserImport\.FirstName\)/);
  });
});
