import type React from "react";

// Types for the Reports Workspace.
//
// Two layers live here, kept in separate sections below:
//   1. API contracts — wire shapes mirroring the SchoolCafe Custom Reports
//      backend (requests, raw response rows, config payloads).
//   2. UI view models — the normalized shapes the components render.
// hooks/reports/mapCustomReport.ts converts layer 1 into layer 2.

// ═══════════════════════════════════════════════════════════════════════════
// 1. API contracts
// ═══════════════════════════════════════════════════════════════════════════

/** Raw item returned by GET api/Resource/GetReportModules (UserManagement service). */
export interface ReportModuleItem {
  id: string;
  name: string;
  type?: string;
  displayName?: string;
  attributes: {
    moduleId: string;
    moduleName: string;
  };
}

/** Normalized module option consumed by the Reports Dashboard filter dropdowns. */
export interface ReportModuleOption {
  id: number;
  name: string;
}

/** Raw item returned by GET api/CustomReport/GetDataSourcesAsync?moduleId= (Administration service). */
export interface ReportDataSourceItem {
  dataSourceId: number;
  dataSourceName: string;
  regionId: number;
  moduleId: number;
  dbView?: string;
  status?: string;
  isPII?: boolean;
}

/** Request payload for POST api/CustomReport/GetCustomReportsAsync (Administration service). */
export interface GetCustomReportsRequest {
  sortColumn: string;
  sortOrder: number;
  pageSize: number;
  pageNumber: number;
  skip: number;
  take: number;
  customReportName: string | null;
  moduleId: number | null;
  dataSourceId: number | null;
  isShared: boolean | null;
  isScheduled: boolean | null;
  isDistributed: boolean | null;
  owner: string | null;
  distributionType: number | null;
}

/**
 * Row returned by GetCustomReportsAsync. customReportFavoriteId marks
 * starred reports: 0 = not starred, non-zero = the favorite record id.
 * Boolean flags appear as both `isX` and bare names across backend versions.
 */
export interface CustomReportRow {
  customReportId: number;
  customReportName: string;
  customReportDescription?: string;
  module?: string;
  moduleId?: number;
  dataSource?: string;
  dataSourceId?: number;
  owner?: string;
  /** MVR/PBI listing rows name the owner column ownerName (legacy columns.ts). */
  ownerName?: string;
  isShared?: boolean;
  shared?: boolean;
  isScheduled?: boolean;
  scheduled?: boolean;
  isDistributed?: boolean;
  distributed?: boolean;
  distributionType?: number | null;
  customReportFavoriteId?: number;
  isPIIExists?: boolean;
  /** True = row belongs to the Dynamic Query Reports source type, not Custom Reports. */
  isDynamicQuery?: boolean;
  /** Same flag under its bare name — backend versions differ (like isShared/shared). */
  dynamicQuery?: boolean;
  /** ISO timestamp of the report's most recent run; null/absent = never run. */
  lastRunOn?: string | null;
  /** Last-modified stamp — either name depending on backend version; may be absent until the listing APIs add it. */
  updatedOn?: string | null;
  modifiedOn?: string | null;
  /** Plain SQL replayed by api/DataQuery/GetDataAsync for the View Custom Report flow. */
  sqlQuery?: string;
}

/** PayLoad of GetCustomReportsAsync. */
export interface GetCustomReportsResponse {
  customReports: CustomReportRow[];
  totalCount: number;
  totalPages: number;
}

/** PayLoad of POST api/DataQuery/GetDataAsync — data is a JSON string of a flat row array. */
/**
 * One row of a dynamic report result set. Columns differ per report, so the
 * shape is only known at runtime — the viewer derives its grid from the keys.
 */
export type ReportDataRow = Record<string, unknown>;

export interface GetReportDataResponse {
  data: string;
}

/** Row from GET api/CustomReport/RecentRunReports?customReportId=. */
export interface RecentRunReportItem {
  moduleName: string;
  reportName: string;
  executedDate: string;
  /** 1 = In Progress, 2 = Success, 3 = Failed */
  status: number;
  fileLocation: string | null;
  distributed?: boolean | string;
  comments?: string | null;
}

/** Body for POST api/CustomReport/CreateCustomReportFavoriteAsync (star a report). */
export interface CreateReportFavoriteRequest {
  /** Always 0 on create — the server assigns the id. */
  customReportFavoriteId: number;
  customReportId: number;
  userId: number;
  regionId: number;
}

/** Body for POST api/CustomReport/EmailCustomReport. */
export interface EmailCustomReportRequest {
  customReportId: number;
  customEmailSubject: string;
  customEmailBody: string;
  emailList: string;
}

