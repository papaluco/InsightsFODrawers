import { describe, expect, it } from 'vitest';
import { compileVisual, type VisualDefinition } from './visual';
import { QR_DEMO_NOW } from './demoClock';
import { translateFormula } from './formula';
import { loadTestDictionary } from './testFixtures';
import type { QueryContext } from './types';

const refs: Record<string, string> = { status: 't0.[Status]', name: 't0.[Name]', count: 't0.[Count]' };
const resolve = (l: string) => refs[l.toLowerCase()] ?? null;

describe('Excel-style formulas → T-SQL', () => {
  it('translates the brief example IF([Status]="A", "Apple", "Other")', () => {
    expect(translateFormula('IF([Status]="A", "Apple", "Other")', resolve)).toEqual({ ok: true, tsql: "IIF((t0.[Status])='A', 'Apple', 'Other')" });
  });
  it('translates & to +, == to =, != to <>, and Excel function names', () => {
    expect(translateFormula('[Name] & " (" & [Count] & ")"', resolve)).toEqual({ ok: true, tsql: "(t0.[Name]) + ' (' + (t0.[Count]) + ')'" });
    expect(translateFormula('MID([Name], 2, 3)', resolve)).toEqual({ ok: true, tsql: 'SUBSTRING((t0.[Name]), 2, 3)' });
    expect(translateFormula('FIND("x", [Name])', resolve)).toEqual({ ok: true, tsql: "CHARINDEX('x', (t0.[Name]))" });
    expect(translateFormula('TEXT([Count], "#,##0")', resolve)).toEqual({ ok: true, tsql: "FORMAT((t0.[Count]), '#,##0')" });
    expect(translateFormula('IF([Count]!=0, 1, 0)', resolve)).toEqual({ ok: true, tsql: 'IIF((t0.[Count])<>0, 1, 0)' });
  });
  it('translates TODAY() and ISBLANK()', () => {
    expect(translateFormula('TODAY()', resolve)).toEqual({ ok: true, tsql: 'CAST(GETDATE() AS date)' });
    expect(translateFormula('IF(ISBLANK([Name]), "none", [Name])', resolve)).toEqual({ ok: true, tsql: "IIF(((t0.[Name]) IS NULL), 'none', (t0.[Name]))" });
  });
  it('passes T-SQL catalog functions through', () => {
    expect(translateFormula('DATEADD(day, 7, [Count])', resolve)).toEqual({ ok: true, tsql: 'DATEADD(day, 7, (t0.[Count]))' });
  });
  it('reports clear errors', () => {
    expect(translateFormula('[Nope] + 1', resolve)).toMatchObject({ ok: false, error: 'There is no field named [Nope].', pos: 0 });
    expect(translateFormula('IF([Count] > 1, "a"', resolve)).toMatchObject({ ok: false, error: 'A ( is missing its closing ).' });
    expect(translateFormula('"open', resolve)).toMatchObject({ ok: false, error: 'A text value is missing its closing quote.' });
    expect(translateFormula('   ', resolve)).toMatchObject({ ok: false });
  });
});

describe('transforms and formulas in Visual mode', () => {
  const dict = loadTestDictionary();
  const ctx: QueryContext = { audience: 'district', piiViewer: false, regionIds: [101], now: QR_DEMO_NOW };
  const def = (field: object): VisualDefinition => ({
    baseTable: 'dbo.DE_ImportHeader',
    fields: [{ id: 'f1', label: 'Message', source: { table: 'dbo.DE_ImportHeader', column: 'DisplayErrorMessage' }, ...field }],
    filters: { op: 'AND', conditions: [], groups: [] },
    top: 5,
  });

  it('applies a transform chain in order: trim, then if blank', () => {
    const r = compileVisual(def({ transforms: [{ kind: 'trim' }, { kind: 'ifBlank', value: 'No message' }] }), dict, ctx);
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain("ISNULL(NULLIF(TRIM(t0.[DisplayErrorMessage]), ''), 'No message') AS [Message]");
  });

  it('map values keeps the original when nothing matches, and formula sees [Value]', () => {
    const r = compileVisual(
      def({
        source: { table: 'dbo.DE_ImportHeader', column: 'ExceptionCount' },
        transforms: [{ kind: 'mapValues', rows: [{ when: '0', then: 'None' }] }, { kind: 'formula', expression: 'UPPER([Value])' }],
      }),
      dict,
      ctx,
    );
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain('UPPER((CASE t0.[ExceptionCount] WHEN 0 THEN \'None\' ELSE CAST(t0.[ExceptionCount] AS varchar(4000)) END))');
    expect(r.postgres).toContain('upper(');
  });

  it('date format transform and a formula column built from other columns', () => {
    const r = compileVisual(
      {
        baseTable: 'dbo.DE_ImportHeader',
        fields: [
          { id: 's', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' }, transforms: [{ kind: 'dateFormat', pattern: 'MM/dd/yyyy' }] },
          { id: 'x', label: 'Exceptions', source: { table: 'dbo.DE_ImportHeader', column: 'ExceptionCount' }, hidden: true },
          { id: 'c', label: 'Flag', calc: { kind: 'formula', expression: 'IF([Exceptions] > 0, "Check", "OK")' } },
        ],
        filters: { op: 'AND', conditions: [], groups: [] },
      },
      dict,
      ctx,
    );
    expect(r.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(r.ok).toBe(true);
    expect(r.postgres).toContain("to_char(\"t0\".\"CreatedOn\", 'MM/DD/YYYY')");
    expect(r.fieldLabels).toEqual({ s: 'Run started', c: 'Flag' });
  });

  it('a formula can only call catalog functions', () => {
    const r = compileVisual({ ...def({}), fields: [{ id: 'c', label: 'Bad', calc: { kind: 'formula', expression: 'HOST_NAME()' } }] }, dict, ctx);
    expect(r.ok).toBe(false);
    expect(r.diagnostics.map((d) => d.message).join(' ')).toMatch(/HOST_NAME isn't in the function catalog/);
  });

  it('a multi-value parameter turns = into IN', () => {
    const r = compileVisual(
      {
        baseTable: 'dbo.PR_Site',
        fields: [{ id: 'n', label: 'Site', source: { table: 'dbo.PR_Site', column: 'SiteName' } }],
        filters: { op: 'AND', conditions: [{ field: 'n', operator: 'equals', value: { param: 'Sites' } }], groups: [] },
      },
      dict,
      { ...ctx, parameters: { Sites: ['Alder Elementary', 'Dogwood Elementary'] } },
    );
    expect(r.ok).toBe(true);
    expect(r.tsql).toContain("t0.[SiteName] IN ('Alder Elementary', 'Dogwood Elementary')");
  });
});
