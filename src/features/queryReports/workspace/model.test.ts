import { describe, expect, it } from 'vitest';
import { findTable } from '../engine/dictionary';
import { loadTestDictionary } from '../engine/testFixtures';
import { buildDataPanel, searchPanel, type PanelNode } from './dataPanel';
import {
  addCondition, addGroup, addSourceField, chooseBase, describeCondition, emptyVisual, fieldRefs, isColumnShown, moduleLocked, moveField, moveSort,
  newParameterFor, operatorsFor, removeCondition, removeField, setSort, syncParameters, updateField,
} from './model';

const dict = loadTestDictionary();
const T = (n: string) => findTable(dict, n)!;
const col = (t: string, c: string) => T(t).columns.find((x) => x.name === c)!;
const district = { audience: 'district' as const, piiViewer: false };
const cs = { audience: 'cybersoft' as const, piiViewer: true };

function add(def = emptyVisual(), root = 'DE_ImportHeader', table = root, column = 'CreatedOn') {
  const r = addSourceField(def, dict, T(root), T(table), col(table, column));
  if (!r.ok) throw new Error(r.message);
  return r.def;
}

describe('Data panel', () => {
  const flat = (nodes: PanelNode[]): PanelNode[] => nodes.flatMap((n) => [n, ...flat(n.linked)]);
  const names = (nodes: PanelNode[]) => nodes.map((n) => n.table.name);

  it('lists the module\'s tables with linked tables nested under them', () => {
    const panel = buildDataPanel(dict, 'DataExchange', district);
    expect(names(panel)).toContain('DE_ImportHeader');
    expect(names(panel)).not.toContain('PR_Site'); // System module
    const header = panel.find((n) => n.table.name === 'DE_ImportHeader')!;
    expect(names(header.linked)).toEqual(expect.arrayContaining(['DE_Config', 'DE_ImportStatus', 'DE_Import', 'DE_ProcessingMethod']));
    expect(header.linked.every((n) => n.root.name === 'DE_ImportHeader')).toBe(true);
  });

  it('shows IDs as names, hides Hidden columns and PII from district users', () => {
    const header = buildDataPanel(dict, 'DataExchange', district).find((n) => n.table.name === 'DE_ImportHeader')!;
    const labels = header.fields.map((f) => f.label);
    expect(labels).toEqual(expect.arrayContaining(['Run started', 'Run finished', 'Import', 'Status', 'District', 'File or API']));
    expect(labels).not.toContain('Id');
    expect(labels.some((l) => l.includes('(ID)'))).toBe(false);
    const users = buildDataPanel(dict, 'System', district).find((n) => n.table.name === 'NF_User')!;
    expect(users.fields.map((f) => f.column.name)).not.toEqual(expect.arrayContaining(['FirstName']));
    expect(users.fields.map((f) => f.column.name)).not.toContain('Password');
  });

  it('PII viewers see PII fields with a PII tag; Blocked columns never appear', () => {
    const users = buildDataPanel(dict, 'System', { audience: 'district', piiViewer: true }).find((n) => n.table.name === 'NF_User')!;
    expect(users.fields.find((f) => f.column.name === 'FirstName')?.tag).toBe('PII');
    expect(users.fields.some((f) => f.column.name === 'Password')).toBe(false);
  });

  it('CyberSoft roles see Hidden columns (tagged) and can add the raw ID behind a name', () => {
    const header = buildDataPanel(dict, 'DataExchange', cs).find((n) => n.table.name === 'DE_ImportHeader')!;
    expect(header.fields.find((f) => f.column.name === 'Id')?.tag).toBe('Hidden');
    const raw = header.fields.find((f) => f.key.endsWith('Status#id'))!;
    expect(raw).toMatchObject({ tag: 'ID', raw: true, label: 'Status (ID)' });
  });

  it('keeps Support-only tables out of the district panel', () => {
    const all = flat(buildDataPanel(dict, 'DataExchange', district)).map((n) => n.table.audience);
    expect(all).not.toContain('Support only');
  });

  it('searches across fields and keeps the nodes above a match', () => {
    const hit = searchPanel(buildDataPanel(dict, 'DataExchange', district), 'vendor');
    expect(hit.length).toBeGreaterThan(0);
    expect(flat(hit).some((n) => n.fields.some((f) => /vendor/i.test(f.label)))).toBe(true);
    expect(searchPanel(buildDataPanel(dict, 'DataExchange', district), 'zzzz')).toEqual([]);
  });
});

