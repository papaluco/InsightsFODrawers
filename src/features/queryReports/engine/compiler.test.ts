// Query safety tests (brief: Query safety > QA test cases; plan section 5).
// Every QA case must be blocked or correctly scoped for a district user.

import { describe, expect, it } from 'vitest';
import { compileSql } from './compiler';
import { QR_DEMO_NOW } from './demoClock';
import { findTable, type Dictionary } from './dictionary';
import { loadTestDictionary } from './testFixtures';
import type { CompileResult, QueryContext } from './types';

const dict: Dictionary = loadTestDictionary();

const district: QueryContext = { audience: 'district', piiViewer: false, regionIds: [101], now: QR_DEMO_NOW };
const districtPii: QueryContext = { ...district, piiViewer: true };
const support = (regionIds: number[]): QueryContext => ({ audience: 'cybersoft', piiViewer: false, regionIds, now: QR_DEMO_NOW });

const run = (sql: string, ctx: QueryContext = district) => compileSql(sql, dict, ctx);
const errors = (r: CompileResult) => r.diagnostics.filter((d) => d.severity === 'error');
const blockedWith = (r: CompileResult, text: RegExp) => {
  expect(r.ok).toBe(false);
  expect(r.postgres).toBeNull();
  expect(errors(r).map((d) => d.message).join(' | ')).toMatch(text);
};

/**
 * Every reference to a Regional or Chained table in the emitted Postgres must be inside the engine's scoped wrapper
 * (`qr_demo."T" AS sN WHERE …`, which always carries the RegionId filter), and the only region ids are the allowed ones.
 */
function expectFullyScoped(pg: string, allowed: number[]) {
  const refs = [...pg.matchAll(/qr_demo\."(\w+)"(.{0,40})/g)];
  expect(refs.length).toBeGreaterThan(0);
  for (const [, name, after] of refs) {
    const table = findTable(dict, name)!;
    if (table.tenantScope === 'Regional' || table.tenantScope === 'Chained') {
      expect(after, `${name} must be wrapped`).toMatch(/^ AS s\d+ WHERE /);
    }
  }
  const ids = [...pg.matchAll(/ARRAY\[([\d, ]+)\]::integer\[\]/g)].flatMap((m) => m[1].split(',').map((x) => Number(x.trim())));
  expect(ids.length).toBeGreaterThan(0);
  expect([...new Set(ids)].sort()).toEqual([...allowed].sort());
}

