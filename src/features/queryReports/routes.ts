import type { AdminTab } from './access/personas';

// Query Reports routes (plan 2.1). SchoolCafé routes render in the SchoolCafé frame; Queriosity in the Insights layout.
export const QR_ROUTES = {
  scQueryReports: '/sc/reports/query-reports',
  scQueryReportNew: '/sc/reports/query-reports/new',
  scQueryReport: (id: string) => `/sc/reports/query-reports/${id}`,
  scAdmin: '/sc/admin',
  queriosity: '/queriosity',
  queriosityNew: '/queriosity/query/new',
  queriosityQuery: (id: string) => `/queriosity/query/${id}`,
} as const;

/** SC Admin tabs (brief: Screens: Admin), in menu order. Who sees which is in access/access.ts. */
export const ADMIN_TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'dictionary', label: 'Data Dictionary' },
  { id: 'health', label: 'Health' },
  { id: 'run-log', label: 'Run log' },
  { id: 'templates', label: 'Templates' },
  { id: 'smart-parameters', label: 'Smart parameters' },
  { id: 'pdf-template', label: 'PDF template' },
  { id: 'global-dashboards', label: 'Global dashboards' },
];
