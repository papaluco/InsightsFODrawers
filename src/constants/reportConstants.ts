import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ReportHistoryItem, ReportSource, SidebarFilter } from "../types/reports";

// Constants for the Reports Workspace — all of them, including the two that
// carry UI (status icon components and a Tailwind class string). Note this makes
// reportConstants the only module in src/constants that imports a UI library.

// ── Filters ───────────────────────────────────────────────────────────────────

/**
 * SchoolCafé source types (NXT-72738). Insights and Downloads stay commented out
 * until their listing APIs exist; Distributed is PE-only.
 */
export const REPORT_SOURCE_TYPES: {
  label: string;
  value: ReportSource | "All";
  disabled?: boolean;
}[] = [
  { label: "All Types", value: "All" },
  { label: "Custom Reports", value: ReportSource.Custom },
  { label: "Managed View", value: ReportSource.ManagedView },
  { label: "Power BI", value: ReportSource.PowerBI },
  { label: "Dynamic Query", value: ReportSource.DynamicQuery },
  // { label: 'Insights (Coming Soon)', value: ReportSource.Insights, disabled: true },
  // { label: 'Download (Coming Soon)', value: ReportSource.Download, disabled: true },
];

// ── Paging ────────────────────────────────────────────────────────────────────

export const REPORT_BASE_PAGE_SIZES = [5, 10, 25];

/**
 * `showAllOption` used to offer "All", which the container resolved to 1000 rows.
 * Rendering 1000 unvirtualized rows × 7 cells blocks the main thread for seconds,
 * so the large sizes are now explicit and capped — the labels say what they do.
 */
export const REPORT_LARGE_PAGE_SIZES = [50, 100];

// ── Report configuration ──────────────────────────────────────────────────────

/** Distribution file format ids returned by the report config API. */
export const REPORT_FORMAT_LABELS: Record<number, string> = {
  1: "CSV",
  2: "TXT",
  5: "PDF",
};

export const REPORT_SCHEDULE_WEEK_DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

/**
 * PDF page-setup ids saved in reportDistribution.fileProperties. Ported from
 * the reference Custom Reports UI (distribution-step/utils/utils.ts), which
 * renders raw ids in its view drawer — these labels are the fix, not a copy.
 */
export const PDF_PAPER_SIZE_LABELS: Record<number, string> = {
  1: 'A4 - 8.3" x 11.7"',
  2: 'Letter - 8.5" x 11"',
  3: 'Legal - 8.5" x 14"',
  4: 'Tabloid - 11" x 17"',
  5: 'Digital - 12" x 18"',
  6: 'Digital - 13" x 19"',
  7: 'Digital - 14" x 20"',
};

export const PDF_ORIENTATION_LABELS: Record<number, string> = {
  1: "Portrait",
  2: "Landscape",
};

// ── Email ─────────────────────────────────────────────────────────────────────

/**
 * Title-case names used in the email body copy. Distinct from
 * `getReportSourceLabel` in components/reports/reportUtils, which is sentence
 * case for screen readers — keep both in step if either changes.
 */
export const EMAIL_REPORT_TYPE_LABELS: Partial<Record<ReportSource, string>> = {
  [ReportSource.ManagedView]: "Managed View Report",
  [ReportSource.PowerBI]: "Power BI Report",
};

export const EMAIL_DEFAULT_REPORT_TYPE_LABEL = "Custom Report";

// ── Recent-report notification (NXT-72748) ────────────────────────────────────

/** Initial recent timeframe: notify only for runs within the last 6 hours. */
export const REPORT_NOTIFICATION_WINDOW_MS = 6 * 60 * 60 * 1000;
/**
 * Recent-activity window shared by the Latest Reports panel and its View All
 * drawer (NXT-72743 scope agreement). Both read the same window so the panel
 * is a strict preview of the drawer — previously only the drawer applied it,
 * so the panel could list runs the drawer then omitted.
 */
export const REPORT_HISTORY_WINDOW_MS = 45 * 24 * 60 * 60 * 1000;
/** sessionStorage key holding dismissed notification keys for this session. */
export const REPORT_NOTIFICATION_DISMISSED_KEY = "reports.dismissedNotifications";

