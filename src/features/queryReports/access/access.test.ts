import { describe, expect, it } from 'vitest';
import { QR_DEMO_NOW } from '../engine/demoClock';
import {
  canCreateReports,
  canDeleteReport,
  canEditDictionary,
  canEditPdfTitle,
  canEditQueriositySettings,
  canEditReport,
  canOpenAdminTab,
  canOpenScAdmin,
  canUseSqlMode,
  currentUser,
  queryContextFor,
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

  it('Create (District Editor) edits and deletes only their own Visual reports, never SQL mode', () => {
    const mine = report(currentUser(editor).userId);
    const theirs = report(101003);
    expect(canCreateReports(editor)).toBe(true);
    expect(canEditReport(editor, mine)).toBe(true);
    expect(canDeleteReport(editor, mine)).toBe(true);
    expect(canEditReport(editor, theirs)).toBe(false);
    expect(canDeleteReport(editor, theirs)).toBe(false);
    expect(canUseSqlMode(editor)).toBe(false);
    expect(canEditReport(editor, report(currentUser(editor).userId, 'SQL'))).toBe(false);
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
    expect(canOpenAdminTab(platform, 'templates')).toBe(false);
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
