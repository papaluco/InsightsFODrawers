// Sample Query Reports and CyberSoft templates (Prompt 2a step 2). Fake content on the fake data.
// scripts/qr-seed/genSeedContent.ts turns this into the migration that seeds qr_app; sampleContent.test.ts compiles
// every definition so a change to the Data Dictionary that breaks a sample shows up in the tests.
//
// Owners are the prototype personas (access/personas.ts): 101001 viewer, 101002 editor, 101003 IT (Cedar Valley),
// 102003 / 103002 (Harbor Point, Mesa Ridge), 1001 Customer Support.

import type { ReportView } from '../workspace/views';
import { newWidget, type WidgetDef } from '../engine/widget';
import type { ParameterDef } from '../engine/parameters';
import type { VisualDefinition } from '../engine/visual';

export type SampleMode = 'Visual' | 'SQL';

export interface SampleRun {
  at: string; // ISO UTC
  status: 'Success' | 'Failed' | 'Blocked';
  trigger: 'Manual' | 'Scheduled' | 'Email Now' | 'Distribute Now';
  userId: number | null; // null = System
  rows: number | null;
  durationMs: number;
  error?: string;
}

export interface SampleReport {
  id: string;
  name: string;
  description: string;
  module: 'System' | 'DataExchange';
  mode: SampleMode;
  regionIds: number[];
  ownerUserId: number;
  createdBy: number;
  createdOn: string;
  updatedBy?: number;
  updatedOn?: string;
  visual?: VisualDefinition;
  sqlText?: string;
  parameters: ParameterDef[];
  templateOrigin?: { templateId: string; version: number };
  /** Broken or needs-attention reports carry their health here (computed nightly in production). */
  health?: { status: 'Broken' | 'Needs attention'; issues: string[] };
  /** Uses PII columns: a tag on the report, not a health problem (Prompt 6 item 51). */
  pii?: boolean;
  starredBy: number[];
  distribution?: {
    format: string;
    email?: { userIds: number[]; roleIds: number[]; externalEmails: string[] };
    inbox?: { userIds: number[]; roleIds: number[] };
    ftp?: { host: string; port: number; folder: string; type: 'FTP' | 'SFTP'; username: string };
  };
  schedule?: { kind: 'Once' | 'Recurring'; startDate: string; endDate: string | null; days: string[]; timeLocal: string };
  runs: SampleRun[];
  /** An all-districts report (Customer Support's): scope Global, no district. */
  global?: boolean;
  /** Saved views beyond Table: Print settings, chart and pivot widgets (Prompt 3, decision 65). */
  views?: ReportView[];
  defaultViewId?: string;
}

export interface SampleTemplate {
  id: string;
  name: string;
  description: string;
  module: 'System' | 'DataExchange';
  visual: VisualDefinition;
  parameters: ParameterDef[];
  status: 'Draft' | 'Published';
  publishedVersion: number | null;
  createdOn: string;
  updatedOn: string;
}

const dateParam = (smart: string, label = 'Run dates', name = 'DateRange'): ParameterDef => ({
  name, label, type: 'dateRange', required: true, default: { smart }, semantic: 'Date', dependsOn: [],
});

const none = { op: 'AND' as const, conditions: [], groups: [] };