// ── Row action menu positioning ───────────────────────────────────────────────

/** The menu is portaled and positioned manually, so it needs a height estimate. */
export const REPORT_MENU_ESTIMATED_HEIGHT = 190;
export const REPORT_MENU_OFFSET = 8;

// ── Sidebar and feedback ───────────────────────────────────────────────────────

/**
 * Deferred (NXT-72743): the All/Reports/Downloads chips return when a
 * downloads/history endpoint exists — the sidebar currently shows reports only.
 */
export const REPORT_SIDEBAR_FILTER_CHIPS: { id: SidebarFilter; label: string }[] =
  [
    { id: "all", label: "All" },
    { id: "reports", label: "Reports" },
    { id: "downloads", label: "Downloads" },
  ];

export const REPORT_FEEDBACK_REASONS = [
  { code: "incorrect_data", label: "Incorrect data" },
  { code: "missing_data", label: "Missing data" },
  { code: "formatting_issue", label: "Formatting issue" },
  { code: "not_useful", label: "Not useful" },
  { code: "other", label: "Other" },
];

// ── Run status ────────────────────────────────────────────────────────────────

/**
 * Status carries a distinct glyph as well as a colour, so it never depends on
 * hue alone (WCAG 1.4.1) — red/green colour blindness saw two identical dots.
 * Light-mode hues are 600-weight so the glyph clears the 3:1 required of
 * meaningful graphics (WCAG 1.4.11); the 400/500 weights sat near 2:1 on white.
 */
export const REPORT_STATUS_STYLES: Record<
  ReportHistoryItem["status"],
  { light: string; dark: string; Icon: LucideIcon }
> = {
  Success: { light: "text-emerald-600", dark: "text-emerald-400", Icon: CheckCircle2 },
  Failure: { light: "text-rose-600", dark: "text-rose-400", Icon: XCircle },
  "In Progress": { light: "text-amber-600", dark: "text-amber-400", Icon: Clock },
};

// ── Shared class fragments ────────────────────────────────────────────────────

/**
 * Scroll containers whose contents hold no focusable children need their own tab
 * stop plus a visible focus indicator (WCAG 2.1.1 / 2.4.7).
 */
export const REPORT_SCROLL_REGION_CLASS =
  "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500";

// ── DOM ids ───────────────────────────────────────────────────────────────────

/**
 * Stable element ids. Grouped in one object so the aria wiring that pairs them
 * (aria-controls / aria-describedby / htmlFor) can't drift apart, and so the
 * constants barrel gains one name rather than a dozen.
 */
export const REPORT_ELEMENT_IDS = {
  emailListbox: "email-user-listbox",
  emailTitle: "email-modal-title",
  emailSendHint: "email-send-hint",
  emailRecipientSearch: "email-recipient-search",
  emailSubject: "email-subject",
  directoryContent: "report-directory-content",
  starredContent: "starred-reports-content",
  sidebarContent: "report-sidebar-content",
  filtersPanel: "report-filters-panel",
  filtersSearch: "report-search",
  viewerSearch: "report-viewer-search",
  recentSearch: "recent-reports-search",
  moduleFilter: "module-filter",
  moduleFilterError: "module-filter-error",
  dataSourceFilter: "data-source-filter",
  dataSourceFilterHint: "data-source-filter-hint",
  typeFilter: "type-filter",
} as const;

// ── Results viewer search ─────────────────────────────────────────────────────

/**
 * Joins a row's values into one lowercased haystack. A unit separator (never
 * present in report data) stops a query with a space matching across two cells.
 */
export const REPORT_SEARCH_HAYSTACK_SEPARATOR = "";

// ── Stable empty references ───────────────────────────────────────────────────

/**
 * Stable empty history list. No longer fed to the recent-runs drawer (its
 * "view all" mode now derives from listing rows' lastRunOn — NXT-72743);
 * kept for future consumers needing a frozen-identity empty default.
 */
export const REPORT_EMPTY_HISTORY: ReportHistoryItem[] = [];