/**
 * Item from POST api/CustomReport/ReportFormatTypes (Administration service) —
 * the region's distribution formats: built-ins (CSV/TXT/PDF) plus any
 * user-defined custom formats, so ids like 1042 resolve to their saved name.
 */
export interface ReportFormatTypeItem {
  id: number;
  description: string;
}

/** Row from POST api/Users/GetRegionUsers/{regionId} (UserManagement service). */
export interface RegionUserItem {
  userId: number;
  firstName: string;
  lastName: string;
  email?: string;
  status?: string;
}

/** Row from GET api/Roles/GetRolesAsync?districtId= (UserManagement service). */
export interface ReportRoleItem {
  roleGuid: string;
  roleName: string;
}

/**
 * PayLoad of GET api/CustomView/GetById/{mvrId} — the managed view backing an
 * MVR report; viewName is what the reference app shows as Criteria.
 */
export interface CustomViewDetails {
  viewName?: string;
}

/**
 * PDF file properties saved on a distribution. The API may return this nested
 * object as a JSON string, and property names are PascalCase (backend DTO).
 */
export interface ReportFileProperties {
  PaperSize?: number;
  Orientation?: number;
  MarginTop?: number;
  MarginBottom?: number;
  MarginLeft?: number;
  MarginRight?: number;
}

/** Item from GET api/Users/SearchUsersByRegionIdAsync (UserManagement service). */
export interface ReportEmailUser {
  userGuid: string;
  firstName: string;
  lastName: string;
  eMail: string;
  primeroUserId?: number;
}

/**
 * PayLoad of GET api/CustomReport/GetByIdAsync/{id} (and MVR/PBI variants).
 * Everything nested is optional — MVR/PBI return sparser payloads.
 */