// --- Definitions shared by a report and its template ---------------------------------------------------
const runsByVendor = (): VisualDefinition => ({
  baseTable: 'dbo.DE_ImportHeader',
  fields: [
    { id: 'f1', label: 'Vendor', source: { table: 'dbo.DE_Config', column: 'VendorName' } },
    { id: 'f2', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' }, hidden: true },
  ],
  filters: { op: 'AND', conditions: [{ field: 'f2', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
  summarize: { groupBy: ['f1'], measures: [{ id: 'm1', label: 'Runs', fn: 'COUNT' }], having: [] },
  sort: [{ field: 'm1', dir: 'desc' }],
});

const failedImports = (): VisualDefinition => ({
  baseTable: 'dbo.DE_ImportHeader',
  fields: [
    { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
    { id: 'f2', label: 'Import', source: { table: 'dbo.DE_ImportHeader', column: 'ImportId' } },
    { id: 'f3', label: 'Configuration', source: { table: 'dbo.DE_ImportHeader', column: 'ConfigId' } },
    { id: 'f4', label: 'Message', source: { table: 'dbo.DE_ImportHeader', column: 'DisplayErrorMessage' } },
    { id: 'f5', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' }, hidden: true },
  ],
  filters: {
    op: 'AND',
    conditions: [
      { field: 'f1', operator: 'between', value: { param: 'DateRange' } },
      { field: 'f5', operator: 'equals', value: 'Error' },
    ],
    groups: [],
  },
  sort: [{ field: 'f1', dir: 'desc' }],
});

const exceptionsByField = (): VisualDefinition => ({
  baseTable: 'dbo.DE_ImportException',
  fields: [
    { id: 'f1', label: 'Field', source: { table: 'dbo.DE_ImportException', column: 'ExceptionColumn' } },
    { id: 'f2', label: 'Import', source: { table: 'dbo.DE_ImportException', column: 'ImportId' } },
  ],
  filters: none,
  summarize: {
    groupBy: ['f1', 'f2'],
    measures: [{ id: 'm1', label: 'Exceptions', fn: 'COUNT' }],
    having: [{ measure: 'm1', operator: 'greaterThan', value: 100 }],
  },
  sort: [{ field: 'm1', dir: 'desc' }],
});

const sitesBySiteType = (): VisualDefinition => ({
  baseTable: 'dbo.PR_Site',
  fields: [
    { id: 'f1', label: 'Site name', source: { table: 'dbo.PR_Site', column: 'SiteName' } },
    { id: 'f2', label: 'Site type', source: { table: 'dbo.PR_Site', column: 'SiteTypeId' } },
    { id: 'f3', label: 'City', source: { table: 'dbo.PR_Site', column: 'City' } },
    { id: 'f4', label: 'Active', source: { table: 'dbo.PR_Site', column: 'IsActive' }, hidden: true },
  ],
  filters: { op: 'AND', conditions: [{ field: 'f4', operator: 'isTrue' }], groups: [] },
  sort: [{ field: 'f2', dir: 'asc' }, { field: 'f1', dir: 'asc' }],
});

const userAccounts = (): VisualDefinition => ({
  baseTable: 'dbo.NF_User',
  fields: [
    { id: 'f1', label: 'User name', source: { table: 'dbo.NF_User', column: 'UserName' } },
    { id: 'f2', label: 'User status', source: { table: 'dbo.NF_User', column: 'UserStatusId' } },
    { id: 'f3', label: 'Last login', source: { table: 'dbo.NF_User', column: 'LastLoginDate' } },
  ],
  filters: none,
  sort: [{ field: 'f3', dir: 'desc' }],
  top: 25,
});

/** A widget with a fixed id (so reseeding keeps the same widget rows). */
function seedWidget(id: string, type: WidgetDef['type'], mapping: WidgetDef['mapping'], title: string, extra: Partial<WidgetDef> = {}): WidgetDef {
  return { ...newWidget(type, mapping, title), id, ...extra };
}

// --- Reports -------------------------------------------------------------------------------------------
export const SAMPLE_REPORTS: SampleReport[] = [
  {
    id: 'qr_0001',
    name: 'Import runs by vendor (last week)',
    description: 'How many import and export runs each vendor had in the chosen dates.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-10-05T15:20:00Z', updatedBy: 101003, updatedOn: '2026-11-16T14:05:00Z',
    visual: runsByVendor(), parameters: [dateParam('LastWeek')],
    starredBy: [101002, 1001],
    distribution: { format: 'CSV', email: { userIds: [101003, 101002], roleIds: [], externalEmails: [] } },
    schedule: { kind: 'Recurring', startDate: '2026-10-12', endDate: null, days: ['Mon'], timeLocal: '06:00' },
    runs: [
      { at: '2026-12-07T12:00:00Z', status: 'Success', trigger: 'Scheduled', userId: null, rows: 7, durationMs: 412 },
      { at: '2026-11-30T12:00:00Z', status: 'Success', trigger: 'Scheduled', userId: null, rows: 7, durationMs: 388 },
    ],
  },
  {
    id: 'qr_0002',
    name: 'Failed imports, last 30 days',
    description: 'Every run that ended in an error, with the message shown to the district.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101002,
    createdBy: 101002, createdOn: '2026-11-03T16:40:00Z',
    visual: failedImports(), parameters: [dateParam('Last30Days')],
    starredBy: [101002],
    distribution: { format: 'CSV', inbox: { userIds: [101003], roleIds: [] } },
    runs: [{ at: '2026-12-09T13:50:00Z', status: 'Success', trigger: 'Manual', userId: 101002, rows: 38, durationMs: 296 }],
  },
  {
    id: 'qr_0003',
    name: 'Fields with the most exceptions',
    description: 'Import fields that caused more than 100 exceptions, by import.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-11-09T18:10:00Z',
    visual: exceptionsByField(), parameters: [],
    starredBy: [],
    distribution: { format: 'PIPED-DELIMITED', ftp: { host: 'sftp.cedarvalley.example.org', port: 22, folder: '/exports/query-reports', type: 'SFTP', username: 'cvu_reports' } },
    runs: [{ at: '2026-12-02T17:30:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 9, durationMs: 254 }],
  },
  {
    id: 'qr_0004',
    name: 'Import duration by configuration (SQL)',
    description: 'Average and longest run time per configured import. Written in SQL.',
    module: 'DataExchange', mode: 'SQL', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-10-21T19:00:00Z', updatedBy: 101003, updatedOn: '2026-11-24T20:15:00Z',
    sqlText: [
      'SELECT c.ConfigName AS Configuration,',
      '       COUNT(*) AS Runs,',
      '       AVG(DATEDIFF(second, h.CreatedOn, h.UpdatedOn)) AS AvgSeconds,',
      '       MAX(DATEDIFF(second, h.CreatedOn, h.UpdatedOn)) AS MaxSeconds',
      'FROM dbo.DE_ImportHeader h WITH (NOLOCK)',
      'JOIN dbo.DE_Config c ON c.ConfigID = h.ConfigId',
      'WHERE h.CreatedOn >= @RunDates_start AND h.CreatedOn < @RunDates_end',
      'GROUP BY c.ConfigName',
      'ORDER BY AvgSeconds DESC',
    ].join('\n'),
    parameters: [dateParam('Last30Days', 'Run dates', 'RunDates')],
    starredBy: [1001, 101003],
    runs: [{ at: '2026-12-08T20:12:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 8, durationMs: 571 }],
  },
  {
    id: 'qr_0005',
    name: 'Active Sites by Site type',
    description: 'Every active Site with its type and city.',
    module: 'System', mode: 'Visual', regionIds: [101], ownerUserId: 101002,
    createdBy: 101002, createdOn: '2026-11-12T14:25:00Z',
    visual: sitesBySiteType(), parameters: [], templateOrigin: { templateId: 'tpl_0004', version: 1 },
    starredBy: [101002],
    runs: [{ at: '2026-12-05T15:00:00Z', status: 'Success', trigger: 'Manual', userId: 101002, rows: 27, durationMs: 143 }],
  },
  {
    id: 'qr_0006',
    name: 'User accounts and last login',
    description: 'The 25 most recent logins in the district. Built by Customer Support for the district.',
    module: 'System', mode: 'Visual', regionIds: [101], ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-11-20T21:00:00Z',
    visual: userAccounts(), parameters: [],
    starredBy: [],
    runs: [],
  },
  {
    id: 'qr_0007',
    name: 'Adult import staff roster',
    description: 'Staff rows received by recent adult imports. Contains PII.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-11-18T15:45:00Z',
    visual: {
      baseTable: 'dbo.DE_UserImport',
      fields: [
        { id: 'f1', label: 'First name', source: { table: 'dbo.DE_UserImport', column: 'FirstName' } },
        { id: 'f2', label: 'Last name', source: { table: 'dbo.DE_UserImport', column: 'LastName' } },
        { id: 'f3', label: 'Email', source: { table: 'dbo.DE_UserImport', column: 'Email' } },
        { id: 'f4', label: 'Site', source: { table: 'dbo.DE_UserImport', column: 'Site' } },
        { id: 'f5', label: 'Status', source: { table: 'dbo.DE_UserImport', column: 'UserStatus' } },
      ],
      filters: none,
      sort: [{ field: 'f2', dir: 'asc' }],
    },
    parameters: [],
    pii: true,
    starredBy: [],
    runs: [{ at: '2026-12-04T16:20:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 142, durationMs: 366 }],
  },
  {
    id: 'qr_0008',
    name: 'Legacy vendor export',
    description: 'Vendor list with the old vendor code. Written in SQL.',
    module: 'DataExchange', mode: 'SQL', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-09-14T13:00:00Z',
    sqlText: 'SELECT v.Name, v.VendorCode\nFROM dbo.DE_Vendor v\nWHERE v.Status = 1\nORDER BY v.Name',
    parameters: [],
    health: { status: 'Broken', issues: ['Vendor Code (DE_Vendor.VendorCode) no longer exists.'] },
    starredBy: [],
    runs: [{ at: '2026-12-06T14:00:00Z', status: 'Failed', trigger: 'Manual', userId: 101003, rows: null, durationMs: 0, error: "Column VendorCode isn't in DE_Vendor." }],
  },
  {
    id: 'qr_0009',
    name: 'Daily runs and errors',
    description: 'Runs per day and status, including the November Bridgeway Campus outage.',
    module: 'DataExchange', mode: 'Visual', regionIds: [102], ownerUserId: 102003,
    createdBy: 102003, createdOn: '2026-11-23T15:10:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f0', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' }, hidden: true },
        { id: 'f1', label: 'Day', calc: { kind: 'formula', expression: 'CAST([Run started] AS date)' } },
        { id: 'f2', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f0', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      summarize: { groupBy: ['f1', 'f2'], measures: [{ id: 'm1', label: 'Runs', fn: 'COUNT' }], having: [] },
      sort: [{ field: 'f1', dir: 'desc' }],
    },
    parameters: [dateParam('Last30Days')],
    starredBy: [],
    distribution: { format: 'CSV', inbox: { userIds: [102003], roleIds: [] } },
    schedule: { kind: 'Recurring', startDate: '2026-11-30', endDate: null, days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], timeLocal: '07:00' },
    runs: [{ at: '2026-12-09T12:00:00Z', status: 'Success', trigger: 'Scheduled', userId: null, rows: 61, durationMs: 497 }],
  },
  {
    id: 'qr_0010',
    name: 'Weekly import summary',
    description: 'Runs per import, file or API, for the chosen week.',
    module: 'DataExchange', mode: 'Visual', regionIds: [103], ownerUserId: 103002,
    createdBy: 103002, createdOn: '2026-11-25T17:30:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f0', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' }, hidden: true },
        { id: 'f1', label: 'Import', source: { table: 'dbo.DE_ImportHeader', column: 'ImportId' } },
        { id: 'f2', label: 'File or API', source: { table: 'dbo.DE_ImportHeader', column: 'ProcessingMethodId' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f0', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      summarize: { groupBy: ['f1', 'f2'], measures: [{ id: 'm1', label: 'Runs', fn: 'COUNT' }], having: [] },
      sort: [{ field: 'm1', dir: 'desc' }],
    },
    parameters: [dateParam('LastWeek')],
    starredBy: [],
    runs: [{ at: '2026-12-07T15:40:00Z', status: 'Success', trigger: 'Manual', userId: 103002, rows: 9, durationMs: 301 }],
  },
  // --- Queriosity-ready saved views (Prompt 3, step 8) -------------------------------------------------------------
  {
    id: 'qr_0011',
    name: 'Import run detail',
    description: 'Every import run with its vendor, status and import. Has saved chart, pivot and print views.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-12-08T15:00:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
        { id: 'f2', label: 'Vendor', source: { table: 'dbo.DE_Config', column: 'VendorName' } },
        { id: 'f3', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
        { id: 'f4', label: 'Import', source: { table: 'dbo.DE_ImportHeader', column: 'ImportId' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f1', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      sort: [{ field: 'f1', dir: 'desc' }],
    },
    parameters: [dateParam('Last30Days')],
    starredBy: [101003, 1001],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_runs_day', type: 'widget', name: 'Runs per day', widget: seedWidget('w_seed_day', 'bar', { x: { field: 'Run started', bucket: 'day' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs per day', { sort: [{ by: 'x', dir: 'asc' }] }) },
      { id: 'v_vendor', type: 'widget', name: 'Runs by vendor', widget: seedWidget('w_seed_vendor', 'bar', { x: { field: 'Vendor' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs by vendor') },
      { id: 'v_pivot', type: 'widget', name: 'Vendor by status', widget: seedWidget('w_seed_pivot', 'pivot', { pivot: { rows: ['Vendor'], columns: 'Status', values: { aggregate: 'COUNT', label: 'Runs' }, totals: true } }, 'Vendor by status') },
      { id: 'v_print', type: 'print', name: 'Print', settings: { groupBy: 'Vendor', subtotals: false, pageBreak: false, orientation: 'portrait' } },
    ],
    defaultViewId: 'v_runs_day',
    runs: [{ at: '2026-12-08T15:10:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 1100, durationMs: 512 }],
  },
  {
    id: 'qr_0012',
    name: 'Errors this week',
    description: 'How many import runs ended in an error this week, as a number card.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-12-08T15:30:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
        { id: 'f2', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f1', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      sort: [{ field: 'f1', dir: 'desc' }],
    },
    parameters: [dateParam('ThisWeek')], // Prompt 4 item 31: labelled "Run dates", never with its value
    starredBy: [101002],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_errors', type: 'widget', name: 'Errors this week', widget: seedWidget('w_seed_errors', 'card', { y: { aggregate: 'COUNT', label: 'Errors' } }, 'Errors this week', { filters: [{ field: 'Status', operator: 'equals', value: 'Error' }] }) },
    ],
    defaultViewId: 'v_errors',
    runs: [{ at: '2026-12-09T13:00:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 41, durationMs: 288 }],
  },
  // --- Prompt 4: admin seed cases ---------------------------------------------------------------------------------------
  {
    id: 'qr_0014',
    name: 'Vendors and contract notes',
    description: 'Every vendor with its description. Breaks when the vendor description column is blocked in the Data Dictionary.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 101003,
    createdBy: 101003, createdOn: '2026-11-25T16:10:00Z',
    visual: {
      baseTable: 'dbo.DE_Vendor',
      fields: [
        { id: 'f1', label: 'Vendor', source: { table: 'dbo.DE_Vendor', column: 'Name' } },
        { id: 'f2', label: 'Notes', source: { table: 'dbo.DE_Vendor', column: 'Description' } },
        { id: 'f3', label: 'Status', source: { table: 'dbo.DE_Vendor', column: 'Status' } },
      ],
      filters: none,
      sort: [{ field: 'f1', dir: 'asc' }],
    },
    parameters: [],
    health: { status: 'Broken', issues: ['Description (DE_Vendor.Description) is blocked in the Data Dictionary.'] },
    starredBy: [],
    runs: [{ at: '2026-12-02T15:30:00Z', status: 'Success', trigger: 'Manual', userId: 101003, rows: 14, durationMs: 120 }],
  },
  {
    id: 'qr_0015',
    name: 'Inactive accounts review',
    description: 'User accounts and their last login. Its owner has left the district.',
    module: 'System', mode: 'Visual', regionIds: [101], ownerUserId: 101037,
    createdBy: 101037, createdOn: '2026-08-20T14:00:00Z',
    visual: userAccounts(), parameters: [],
    starredBy: [],
    runs: [{ at: '2026-10-14T13:05:00Z', status: 'Success', trigger: 'Manual', userId: 101037, rows: 40, durationMs: 210 }],
  },
  {
    id: 'qr_0016',
    name: 'Site list for the new school year',
    description: 'Every active Site with its type. Saved but never run.',
    module: 'System', mode: 'Visual', regionIds: [101], ownerUserId: 101002,
    createdBy: 101002, createdOn: '2026-12-07T19:20:00Z',
    visual: sitesBySiteType(), parameters: [],
    starredBy: [],
    runs: [],
  },
  {
    id: 'qr_0013',
    name: 'Districts by ZIP',
    description: "Every district's ZIP code and enrollment, for the customer map. For Customer Support.",
    module: 'System', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-12-08T16:00:00Z',
    visual: {
      baseTable: 'dbo.PR_District',
      fields: [
        { id: 'f1', label: 'District', source: { table: 'dbo.PR_District', column: 'DistrictName' } },
        { id: 'f2', label: 'ZIP', source: { table: 'dbo.PR_District', column: 'DistrictZip' } },
        { id: 'f3', label: 'Students enrolled', source: { table: 'dbo.PR_District', column: 'NSLPStudentsCount' } },
      ],
      filters: { op: 'AND', conditions: [], groups: [] },
      sort: [{ field: 'f1', dir: 'asc' }],
    },
    parameters: [],
    starredBy: [1001],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_map', type: 'widget', name: 'District map', widget: seedWidget('w_seed_map', 'map', { map: { zipField: 'ZIP', value: { field: 'Students enrolled', aggregate: 'SUM', label: 'Students enrolled' } } }, 'Districts by ZIP') },
      { id: 'v_students', type: 'widget', name: 'Students by district', widget: seedWidget('w_gd_students', 'bar', { x: { field: 'District' }, y: { field: 'Students enrolled', aggregate: 'SUM', label: 'Students enrolled' } }, 'Students served by district', { top: 10, sort: [{ by: 'y', dir: 'desc' }] }) },
    ],
    defaultViewId: 'v_map',
    runs: [{ at: '2026-12-09T12:30:00Z', status: 'Success', trigger: 'Manual', userId: 1001, rows: 43, durationMs: 331 }],
  },
  {
    id: 'qr_0022',
    name: 'Vendors by date added',
    description: 'Every vendor with the date it was added. Built by Customer Support; the date column is hidden from district users.',
    module: 'DataExchange', mode: 'Visual', regionIds: [101], ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-12-01T17:00:00Z',
    visual: {
      baseTable: 'dbo.DE_Vendor',
      fields: [
        { id: 'f1', label: 'Vendor', source: { table: 'dbo.DE_Vendor', column: 'Name' } },
        { id: 'f2', label: 'Added on', source: { table: 'dbo.DE_Vendor', column: 'CreatedOn' } },
      ],
      filters: none,
      sort: [{ field: 'f2', dir: 'desc' }],
    },
    parameters: [],
    health: { status: 'Needs attention', issues: ['Created On (DE_Vendor.CreatedOn) is hidden from district users.'] },
    starredBy: [],
    runs: [{ at: '2026-12-02T16:00:00Z', status: 'Success', trigger: 'Manual', userId: 1001, rows: 14, durationMs: 98 }],
  },
  // --- Prompt 5: all-district datasets behind the Global dashboards ------------------------------------------------------
  {
    id: 'qr_0017',
    name: 'Import runs, all districts',
    description: 'Every import run with its vendor and status, across districts. Feeds the Data Exchange dashboard.',
    module: 'DataExchange', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-12-09T09:00:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
        { id: 'f2', label: 'Vendor', source: { table: 'dbo.DE_Config', column: 'VendorName' } },
        { id: 'f3', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f1', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      sort: [{ field: 'f1', dir: 'desc' }],
    },
    parameters: [dateParam('Last30Days')],
    starredBy: [],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_runs_day', type: 'widget', name: 'Runs per day', widget: seedWidget('w_gd_runs_day', 'bar', { x: { field: 'Run started', bucket: 'day' }, y: { aggregate: 'COUNT', label: 'Runs' } }, 'Runs per day', { sort: [{ by: 'x', dir: 'asc' }] }) },
      { id: 'v_fail_vendor', type: 'widget', name: 'Failures by vendor', widget: seedWidget('w_gd_fail_vendor', 'bar', { x: { field: 'Vendor' }, y: { aggregate: 'COUNT', label: 'Failures' } }, 'Failures by vendor', { filters: [{ field: 'Status', operator: 'equals', value: 'Error' }] }) },
    ],
    defaultViewId: 'v_runs_day',
    runs: [{ at: '2026-12-09T09:10:00Z', status: 'Success', trigger: 'Manual', userId: 1001, rows: 3258, durationMs: 640 }],
  },
  {
    id: 'qr_0018',
    name: 'Errors this week, all districts',
    description: 'Import runs that ended in an error this week, as a number card. Always this week, whatever dates a dashboard picks.',
    module: 'DataExchange', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-12-09T09:05:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportHeader',
      fields: [
        { id: 'f1', label: 'Run started', source: { table: 'dbo.DE_ImportHeader', column: 'CreatedOn' } },
        { id: 'f2', label: 'Status', source: { table: 'dbo.DE_ImportHeader', column: 'Status' } },
      ],
      filters: { op: 'AND', conditions: [{ field: 'f1', operator: 'between', value: { param: 'DateRange' } }], groups: [] },
      sort: [{ field: 'f1', dir: 'desc' }],
    },
    parameters: [dateParam('ThisWeek')],
    starredBy: [],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_errors', type: 'widget', name: 'Errors this week', widget: seedWidget('w_gd_errors', 'card', { y: { aggregate: 'COUNT', label: 'Errors' } }, 'Errors this week', { filters: [{ field: 'Status', operator: 'equals', value: 'Error' }] }) },
    ],
    defaultViewId: 'v_errors',
    runs: [{ at: '2026-12-09T09:12:00Z', status: 'Success', trigger: 'Manual', userId: 1001, rows: 310, durationMs: 380 }],
  },
  {
    id: 'qr_0019',
    name: 'Import exceptions, all districts',
    description: 'Every import exception with its field and import, across districts.',
    module: 'DataExchange', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1001,
    createdBy: 1001, createdOn: '2026-12-09T09:20:00Z',
    visual: {
      baseTable: 'dbo.DE_ImportException',
      fields: [
        { id: 'f1', label: 'Field', source: { table: 'dbo.DE_ImportException', column: 'ExceptionColumn' } },
        { id: 'f2', label: 'Import', source: { table: 'dbo.DE_ImportException', column: 'ImportId' } },
      ],
      filters: none,
      sort: [{ field: 'f1', dir: 'asc' }],
    },
    parameters: [],
    starredBy: [],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_exceptions', type: 'widget', name: 'Fields with the most exceptions', widget: seedWidget('w_gd_exceptions', 'bar', { x: { field: 'Field' }, y: { aggregate: 'COUNT', label: 'Exceptions' } }, 'Fields with the most exceptions', { top: 10, sort: [{ by: 'y', dir: 'desc' }] }) },
    ],
    defaultViewId: 'v_exceptions',
    runs: [{ at: '2026-12-09T09:25:00Z', status: 'Success', trigger: 'Manual', userId: 1001, rows: 8921, durationMs: 910 }],
  },
  {
    id: 'qr_0020',
    name: 'Licensed modules by district',
    description: 'Every module each district has licensed. Feeds the Districts and licensing dashboard.',
    module: 'System', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1002,
    createdBy: 1002, createdOn: '2026-12-09T09:30:00Z',
    visual: {
      baseTable: 'dbo.PR_SCLicenseModules',
      fields: [
        { id: 'f1', label: 'Module', source: { table: 'dbo.PR_SCLicenseModules', column: 'LicenseName' } },
        { id: 'f2', label: 'Licensed district', source: { table: 'dbo.PR_SCLicense', column: 'RegionId' } },
      ],
      filters: none,
      sort: [{ field: 'f1', dir: 'asc' }],
    },
    parameters: [],
    starredBy: [],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_modules', type: 'widget', name: 'Districts by module licensed', widget: seedWidget('w_gd_modules', 'bar', { x: { field: 'Module' }, y: { field: 'Licensed district', aggregate: 'COUNT_DISTINCT', label: 'Districts' } }, 'Districts by module licensed', { sort: [{ by: 'y', dir: 'desc' }] }) },
    ],
    defaultViewId: 'v_modules',
    runs: [{ at: '2026-12-09T09:35:00Z', status: 'Success', trigger: 'Manual', userId: 1002, rows: 658, durationMs: 420 }],
  },
  {
    id: 'qr_0021',
    name: 'Licenses, all districts',
    description: 'Every license with its district and status. Feeds the active-districts number card.',
    module: 'System', mode: 'Visual', regionIds: [], global: true, ownerUserId: 1002,
    createdBy: 1002, createdOn: '2026-12-09T09:40:00Z',
    visual: {
      baseTable: 'dbo.PR_SCLicense',
      fields: [
        { id: 'f1', label: 'License', source: { table: 'dbo.PR_SCLicense', column: 'LicenseKey' } },
        { id: 'f2', label: 'Licensed district', source: { table: 'dbo.PR_SCLicense', column: 'RegionId' } },
        { id: 'f3', label: 'License status', source: { table: 'dbo.PR_SCLicense', column: 'ActivityStatus' } },
      ],
      filters: none,
      sort: [{ field: 'f2', dir: 'asc' }],
    },
    parameters: [],
    starredBy: [],
    views: [
      { id: 'v1', type: 'table', name: 'Table' },
      { id: 'v_active', type: 'widget', name: 'Active districts', widget: seedWidget('w_gd_active', 'card', { y: { field: 'Licensed district', aggregate: 'COUNT_DISTINCT', label: 'Active districts' } }, 'Active districts', { filters: [{ field: 'License status', operator: 'equals', value: 'Open' }] }) },
    ],
    defaultViewId: 'v_active',
    runs: [{ at: '2026-12-09T09:45:00Z', status: 'Success', trigger: 'Manual', userId: 1002, rows: 86, durationMs: 260 }],
  },
];

// --- CyberSoft templates (published by Customer Support) -------------------------------------------------
export const SAMPLE_TEMPLATES: SampleTemplate[] = [
  {
    id: 'tpl_0001', name: 'Import runs by vendor', description: 'Runs per vendor for the chosen dates.', module: 'DataExchange',
    visual: runsByVendor(), parameters: [dateParam('LastWeek')], status: 'Published', publishedVersion: 2,
    createdOn: '2026-09-02T15:00:00Z', updatedOn: '2026-11-30T16:00:00Z',
  },
  {
    id: 'tpl_0002', name: 'Failed imports with messages', description: 'Runs that ended in an error, with the message shown to the district.', module: 'DataExchange',
    visual: failedImports(), parameters: [dateParam('Last30Days')], status: 'Published', publishedVersion: 1,
    createdOn: '2026-09-02T15:30:00Z', updatedOn: '2026-09-02T15:30:00Z',
  },
  {
    id: 'tpl_0003', name: 'Import exceptions by field', description: 'Which fields cause the most import exceptions, by import.', module: 'DataExchange',
    visual: exceptionsByField(), parameters: [], status: 'Published', publishedVersion: 1,
    createdOn: '2026-09-09T14:00:00Z', updatedOn: '2026-09-09T14:00:00Z',
  },
  {
    id: 'tpl_0004', name: 'Sites by Site type', description: 'Active Sites with their Site type and city.', module: 'System',
    visual: sitesBySiteType(), parameters: [], status: 'Published', publishedVersion: 1,
    createdOn: '2026-09-16T16:45:00Z', updatedOn: '2026-09-16T16:45:00Z',
  },
  {
    id: 'tpl_0005', name: 'User accounts and last login', description: 'Recent logins and account status. Draft: not published yet.', module: 'System',
    visual: userAccounts(), parameters: [], status: 'Draft', publishedVersion: null,
    createdOn: '2026-12-08T18:20:00Z', updatedOn: '2026-12-08T18:20:00Z',
  },
];
