import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW } from '../engine/demoClock';
import {
  canCreateReports,
  canDeleteReport,
  canDistributeReport,
  canEditDictionary,
  canEditPdfTitle,
  canEditQueriositySettings,
  canEditReport,
  canOpenAdminTab,
  canOpenScAdmin,
  canUseSqlMode,
  currentUser,
  queryContextFor,
  reportActions,
  viewerFor,
  type ReportRef,
} from './access';

const viewer = viewerFor('district-view', 101, false);
const editor = viewerFor('district-editor', 101, false);
const it101 = viewerFor('district-it', 101, true);
const support = viewerFor('customer-support', 101, true);
const platform = viewerFor('platform-admin', 101, true);
const pm = viewerFor('module-pm', 101, false);

const report = (ownerUserId: number, mode: ReportRef['mode'] = 'Visual', regionIds = [101]): ReportRef => ({
  ownerUserId, regionIds, scopeLevel: 'District', mode,
});

describe('Query Reports permissions (feature-notes permission model)', () => {
  it('View-only can run but not create, edit or delete', () => {
    expect(canCreateReports(viewer)).toBe(false);
    expect(canEditReport(viewer, report(currentUser(viewer).userId))).toBe(false);
    expect(canDeleteReport(viewer, report(currentUser(viewer).userId))).toBe(false);
  });

  it('District Editor holds Create and Edit: edits any district report and uses SQL mode; deletes only their own (Prompt 4 item 34)', () => {
    const mine = report(currentUser(editor).userId);
    const theirs = report(101003);
    expect(canCreateReports(editor)).toBe(true);
    expect(canEditReport(editor, mine)).toBe(true);
    expect(canEditReport(editor, theirs)).toBe(true);
    expect(canEditReport(editor, report(101003, 'SQL'))).toBe(true);
    expect(canDistributeReport(editor, theirs)).toBe(true);
    expect(canUseSqlMode(editor)).toBe(true);
    expect(canDeleteReport(editor, mine)).toBe(true);
    expect(canDeleteReport(editor, theirs)).toBe(false);
    expect(canEditReport(editor, report(102002, 'Visual', [102]))).toBe(false); // another district
  });

  it('Create alone (no Edit) edits and deletes only reports the user owns, Visual only', () => {
    const createOnly = { ...editor, persona: { ...editor.persona, permissions: { view: true, create: true, edit: false, delete: false } } };
    expect(canEditReport(createOnly, report(currentUser(createOnly).userId))).toBe(true);
    expect(canEditReport(createOnly, report(101003))).toBe(false);
    expect(canUseSqlMode(createOnly)).toBe(false);
  });

  it('Edit (District IT) changes anyone\'s report in the district and uses SQL mode', () => {
    expect(canEditReport(it101, report(101002))).toBe(true);
    expect(canEditReport(it101, report(101002, 'SQL'))).toBe(true);
    expect(canDeleteReport(it101, report(101002))).toBe(true);
    expect(canUseSqlMode(it101)).toBe(true);
    expect(canEditReport(it101, report(102002, 'Visual', [102]))).toBe(false); // another district
  });

  it('Customer Support has all four in every district', () => {
    expect(canEditReport(support, report(102002, 'SQL', [102]))).toBe(true);
    expect(canDeleteReport(support, report(103001, 'Visual', [103]))).toBe(true);
  });
});

describe('SC Admin and settings (PO answer 5, 9)', () => {
  it('only CyberSoft roles open SC Admin, each with their tabs', () => {
    expect(canOpenScAdmin(it101)).toBe(false);
    expect(canOpenScAdmin(support)).toBe(true);
    expect(canOpenAdminTab(support, 'templates')).toBe(true);
    expect(canOpenAdminTab(platform, 'templates')).toBe(true); // Prompt 5 item 44: Platform admin sees every area (publishing stays with Customer Support)
    expect(canOpenAdminTab(pm, 'global-dashboards')).toBe(false);
    expect(canOpenAdminTab(platform, 'global-dashboards')).toBe(true);
  });

  it('Data Dictionary: Platform edits all, the module PM their module, Customer Support reads', () => {
    expect(canEditDictionary(platform, 'System')).toBe(true);
    expect(canEditDictionary(pm, 'DataExchange')).toBe(true);
    expect(canEditDictionary(pm, 'System')).toBe(false);
    expect(canEditDictionary(support, 'DataExchange')).toBe(false);
  });

  it('Queriosity switches are CyberSoft-only; the PDF title is the district admin\'s', () => {
    expect(canEditQueriositySettings(support)).toBe(true);
    expect(canEditQueriositySettings(it101)).toBe(false);
    expect(canEditPdfTitle(it101)).toBe(true);
    expect(canEditPdfTitle(support)).toBe(false);
  });
});

describe('Query context', () => {
  it('locks district users to their district, whatever they ask for', () => {
    expect(queryContextFor(editor, QR_DEMO_NOW, [101, 102, 103]).regionIds).toEqual([101]);
    expect(queryContextFor(editor, QR_DEMO_NOW).audience).toBe('district');
  });

  it('lets Global users pick districts', () => {
    expect(queryContextFor(support, QR_DEMO_NOW, [102, 103])).toMatchObject({ audience: 'cybersoft', regionIds: [102, 103], piiViewer: true });
  });
});

describe('Distribute and the list actions (PO answers, Prompt 2b)', () => {
  const owned: ReportRef = { ownerUserId: 101002, regionIds: [101], scopeLevel: 'District', mode: 'Visual' };
  const others: ReportRef = { ...owned, ownerUserId: 101003 };
  const template: ReportRef = { ownerUserId: 1001, regionIds: [], scopeLevel: 'Template', mode: 'Visual' };

  it('Distribute needs Edit, or ownership with Create', () => {
    expect(canDistributeReport(it101, others)).toBe(true); // Edit
    expect(canDistributeReport(editor, owned)).toBe(true); // owner with Create
    expect(canDistributeReport(editor, others)).toBe(true); // the Editor role holds Edit too (Prompt 4 item 34)
    const createOnly = { ...editor, persona: { ...editor.persona, permissions: { view: true, create: true, edit: false, delete: false } } };
    expect(canDistributeReport(createOnly, others)).toBe(false); // Create alone doesn't reach other people's reports
    expect(canDistributeReport(viewer, owned)).toBe(false);
    expect(canDistributeReport(support, others)).toBe(true);
  });
  it('is limited to the viewer\'s district, and never for a template', () => {
    expect(canDistributeReport(viewerFor('district-it', 102, true), owned)).toBe(false);
    expect(canDistributeReport(support, template)).toBe(false);
  });
  it('View History needs only View; Distribute Now needs the right to distribute and a distribution', () => {
    expect(reportActions(viewer, owned, true)).toEqual(['run', 'viewConfiguration', 'viewHistory', 'recentRuns', 'emailNow']);
    expect(reportActions(editor, owned, true)).toContain('distributeNow');
    expect(reportActions(editor, others, true)).toContain('distributeNow');
    expect(reportActions(editor, others, true)).not.toContain('delete'); // Delete stays owner-only or the Delete permission
    expect(reportActions(it101, others, false)).not.toContain('distributeNow');
    expect(reportActions(it101, others, true)).toEqual(expect.arrayContaining(['viewHistory', 'distributeNow', 'clone', 'delete']));
  });
});
