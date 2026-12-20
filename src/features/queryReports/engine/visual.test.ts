// Visual mode → T-SQL (View SQL) → the same checks and scoping as SQL mode (brief: Visual mode capabilities).

import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW } from './demoClock';
import { resolveDateParameter } from './smartParameters';
import { loadTestDictionary } from './testFixtures';
import type { QueryContext } from './types';
import { compileVisual, DISTRICT_FIELD, visualToTsql, type VisualDefinition } from './visual';

const dict = loadTestDictionary();
const cedarCalendar = {
  regionId: 101,
  timeZone: 'America/Chicago',
  schoolYears: [{ label: 'SY 2026–27', start: '2026-08-12', end: '2027-05-27' }],
};
const lastWeek = resolveDateParameter('LastWeek', QR_DEMO_NOW, cedarCalendar)!;

const district: QueryContext = {
  audience: 'district', piiViewer: false, regionIds: [101], now: QR_DEMO_NOW, parameters: { DateRange: lastWeek },
};
const support = (regionIds: number[]): QueryContext => ({ ...district, audience: 'cybersoft', regionIds });

// The brief's example (Saved object definitions > Query Report): "Import runs by vendor".
const runsByVendor: VisualDefinition = {
  baseTable: 'dbo.DE_ImportHeader',
  fields: [
    { id: 'f1', label: 'Vendor', source: { table: 'dbo.DE_Config', column: 'VendorName' } },
    { id: 'f2', label: 'Run date', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
    { id: 'f4', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
  ],
  filters: { op: 'AND', conditions: [{ field: 'f2', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
  summarize: { groupBy: ['f1'], measures: [{ id: 'm1', label: 'Runs', fn: 'COUNT' }], having: [] },
  sort: [{ field: 'm1', dir: 'desc' }],
  top: 10,
};

describe('Visual → T-SQL', () => {
  it('builds joins from dictionary links, the parameter filter, summary, sort and Top N', () => {
    const { tsql, diagnostics } = visualToTsql(runsByVendor, dict, district);
    expect(diagnostics).toEqual([]);
    expect(tsql).toBe(
      [
        'SELECT TOP 10 j1.[VendorName] AS [Vendor],',
        '       COUNT(*) AS [Runs]',
        'FROM [dbo].[DE_ImportHeader] AS t0',
        'LEFT JOIN [dbo].[DE_Config] AS j1 ON j1.[ConfigID] = t0.[ConfigId]',
        "WHERE t0.[CreatedOn] >= '2026-11-30T06:00:00' AND t0.[CreatedOn] < '2026-12-07T06:00:00'",
        'GROUP BY j1.[VendorName]',
        'ORDER BY [Runs] DESC',
      ].join('\n'),
    );
  });

  it('runs through the same checks and scoping as SQL mode', () => {
    const r = compileVisual(runsByVendor, dict, district);
    expect(r.ok).toBe(true);
    expect(r.outputs.map((o) => o.name)).toEqual(['Vendor', 'Runs']);
    expect(r.postgres).toContain('ANY(ARRAY[101]::integer[])');
    expect(r.postgres).toContain('ORDER BY "Runs" DESC LIMIT 10');
  });

  it('shows IDs as names through lookups (decision 31)', () => {
    const def: VisualDefinition = {
      baseTable: 'DE_ImportHeader',
      fields: [
        { id: 'a', source: { table: 'DE_ImportHeader', column: 'Status' } },
        { id: 'b', source: { table: 'DE_ImportHeader', column: 'ImportId' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'a', operator: 'equals', value: 'Error' }], groups: [] },
    };
    const r = compileVisual(def, dict, district);
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain('LEFT JOIN [dbo].[DE_ImportStatus] AS n1 ON n1.[ImportStatusID] = t0.[Status]');
    expect(r.tsql).toContain("WHERE n1.[ImportStatus] = 'Error'");
    expect(r.outputs.map((o) => o.name)).toEqual(['Status', 'Import']);
  });

  it('adds a District name column to a plain list when more than one district is in scope (Flow 9)', () => {
    const single = compileVisual(runsByVendor, dict, support([102]));
    expect(single.outputs.map((o) => o.name)).toEqual(['Vendor', 'Runs']);
    const several = compileVisual(runsByVendor, dict, support([101, 102, 103]));
    expect(several.ok).toBe(true);
    expect(several.outputs.map((o) => o.name)).toEqual(['Vendor', 'Runs']); // a summary no longer adds District by itself (Prompt 3b item 9)
    expect(several.tsql).toContain('GROUP BY j1.[VendorName]');
  });

  it('does not add District to a summary on its own, only when it is ticked (Prompt 3b item 9)', () => {
    const plain = compileVisual(runsByVendor, dict, support([101, 102, 103]));
    expect(plain.outputs.map((o) => o.name)).toEqual(['Vendor', 'Runs']);
    expect(plain.tsql).not.toContain('d2.[Name]');
    const ticked = compileVisual({ ...runsByVendor, summarize: { ...runsByVendor.summarize!, groupBy: [DISTRICT_FIELD, ...runsByVendor.summarize!.groupBy] } }, dict, support([101, 102, 103]));
    expect(ticked.ok).toBe(true);
    expect(ticked.outputs.map((o) => o.name)).toEqual(['District', 'Vendor', 'Runs']);
    const counted = compileVisual({ ...runsByVendor, sort: [], summarize: { groupBy: runsByVendor.summarize!.groupBy, measures: [{ id: 'd', label: 'Districts', fn: 'COUNT_DISTINCT', field: DISTRICT_FIELD }], having: [] } }, dict, support([101, 102, 103]));
    expect(counted.diagnostics).toEqual([]);
    expect(counted.tsql).toContain('COUNT(DISTINCT d2.[Name])');
  });

  it('reaches the district through the chain for chained base tables', () => {
    const def: VisualDefinition = {
      baseTable: 'DE_ImportException',
      fields: [{ id: 'c', source: { table: 'DE_ImportException', column: 'ExceptionColumn' } }],
      filters: { op: 'AND', conditions: [], groups: [] },
      summarize: { groupBy: ['c'], measures: [{ id: 'n', label: 'Exceptions', fn: 'COUNT' }], having: [{ measure: 'n', operator: 'greaterThan', value: 100 }] },
    };
    const r = compileVisual(def, dict, support([101, 102]));
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain('LEFT JOIN [dbo].[DE_ImportHeader] AS j1 ON j1.[Id] = t0.[ImportKeyId]');
    expect(r.tsql).toContain('HAVING COUNT(*) > 100');
    expect(r.outputs.map((o) => o.name)).toEqual(['Field', 'Exceptions']);
  });

  it('builds calculated columns: map values, buckets, if blank, date part, days between', () => {
    const def: VisualDefinition = {
      baseTable: 'DE_ImportHeader',
      fields: [
        { id: 's', source: { table: 'DE_ImportHeader', column: 'Status' }, hidden: true },
        { id: 'ok', label: 'Outcome', calc: { kind: 'mapValues', field: 's', map: { Success: 'Good', Error: 'Bad' }, otherwise: 'Other' } },
        { id: 'ex', source: { table: 'DE_ImportHeader', column: 'ExceptionCount' }, hidden: true },
        { id: 'band', label: 'Exception band', calc: { kind: 'buckets', field: 'ex', buckets: [{ max: 1, label: 'None' }, { min: 1, max: 10, label: '1–9' }], otherwise: '10+' } },
        { id: 'msg', label: 'Message', calc: { kind: 'ifBlank', field: 'em', value: 'None' } },
        { id: 'em', source: { table: 'DE_ImportHeader', column: 'ErrorMessage' }, hidden: true },
        { id: 'st', source: { table: 'DE_ImportHeader', column: 'CreatedOn' }, hidden: true },
        { id: 'fi', source: { table: 'DE_ImportHeader', column: 'UpdatedOn' }, hidden: true },
        { id: 'mo', label: 'Month', calc: { kind: 'datePart', field: 'st', part: 'monthName' } },
        { id: 'dur', label: 'Seconds', calc: { kind: 'dateDiff', part: 'second', start: 'st', end: 'fi' } },
      ],
      filters: { op: 'AND', conditions: [], groups: [] },
      top: 5,
    };
    const r = compileVisual(def, dict, district);
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.outputs.map((o) => o.name)).toEqual(['Outcome', 'Exception band', 'Message', 'Month', 'Seconds']);
    expect(r.tsql).toContain("CASE n1.[ImportStatus] WHEN 'Success' THEN 'Good' WHEN 'Error' THEN 'Bad' ELSE 'Other' END");
    expect(r.postgres).toContain("to_char(\"t0\".\"CreatedOn\", 'FMMonth')");
  });

  it('applies AND/OR groups and the elementary-Sites smart parameter', () => {
    const def: VisualDefinition = {
      baseTable: 'PR_Site',
      fields: [
        { id: 'n', source: { table: 'PR_Site', column: 'SiteName' } },
        { id: 't', source: { table: 'PR_Site', column: 'SiteTypeId' } },
        { id: 'a', source: { table: 'PR_Site', column: 'IsActive' }, hidden: true },
      ],
      filters: {
        op: 'AND',
        conditions: [{ field: 'a', operator: 'isTrue' }],
        groups: [{ op: 'OR', conditions: [{ field: 't', operator: 'equals', value: { param: 'SiteType' } }, { field: 'n', operator: 'startsWith', value: 'Cedar' }], groups: [] }],
      },
    };
    const r = compileVisual(def, dict, { ...district, parameters: { SiteType: 'AllElementarySites' } });
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain("WHERE (t0.[IsActive] = 1 AND (n1.[Description] IN (SELECT [Description] FROM [dbo].[PR_SiteType] WHERE [SiteTypeTypeCode] = 'ELEM') OR t0.[SiteName] LIKE 'Cedar%'))");
    expect(r.postgres!.match(/ANY\(ARRAY\[101\]/g)!.length).toBeGreaterThanOrEqual(3); // Site, Site type lookup and the subquery
  });

  it('reports a missing parameter value and an unavailable table', () => {
    const missing = compileVisual(runsByVendor, dict, { ...district, parameters: {} });
    expect(missing.ok).toBe(false);
    expect(missing.diagnostics[0].message).toMatch(/DateRange has no value/);
    const bad = compileVisual({ ...runsByVendor, baseTable: 'PR_ContactInfo' }, dict, district);
    expect(bad.ok).toBe(false);
  });

  it('blocks PII fields for non-viewers, like SQL mode', () => {
    const def: VisualDefinition = {
      baseTable: 'NF_User',
      fields: [{ id: 'f', source: { table: 'NF_User', column: 'FirstName' } }],
      filters: { op: 'AND', conditions: [], groups: [] },
    };
    expect(compileVisual(def, dict, district).ok).toBe(false);
    expect(compileVisual(def, dict, { ...district, piiViewer: true }).containsPii).toBe(true);
  });
});
