import { describe, expect, it } from 'vitest';
import { compileSql } from '../../engine/compiler';
import { QR_DEMO_NOW } from '../../engine/demoClock';
import { loadTestDictionary } from '../../engine/testFixtures';
import { diagnosticRanges, tablesInQuery } from './SqlEditor';

const dict = loadTestDictionary();
const ctx = { audience: 'district' as const, piiViewer: false, regionIds: [101], now: QR_DEMO_NOW };

describe('SQL editor helpers', () => {
  it('finds tables and aliases in FROM and JOIN', () => {
    const m = tablesInQuery('SELECT * FROM dbo.DE_ImportHeader h JOIN [dbo].[DE_Config] AS c ON c.ConfigID = h.ConfigId WHERE 1=1');
    expect(m.get('h')).toBe('DE_ImportHeader');
    expect(m.get('c')).toBe('DE_Config');
    expect(m.get('de_config')).toBe('DE_Config');
    expect(m.has('on')).toBe(false);
    expect(m.has('where')).toBe(false);
  });

  it('underlines a hidden column wherever it is used, with the compiler\'s message', () => {
    const sql = 'SELECT SiteId AS x, SiteName FROM PR_Site WHERE SiteId > 5';
    const ranges = diagnosticRanges(compileSql(sql, dict, ctx).diagnostics, sql);
    expect(ranges.map((r) => sql.slice(r.from, r.to))).toEqual(['SiteId', 'SiteId']);
    expect(ranges[0].message).toMatch(/SiteId is hidden/);
    expect(ranges[0].severity).toBe('error');
  });

  it('puts a parse error at the place the parser reports', () => {
    const sql = 'SELECT SiteName FROM PR_Site WHERE';
    const diags = compileSql(sql, dict, ctx).diagnostics;
    expect(diags[0].code).toBe('PARSE');
    const [r] = diagnosticRanges(diags, sql);
    expect(r.from).toBeGreaterThanOrEqual(0);
    expect(r.message).toMatch(/couldn't be read/);
  });

  it('puts a blocked keyword where it is typed', () => {
    const sql = 'SELECT 1; DROP TABLE x';
    const diags = compileSql(sql, dict, ctx).diagnostics;
    const ranges = diagnosticRanges(diags, sql);
    expect(ranges.some((r) => sql.slice(r.from).toUpperCase().startsWith('DROP'))).toBe(true);
  });

  it('ignores info notes', () => {
    expect(diagnosticRanges([{ severity: 'info', code: 'INFO', message: 'x' }], 'SELECT 1')).toEqual([]);
  });
});