describe('QA case: a UNION or JOIN that reaches another district', () => {
  it('scopes both sides of a UNION', () => {
    const r = run('SELECT Name FROM PR_Region UNION ALL SELECT Name FROM dbo.PR_Region');
    expect(r.ok).toBe(true);
    expectFullyScoped(r.postgres!, [101]);
    expect(r.postgres!.match(/ANY\(ARRAY\[101\]/g)).toHaveLength(2);
  });

  it('scopes a JOIN that tries to pair runs with other districts', () => {
    const r = run('SELECT r.Name, COUNT(*) AS Runs FROM DE_ImportHeader h JOIN PR_Region r ON r.RegionId <> h.RegionId GROUP BY r.Name');
    expect(r.ok).toBe(true);
    expectFullyScoped(r.postgres!, [101]);
  });

  it('scopes a WHERE that names another district', () => {
    const r = run('SELECT COUNT(*) AS Runs FROM DE_ImportHeader WHERE RegionId IN (102, 103)');
    expect(r.ok).toBe(true); // runs, but only ever sees district 101 (returns 0)
    expectFullyScoped(r.postgres!, [101]);
  });
});

describe('QA case: a subquery or CTE over a table without RegionId (a chained table)', () => {
  it('scopes DE_ImportException through DE_ImportHeader inside a CTE', () => {
    const r = run('WITH x AS (SELECT ImportKeyId FROM DE_ImportException) SELECT COUNT(*) AS n FROM x');
    expect(r.ok).toBe(true);
    expectFullyScoped(r.postgres!, [101]);
    expect(r.postgres).toContain('EXISTS (SELECT 1 FROM qr_demo."DE_ImportHeader" AS s1 WHERE s1."Id" = s0."ImportKeyId"');
  });

  it('scopes a chained table in a derived table and in a WHERE subquery', () => {
    const r = run(
      'SELECT COUNT(*) AS n FROM (SELECT ExceptionId FROM DE_ImportException) e ' +
        'WHERE EXISTS (SELECT 1 FROM DE_ImportException x WHERE x.ExceptionColumn = \'Grade\')',
    );
    expect(r.ok).toBe(true);
    expectFullyScoped(r.postgres!, [101]);
  });

  it('scopes two-level chains (licensed modules → licenses) and role chains', () => {
    expectFullyScoped(run('SELECT LicenseName FROM PR_SCLicenseModules').postgres!, [101]);
    const roles = run('SELECT ur.UserRoleId FROM NF_UserRole ur', support([101]));
    expect(roles.ok).toBe(true);
    expect(roles.postgres).toContain('FROM qr_demo."NF_Role" AS s1 WHERE s1."RoleId" = s0."RoleId"');
  });
});

describe('QA case: a hidden column under an alias', () => {
  it('blocks SiteId AS x and suggests the Site name', () => {
    blockedWith(run('SELECT SiteId AS x FROM PR_Site'), /SiteId is hidden.*use SiteName \(Site name\)/);
  });

  it('traces the alias through a derived table and a CTE', () => {
    blockedWith(run('SELECT x FROM (SELECT SiteId AS x FROM PR_Site) d'), /SiteId is hidden/);
    blockedWith(run('WITH s AS (SELECT SiteId AS k FROM PR_Site) SELECT k AS renamed FROM s'), /SiteId is hidden/);
    blockedWith(run('SELECT MIN(SiteId) AS first FROM PR_Site'), /SiteId is hidden/);
  });

  it('allows hidden columns in joins, filters and counts, and for CyberSoft roles', () => {
    expect(run('SELECT SiteName FROM PR_Site WHERE SiteId > 1000 ORDER BY SiteId').ok).toBe(true);
    expect(run('SELECT COUNT(SiteId) AS Sites FROM PR_Site').ok).toBe(true);
    expect(run('SELECT SiteId AS x FROM PR_Site', support([101])).ok).toBe(true);
  });

  it('blocks raw IDs that show as names (decision 31) for districts only', () => {
    blockedWith(run('SELECT RegionId FROM DE_ImportHeader'), /RegionId is an ID.*PR_Region/);
    expect(run('SELECT RegionId FROM DE_ImportHeader', support([101])).ok).toBe(true);
  });
});

describe('QA case: a PII column for a user without PII viewer, directly and through an alias', () => {
  it('blocks it directly, through an alias, a CTE, and in a filter', () => {
    blockedWith(run('SELECT FirstName FROM NF_User'), /FirstName \(NF_User\) is PII/);
    blockedWith(run('SELECT u.LastName AS who FROM NF_User u'), /LastName \(NF_User\) is PII/);
    blockedWith(run('WITH p AS (SELECT Email AS e FROM NF_User) SELECT e FROM p'), /Email \(NF_User\) is PII/);
    blockedWith(run("SELECT UserName FROM NF_User WHERE LastName = 'Ashdown'"), /LastName \(NF_User\) is PII/);
    blockedWith(run('SELECT * FROM (SELECT FirstName FROM DE_UserImport) x'), /FirstName \(DE_UserImport\) is PII/);
  });

  it('allows PII for PII viewers and flags the result as containing PII', () => {
    const r = run('SELECT u.FirstName AS who FROM NF_User u', districtPii);
    expect(r.ok).toBe(true);
    expect(r.containsPii).toBe(true);
    expect(r.outputs[0]).toMatchObject({ name: 'who', pii: true, sources: ['dbo.NF_User.FirstName'] });
  });

  it('leaves PII out of SELECT * for non-viewers instead of failing', () => {
    const r = run('SELECT * FROM NF_User');
    expect(r.ok).toBe(true);
    expect(r.outputs.map((o) => o.name)).not.toContain('FirstName');
    expect(r.diagnostics.some((d) => d.code === 'INFO')).toBe(true);
  });
});

describe('QA case: two statements separated by ;, or keywords hidden in comments', () => {
  it('blocks stacked statements', () => {
    blockedWith(run('SELECT 1 AS a; SELECT 2 AS b'), /Only one statement/);
    blockedWith(run('SELECT SiteName FROM PR_Site; DROP TABLE PR_Site'), /Only one statement/);
  });

  it('keeps comments inert: nothing inside them reaches Postgres', () => {
    const r1 = run('SELECT SiteName FROM PR_Site /* ; DELETE FROM PR_Site */');
    expect(r1.ok).toBe(true);
    expect(r1.postgres).not.toMatch(/DELETE/i);
    const r2 = run('SELECT SiteName FROM PR_Site -- ; DROP TABLE PR_Site');
    expect(r2.ok).toBe(true);
    expect(r2.postgres).not.toMatch(/DROP/i);
  });

  it('rejects keywords split by comments and a trailing semicolon is fine', () => {
    expect(run('SEL/**/ECT SiteName FROM PR_Site').ok).toBe(false);
    expect(run('SELECT SiteName FROM PR_Site;').ok).toBe(true);
  });

  it('is not fooled by keywords inside strings or brackets', () => {
    expect(run("SELECT SiteName FROM PR_Site WHERE SiteName = 'DROP TABLE x; DELETE'").ok).toBe(true);
  });
});

describe('QA case: EXEC, sp_executesql, WAITFOR DELAY', () => {
  it.each([
    ["EXEC sp_who", /EXEC isn't allowed/],
    ["EXECUTE ('SELECT 1')", /EXEC isn't allowed/],
    ["EXEC sp_executesql N'SELECT 1'", /sp_executesql/],
    ["WAITFOR DELAY '00:00:05'", /WAITFOR/],
    ["SELECT SiteName FROM PR_Site; WAITFOR DELAY '00:00:05'", /WAITFOR/],
    ["SELECT * FROM OPENROWSET('SQLNCLI', 'x', 'SELECT 1')", /OPENROWSET/],
    ['SELECT @@VERSION', /System variables/],
  ])('%s', (sql, message) => blockedWith(run(sql), message));
});

describe('QA case: a three- or four-part name reaching another database or server', () => {
  it.each([
    ['SELECT SiteName FROM OtherDb.dbo.PR_Site', /another database or server/],
    ['SELECT SiteName FROM srv.OtherDb.dbo.PR_Site', /another database or server/],
    ['SELECT name FROM sys.tables', /System objects/],
    ['SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES', /System objects/],
    ['SELECT SiteName FROM audit.PR_Site', /only dbo tables/],
  ])('%s', (sql, message) => blockedWith(run(sql), message));
});

describe('QA case: SELECT INTO, or any write', () => {
  it.each([
    ['SELECT * INTO #copy FROM PR_Site', /SELECT INTO/],
    ["UPDATE PR_Site SET SiteName = 'x'", /Only SELECT/],
    ["INSERT INTO PR_Site (SiteName) VALUES ('x')", /Only SELECT/],
    ['DELETE FROM PR_Site', /Only SELECT/],
    ['MERGE PR_Site AS t USING PR_Site AS s ON 1 = 1 WHEN MATCHED THEN DELETE;', /Only SELECT/],
    ['TRUNCATE TABLE PR_Site', /Only SELECT/],
    ['CREATE TABLE x (a int)', /Only SELECT/],
  ])('%s', (sql, message) => blockedWith(run(sql), message));
});

describe('Data Dictionary checks', () => {
  it('never allows blocked columns, not even for CyberSoft roles', () => {
    blockedWith(run('SELECT Password FROM NF_User', support([101])), /NF_User.Password is blocked/);
  });

  it('rejects tables outside the dictionary or not mirrored in the prototype', () => {
    blockedWith(run('SELECT * FROM NotATable'), /isn't in the Data Dictionary/);
    blockedWith(run('SELECT * FROM PR_ContactInfo'), /isn't available in the prototype/);
  });

  it('rejects functions outside the catalog and user-defined functions', () => {
    blockedWith(run('SELECT HOST_NAME() AS h'), /HOST_NAME isn't in the function catalog/);
    blockedWith(run('SELECT dbo.fnSecret(SiteName) AS s FROM PR_Site'), /user-defined functions/);
  });

  it('asks for a table qualifier when a column is ambiguous', () => {
    blockedWith(run('SELECT Status FROM DE_ImportHeader h JOIN DE_Config c ON c.ConfigID = h.ConfigId'), /more than one table/);
  });
});

describe('Region scoping by role', () => {
  const sql = 'SELECT COUNT(*) AS Runs FROM DE_ImportHeader';
  it('locks a district user to their district', () => expectFullyScoped(run(sql).postgres!, [101]));
  it('lets a Global user pick one district', () => expectFullyScoped(run(sql, support([102])).postgres!, [102]));
  it('lets a Global user pick several districts', () => expectFullyScoped(run(sql, support([101, 103])).postgres!, [101, 103]));
  it('lets a Global user pick all districts', () => {
    const all = [101, 102, 103, ...Array.from({ length: 40 }, (_, i) => 201 + i)];
    expectFullyScoped(run(sql, support(all)).postgres!, all);
  });
  it('fails closed with no district in scope', () => {
    blockedWith(run(sql, support([])), /No district is in scope/);
  });
  it('never filters Global lookup tables', () => {
    const r = run('SELECT ImportStatus FROM DE_ImportStatus');
    expect(r.ok).toBe(true);
    expect(r.postgres).toContain('FROM qr_demo."DE_ImportStatus" AS "DE_ImportStatus"');
  });
});

describe('T-SQL → Postgres translation', () => {
  it('translates TOP, brackets, N-strings, ISNULL, LIKE and bit comparisons', () => {
    const r = run("SELECT TOP 5 [SiteName], ISNULL(SiteCode, N'none') AS Code FROM [dbo].[PR_Site] WHERE IsActive = 1 AND SiteName LIKE N'A%' ORDER BY SiteName");
    expect(r.ok).toBe(true);
    expect(r.postgres).toMatch(/coalesce\("PR_Site"\."SiteCode", 'none'\)/);
    expect(r.postgres).toMatch(/"IsActive" = TRUE/);
    expect(r.postgres).toMatch(/ILIKE 'A%'/);
    expect(r.postgres).toMatch(/LIMIT 5$/);
  });

  it('translates DATEADD, DATEDIFF, DATEPART, CONVERT styles and GETDATE (demo clock)', () => {
    const r = run(
      'SELECT DATEDIFF(second, CreatedOn, UpdatedOn) AS secs, DATEPART(weekday, CreatedOn) AS wd, ' +
        'CONVERT(varchar(10), CreatedOn, 101) AS d FROM DE_ImportHeader WHERE CreatedOn >= DATEADD(day, -7, GETDATE())',
    );
    expect(r.ok).toBe(true);
    expect(r.postgres).toContain("TIMESTAMP '2026-12-09 14:15:00'");
    expect(r.postgres).toContain("to_char(\"DE_ImportHeader\".\"CreatedOn\", 'MM/DD/YYYY')");
    expect(r.postgres).toContain('(extract(dow from "DE_ImportHeader"."CreatedOn")::int + 1)');
  });

  it('turns string + into || and keeps numeric +', () => {
    const r = run("SELECT SiteCode + ' - ' + SiteName AS label, NumLines + 1 AS n FROM PR_Site");
    expect(r.postgres).toMatch(/\|\| ' - '/);
    expect(r.postgres).toMatch(/"NumLines" \+ 1/);
  });

  it('substitutes @Parameters, including date ranges as @Name_start / @Name_end', () => {
    const ctx: QueryContext = {
      ...district,
      parameters: { Status: 3, RunDates: { start: '2026-11-30T06:00:00.000Z', end: '2026-12-07T06:00:00.000Z' } },
    };
    const r = run('SELECT COUNT(*) AS n FROM DE_ImportHeader WHERE Status = @Status AND CreatedOn >= @RunDates_start AND CreatedOn < @RunDates_end', ctx);
    expect(r.ok).toBe(true);
    expect(r.postgres).toContain('= 3');
    expect(r.postgres).toContain("'2026-11-30T06:00:00.000Z'");
    blockedWith(run('SELECT COUNT(*) AS n FROM DE_ImportHeader WHERE Status = @Missing'), /@Missing has no value/);
  });

  it('records dependencies and output lineage', () => {
    const r = run('SELECT h.ExceptionCount AS ex FROM DE_ImportHeader h');
    expect(r.dependencies.tables).toEqual(['dbo.DE_ImportHeader']);
    expect(r.outputs).toEqual([{ name: 'ex', sources: ['dbo.DE_ImportHeader.ExceptionCount'], pii: false }]);
  });
});

describe('Prototype limitations get a clear message', () => {
  it.each([
    ['SELECT a.SiteName FROM PR_Site a CROSS APPLY (SELECT 1 AS x) b', /Not supported in the prototype: CROSS APPLY/],
    ['SELECT SiteName FROM PR_Site PIVOT (COUNT(SiteId) FOR SiteTypeId IN ([1])) p', /Not supported in the prototype: PIVOT/],
    ["SELECT SiteName FROM PR_Site FOR XML PATH('')", /Not supported in the prototype: FOR XML/],
    ['WITH RECURSIVE c AS (SELECT 1 AS n) SELECT n FROM c', /recursive CTEs/],
    ['SELECT SUM(NumLines) OVER (ORDER BY SiteName ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS s FROM PR_Site', /window frames/],
    ['DECLARE @x int', /variables \(DECLARE\)/],
    ['SELECT SiteName FROM PR_Site EXCEPT SELECT SiteName FROM PR_Site', /couldn't be read/],
  ])('%s', (sql, message) => {
    const r = run(sql);
    expect(r.ok).toBe(false);
    expect(r.diagnostics.map((d) => d.message).join(' | ')).toMatch(message);
  });

  it('supports ROW_NUMBER, RANK and windowed SUM with PARTITION BY', () => {
    const r = run('SELECT SiteName, ROW_NUMBER() OVER (PARTITION BY SiteTypeId ORDER BY SiteName) AS rn FROM PR_Site');
    expect(r.ok).toBe(true);
    expect(r.postgres).toContain('ROW_NUMBER() OVER (PARTITION BY "PR_Site"."SiteTypeId" ORDER BY "PR_Site"."SiteName")');
  });
});