export interface CustomReportConfig {
  customReportId?: number;
  customReportName?: string;
  customReportDescription?: string;
  ownerName?: string;
  moduleId?: number;
  dataSourceId?: number | null;
  containsPii?: boolean;
  isDynamicQuery?: boolean;
  customFileName?: string;
  isCustomFileNameTrue?: boolean;
  /** ISO stamps added to all four GetById variants (CR/DQ/MVR/PBI) for NXT-75828. */
  createdOn?: string | null;
  updatedOn?: string | null;
  /** Report-group name this report is linked to, when any. */
  linkedReportGroup?: string | null;
  /** Managed-view guid backing an MVR report; feeds api/CustomView/GetById. */
  mvrId?: string;
  customReportConfiguration?: {
    sql?: { sql?: string | null };
  };
  isShared?: boolean;
  reportShared?: {
    reportSharedUsers?: { userId: number }[];
    reportSharedRoles?: { roleId: string | number }[];
  } | null;
  isDistributed?: boolean;
  reportDistribution?: {
    reportFormatId?: number;
    includeHeaders?: boolean;
    customFileName?: string;
    thresholdValue?: number | null;
    reportDistributedByEmail?: boolean;
    reportDistributionEmail?: {
      reportDistributionUsers?: { userId: number }[];
      reportDistributionRoles?: { roleId: string | number }[];
      externalEmails?: string | null;
    } | null;
    reportDistributedByInbox?: boolean;
    reportDistributionInbox?: {
      reportDistributionUsers?: { userId: number }[];
      reportDistributionRoles?: { roleId: string | number }[];
    } | null;
    reportDistributedByFtp?: boolean;
    reportDistributionFtp?: {
      isSftp?: boolean;
      host?: string;
      port?: number;
      folder?: string;
      username?: string;
    } | null;
    /** PDF page setup — may arrive as a JSON string (see ReportFileProperties). */
    fileProperties?: ReportFileProperties | string | null;
  } | null;
  isScheduled?: boolean;
  reportSchedule?: {
    monday?: boolean;
    tuesday?: boolean;
    wednesday?: boolean;
    thursday?: boolean;
    friday?: boolean;
    saturday?: boolean;
    sunday?: boolean;
    startDate?: string | null;
    endDate?: string | null;
    startTime?: string | null;
    name?: string;
    status?: string;
  } | null;
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. UI view models
// ═══════════════════════════════════════════════════════════════════════════

/** Module selected in the Reports Dashboard filters — id drives the Data Source API, name drives report matching. */
export interface SelectedReportModule {
  id: number | null;
  name: string;
}

/** Data source selected in the Reports Dashboard filters — id feeds GetCustomReportsAsync, name is for display. */
export interface SelectedReportDataSource {
  id: number | null;
  name: string;
}

export enum ReportSource {
  Custom = 1,
  ManagedView = 2,
  PowerBI = 3,
  Insights = 4,
  Download = 5,
  Distributed = 6,
  /** Custom Reports API rows flagged isDynamicQuery — SchoolCafé-only source type (NXT-72738). */
  DynamicQuery = 7,
}

/** Normalized report row rendered by both the directory grid and the starred cards. */
export interface UnifiedReport {
  id: string;
  name: string;
  description: string;
  module: string;
  dataSource: string;
  sourceType: ReportSource;
  owner: string;
  isStarred: boolean;
  isScheduled: boolean;
  distributionChannels: string[];
  lastRunDate: string | null;
  /** Last-modified stamp from the listing row; null until the listing APIs return it. */
  updatedDate?: string | null;
  /** Plain SQL used by the View Custom Report data viewer (Custom reports only). */
  sqlQuery?: string;
  moduleId?: number | null;
  isPIIExists?: boolean;
  /** Distribution configured on the report — gates the Distribute Now action. */
  isDistributed?: boolean;
  /** Favorite record id backing isStarred; 0 = not starred. Needed to unstar. */
  customReportFavoriteId?: number;
}

/**
 * Report context handed to the results viewer. Built by ReportsContainer and
 * consumed by ReportViewerDrawer, so the shape is shared rather than local.
 */
export interface ReportViewerInfo {
  id?: string;
  name: string;
  module: string;
  source: string;
  reportType?: ReportSource;
  sqlQuery?: string;
  isPIIExists?: boolean;
}

/** Latest Reports & Downloads sidebar filter (section currently disabled). */
export type SidebarFilter = 'all' | 'reports' | 'downloads';

export interface ReportHistoryItem {
  id: string;
  reportId: string;
  name: string;
  module: string;
  dataSource: string;
  sourceType: ReportSource;
  runDate: string;
  status: 'Success' | 'Failure' | 'In Progress';
  fileUrl?: string;
  /** Gates the sidebar's on-demand download (PII reports stay disabled). */
  isPIIExists?: boolean;
  fileSize?: string;
  fileType?: 'PDF' | 'CSV' | 'XLSX';
  downloadedBy?: string;
  distributionDetails: {
    channels: string[];
    recipients: string;
  };
}

// ═════════════════════════════════════════════════════════════════════════
// 3. Component props
// ═════════════════════════════════════════════════════════════════════════

// ── Dashboard sections ──────────────────────────────────────────

export interface ReportFiltersProps {
  darkMode: boolean;
  searchTerm: string;
  setSearchTerm: (val: string) => void;
  selectedModule: SelectedReportModule;
  setSelectedModule: (val: SelectedReportModule) => void;
  selectedSource: ReportSource | 'All';
  setSelectedSource: (val: ReportSource | 'All') => void;
  selectedDataSource: SelectedReportDataSource;
  setSelectedDataSource: (val: SelectedReportDataSource) => void;
}

export interface ReportListTableProps {
  darkMode: boolean;
  reports: UnifiedReport[];
  totalReportsCount: number;
  isLoading?: boolean;
  error?: string | null;
  onRunReport: (report: UnifiedReport) => void;
  onDistributeReport: (report: UnifiedReport) => Promise<boolean>;
  onToggleStar: (id: string) => void;
  onViewHistory: (id: string, name: string) => void;
  onViewConfig: (report: UnifiedReport) => void;
  onEmailSuccess?: () => void;
  currentPage: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (val: number) => void;
  sortField: string;
  sortDirection: 'asc' | 'desc';
  onSort: (field: string) => void;
}

export interface StarredReportsGridProps {
  darkMode: boolean;
  reports: UnifiedReport[];
  totalStarredCount: number;
  isLoading?: boolean;
  error?: string | null;
  onToggleStar: (id: string) => void;
  onRunReport: (report: UnifiedReport) => void;
  onDistributeReport: (report: UnifiedReport) => Promise<boolean>;
  onEmailSuccess?: () => void;
  currentPage: number;
  itemsPerPage: number;
  totalStarredPages: number;
  onPageChange: (page: number | ((prev: number) => number)) => void;
  onItemsPerPageChange: (val: number) => void;
  sortBy: string;
  onSortChange: (val: 'Recent' | 'Name' | 'Module') => void;
}

export interface ReportPagingProps {
  darkMode: boolean;
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
  onItemsPerPageChange: (count: number) => void;
  showAllOption?: boolean;
}

export interface ReportSidebarProps {
  darkMode: boolean;
  history: ReportHistoryItem[];
  onViewAllHistory: () => void;
  /** Opens the recent-runs drawer filtered to the clicked report. */
  onSelectReport?: (reportId: string, reportName: string) => void;
  isLoading?: boolean;
}

export interface DownloadReadyBannerProps {
  darkMode: boolean;
  recentDownloads: ReportHistoryItem[];
  onDismiss: (id: string) => void;
}

// ── Drawers and modals ──────────────────────────────────────────

export interface ReportViewerDrawerProps {
  darkMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  /** Built by ReportsContainer — see ReportViewerInfo in ./types. */
  reportInfo: ReportViewerInfo | null;
}

export interface RecentReportsDrawerProps {
  darkMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  history: ReportHistoryItem[];
  reportId?: string | null;
  reportName?: string | null;
  reportSourceType?: ReportSource;
  /**
   * PII flag of the report the drawer was opened for. RecentRunReports returns
   * no PII field of its own, so per-report run rows inherit it from the report.
   */
  reportIsPIIExists?: boolean;
  onViewConfig: (reportId: string, historyItem: ReportHistoryItem) => void;
}

export interface ViewConfigDrawerProps {
  darkMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  reportId?: string | null;
  reportName?: string;
  reportType?: ReportSource;
  /** Present when opened from the recent-reports drawer — renders a Back control that restores it. */
  onBack?: () => void;
  /** Module / data source display names from the listing row (config only returns ids). */
  reportModule?: string;
  reportDataSource?: string;
  /** Most recent run from the listing row — the config payload doesn't carry it (NXT-75828). */
  lastRunDate?: string | null;
  historyItem?: ReportHistoryItem | null;
}

/** Report context the email window needs — a narrower slice than ReportViewerInfo. */
export interface EmailReportInfo {
  id?: string;
  name: string;
  reportType?: ReportSource;
}

export interface EmailModalProps {
  darkMode: boolean;
  isOpen: boolean;
  onClose: () => void;
  reportInfo: EmailReportInfo | null;
  /** Fires after a successful send (the container reloads listings on it). */
  onSuccess?: () => void;
}

// ── Row actions and menus ───────────────────────────────────────

export interface ReportActionMenuProps {
  darkMode: boolean;
  report: UnifiedReport;
  onViewHistory: (id: string, name: string) => void;
  onViewConfig: (report: UnifiedReport) => void;
  onDistributeReport: (report: UnifiedReport) => Promise<boolean>;
  onEmailSuccess?: () => void;
}

export interface ReportMenuPosition {
  top?: number;
  bottom?: number;
  right: number;
}

export interface RunNowProps {
  darkMode: boolean;
  onClick: () => void;
  variant?: 'icon' | 'full';
}

export interface DistributeNowProps {
  darkMode: boolean;
  /** Fires the distribution request; resolve true on success, false on failure. */
  onConfirm: () => Promise<boolean>;
  reportName?: string;
  /**
   * Enables the enriched confirmation (saved methods + recipients, fetched on
   * open). Without an id the dialog falls back to the generic question.
   */
  reportId?: string;
  sourceType?: ReportSource;
  variant?: 'card' | 'menu';
  /** Lets a hosting dropdown keep itself open while the confirm dialog is up. */
  onDialogOpenChange?: (open: boolean) => void;
}

export interface EmailReportActionProps {
  darkMode: boolean;
  variant?: 'card' | 'list';
  reportInfo: {
    id?: string;
    name: string;
    reportType?: ReportSource;
  };
  onEmailSuccess?: () => void;
}

export interface ExportMenuProps {
  darkMode: boolean;
  children: React.ReactNode;
}

export interface CSVExpButtonProps {
  darkMode: boolean;
  /**
   * The payload, or a factory that builds it. Prefer the factory: this button
   * lives inside a closed dropdown, so building the payload eagerly serialises
   * every row on every keystroke of the caller's search box, and stamps the
   * file name with the build time instead of the click time.
   */
  csvData: ICSVReportData | (() => ICSVReportData);
  title: string;
  subtext?: string;
  onClose?: () => void;
  onDownload?: () => void;
}

// ── Shared widgets ──────────────────────────────────────────────

export interface LiveRegionProps {
  /** Text announced when it changes. Empty string announces nothing. */
  message: string;
  /** Interrupt the user (errors) instead of waiting for a pause. */
  assertive?: boolean;
}

export interface ProductFeedbackProps {
  darkMode: boolean;
  variant: 'drawer' | 'dashboard';
}

export type FeedbackValue = 'thumbs_up' | 'thumbs_down' | null;

// ── CSV export contract ─────────────────────────────────────────

export interface ICSVReportData {
  fileName: string;
  headers: string[];
  rows: (string | number)[][];
}