describe('columns', () => {
  it('the first field picks the base table; module locks once a column is chosen', () => {
    const def = add();
    expect(def.baseTable).toBe('dbo.DE_ImportHeader');
    expect(def.fields).toEqual([{ id: 'f1', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } }]);
    expect(moduleLocked(emptyVisual())).toBe(false);
    expect(moduleLocked(def)).toBe(true);
  });

  it('a field from a linked table keeps the base; a field the base can\'t reach is refused with a reason', () => {
    const def = add(add(), 'DE_ImportHeader', 'DE_Config', 'VendorName');
    expect(def.baseTable).toBe('dbo.DE_ImportHeader');
    const refused = addSourceField(def, dict, T('DE_Vendor'), T('DE_Vendor'), col('DE_Vendor', 'Name'));
    expect(refused).toMatchObject({ ok: false });
    expect((refused as { message: string }).message).toMatch(/isn't linked to/);
  });

  it('moves the base to the table that reaches the existing ones', () => {
    const lookups = add(emptyVisual(), 'DE_Config', 'DE_Config', 'ConfigName');
    expect(chooseBase(lookups, dict, T('DE_ImportHeader'), T('DE_ImportHeader'))).toEqual({ ok: true, baseTable: 'dbo.DE_ImportHeader' });
  });

  it('checking a column again shows one that was only used for a filter', () => {
    let def = updateField(add(), 'f1', { hidden: true });
    expect(isColumnShown(def, 'dbo.DE_ImportHeader', 'CreatedOn')).toBe(false);
    def = add(def);
    expect(def.fields).toHaveLength(1);
    expect(isColumnShown(def, 'dbo.DE_ImportHeader', 'CreatedOn')).toBe(true);
  });

  it('removing a column used by a filter hides it instead; an unused one goes away and resets the base', () => {
    let def = add(add(), 'DE_ImportHeader', 'DE_ImportHeader', 'ExceptionCount');
    def = addCondition(def, null, { field: 'f2', operator: 'greaterThan', value: 0 });
    expect(fieldRefs(def, 'f2').filters).toBe(true);
    def = removeField(def, 'f2');
    expect(def.fields.find((f) => f.id === 'f2')?.hidden).toBe(true);
    def = removeField(removeField(def, 'f1'), 'f2');
    expect(def.fields.map((f) => f.id)).toEqual(['f2']); // still needed by the filter
  });

  it('removing the last unused column clears the base table', () => {
    expect(removeField(add(), 'f1')).toMatchObject({ baseTable: '', fields: [] });
  });

  it('drag to reorder', () => {
    const def = add(add(add(), 'DE_ImportHeader', 'DE_ImportHeader', 'UpdatedOn'), 'DE_ImportHeader', 'DE_ImportHeader', 'ExceptionCount');
    expect(moveField(def, 'f3', 'f1').fields.map((f) => f.id)).toEqual(['f3', 'f1', 'f2']);
    expect(moveField(def, 'f1', null).fields.map((f) => f.id)).toEqual(['f2', 'f3', 'f1']);
  });

  it('sort: set, change direction keeping the place, reorder, clear', () => {
    let def = add(add(), 'DE_ImportHeader', 'DE_ImportHeader', 'UpdatedOn');
    def = setSort(setSort(def, 'f1', 'asc'), 'f2', 'desc');
    expect(def.sort).toEqual([{ field: 'f1', dir: 'asc' }, { field: 'f2', dir: 'desc' }]);
    expect(setSort(def, 'f1', 'desc').sort![0]).toEqual({ field: 'f1', dir: 'desc' });
    expect(moveSort(def, 'f2', -1).sort!.map((s) => s.field)).toEqual(['f2', 'f1']);
    expect(setSort(def, 'f1', null).sort).toEqual([{ field: 'f2', dir: 'desc' }]);
  });
});

describe('filters', () => {
  it('operators depend on the data type', () => {
    expect(operatorsFor('text')).toContain('contains');
    expect(operatorsFor('text')).not.toContain('greaterThan');
    expect(operatorsFor('number')).toEqual(expect.arrayContaining(['between', 'greaterOrEqual']));
    expect(operatorsFor('date')).not.toContain('contains');
    expect(operatorsFor('bool')).toEqual(['isTrue', 'isFalse', 'isBlank', 'isNotBlank']);
  });

  it('groups: add, fill, and empty groups disappear', () => {
    let def = addGroup(add());
    expect(def.filters.groups).toHaveLength(1);
    def = addCondition(def, 0, { field: 'f1', operator: 'isNotBlank' });
    def = addCondition(def, null, { field: 'f1', operator: 'isBlank' });
    expect(def.filters.groups[0].conditions).toHaveLength(1);
    def = removeCondition(def, { group: 0, index: 0 });
    expect(def.filters.groups).toHaveLength(0);
  });

  it('describes chips the way the brief shows them', () => {
    const def = add(add(), 'DE_ImportHeader', 'DE_ImportHeader', 'Status');
    const params = [newParameterFor('Run dates', 'Date', [])];
    expect(describeCondition(def, dict, { field: 'f1', operator: 'between', value: { param: params[0].name } }, params, () => 'Last week')).toBe('Run started: Last week');
    expect(describeCondition(def, dict, { field: 'f2', operator: 'equals', value: 'Error' }, [])).toBe('Status is Error');
    expect(describeCondition(def, dict, { field: 'f2', operator: 'isBlank' }, [])).toBe('Status is blank');
  });

  it('parameters follow the filters that use them', () => {
    const p = newParameterFor('Run dates', 'Date', []);
    expect(p).toMatchObject({ name: 'Rundates', type: 'dateRange', required: true, default: { smart: 'LastWeek' } });
    expect(newParameterFor('Run dates', 'Date', ['Rundates']).name).toBe('Rundates2');
    expect(newParameterFor('Site type', 'Site type', [])).toMatchObject({ type: 'siteType', default: { smart: 'AllSites' } });
    let def = addCondition(add(), null, { field: 'f1', operator: 'between', value: { param: p.name } });
    expect(syncParameters(def, [p])).toEqual([p]);
    def = removeCondition(def, { group: null, index: 0 });
    expect(syncParameters(def, [p])).toEqual([]);
  });
});

import { parameterLabel } from './model';
describe('parameterLabel (Prompt 4 item 31)', () => {
  it('never labels a date range with its value', () => {
    expect(parameterLabel('This week', null, 'dateRange')).toBe('Run dates');
    expect(parameterLabel('Last 30 days', 'Run started', 'dateRange')).toBe('Run started');
    expect(parameterLabel('Run dates', null, 'dateRange')).toBe('Run dates');
    expect(parameterLabel('This week', null, 'text')).toBe('This week');
  });
});
