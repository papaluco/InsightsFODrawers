import { describe, expect, it } from 'vitest';
import { effectiveVisibility, findColumn, findTable, isUsableTable, linkBetween, moduleForTable, regionColumn } from './dictionary';
import { expandOverrides, type OverridesFile } from './dictionaryOverrides';
import { loadTestDictionary } from './testFixtures';
import overridesFile from '../data/dictionaryOverrides.json';

const dict = loadTestDictionary();
const t = (name: string) => {
  const table = findTable(dict, name);
  if (!table) throw new Error(`missing ${name}`);
  return table;
};

describe('Data Dictionary seed + prototype overrides (plan 3.7)', () => {
  it('loads every dbo table and flags the 32 mirrored ones', () => {
    expect(dict.tables.size).toBeGreaterThan(550);
    expect([...dict.tables.values()].filter((x) => x.mirrored)).toHaveLength(32);
  });

  it('marks every override "PM review required"', () => {
    const rows = expandOverrides(overridesFile as unknown as OverridesFile);
    expect(rows.length).toBeGreaterThan(100);
    expect(rows.every((r) => r.pm_review_required)).toBe(true);
  });

  it('shows the run timestamp (seed hid it as an audit column)', () => {
    const col = findColumn(t('DE_ImportHeader'), 'CreatedOn')!;
    expect(col.visibility).toBe('Visible');
    expect(col.friendlyName).toBe('Run started');
    expect(col.meaning).toBe('Date');
    expect(col.overrides).toContain('de-run-started');
  });

  it('shows import names, status names and the district on runs', () => {
    const h = t('DE_ImportHeader');
    expect(findColumn(h, 'ImportId')!.resolveTo).toEqual({ table: 'dbo.DE_Import', column: 'ImportName' });
    expect(findColumn(h, 'Status')!.resolveTo).toEqual({ table: 'dbo.DE_ImportStatus', column: 'ImportStatus' });
    expect(findColumn(h, 'RegionId')!.meaning).toBe('District');
    expect(linkBetween(dict, h, t('DE_Import'))?.source).toBe('manual');
    expect(linkBetween(dict, h, t('PR_Region'))?.childColumn).toBe('RegionId');
  });

  it('makes import names and SIS providers visible to districts', () => {
    expect(t('DE_Import').tenantScope).toBe('Global');
    expect(t('DE_Import').audience).toBe('District + Support');
    expect(t('DE_SISImport').audience).toBe('District + Support');
  });

  it('scopes DE_Config by its own RegionID and chains the PII staging table through runs', () => {
    expect(t('DE_Config').tenantScope).toBe('Regional');
    expect(regionColumn(t('DE_Config'))?.name).toBe('RegionID');
    expect(t('DE_UserImport').tenantScope).toBe('Chained');
    expect(t('DE_UserImport').regionPath).toEqual(['dbo.DE_UserImport', 'dbo.DE_ImportHeader']);
    expect(linkBetween(dict, t('DE_UserImport'), t('DE_ImportHeader'))?.parentColumn).toBe('Id');
  });

  it('adds Meaning tags (Date, Site, District, Site type, Vendor)', () => {
    const meanings = new Set(
      [...dict.tables.values()].flatMap((x) => x.columns.map((c) => c.meaning)).filter(Boolean),
    );
    expect([...meanings].sort()).toEqual(['Date', 'District', 'Site', 'Site type', 'Vendor']);
  });

  it('treats a show-as-name column whose lookup is not mirrored as Hidden', () => {
    const col = findColumn(t('PR_Site'), 'USDASiteTypeId')!;
    expect(col.visibility).toBe('ResolveToName');
    expect(effectiveVisibility(dict, col)).toBe('Hidden');
  });

  it('keeps blocked and unmirrored tables out of the builder', () => {
    expect(isUsableTable(t('DE_ImportHeader'))).toBe(true);
    expect(isUsableTable(t('PR_ContactInfo'))).toBe(false); // not mirrored
    expect(findColumn(t('NF_User'), 'Password')!.visibility).toBe('Blocked');
  });

  it('maps modules by table prefix (PO decision 14)', () => {
    expect(moduleForTable('DE_ImportHeader')).toBe('DataExchange');
    expect(moduleForTable('PR_Site')).toBe('System');
  });
});
