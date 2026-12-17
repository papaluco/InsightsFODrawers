// ─── Core CSV shape ───────────────────────────────────────────────────────────

export interface ICSVData {
  /** Display name shown in the export dropdown */
  label: string;
  fileName: string;
  headers: string[];
  rows: (string | number | null)[][];
}

// ─── Core PDF shapes ──────────────────────────────────────────────────────────

/** 'neutral' = no semantic colour (body text); 'noBenchmark' = the Neutral preference colour,
 *  for KPIs that never have a benchmark (e.g. Inv. Value). */
export type ExportStatus = 'good' | 'bad' | 'neutral' | 'noBenchmark';

export interface IPDFSummaryItem {
  label: string;
  value: string;
  subValue?: string;
  /** Mixed-style sub value (e.g. only the % coloured); takes precedence over subValue */
  subValueParts?: IPDFTextPart[];
  status?: ExportStatus;
}

/** A run of text with optional colour/weight — used for inline mixed-style descriptions */
export interface IPDFTextPart {
  text: string;
  status?: ExportStatus;
  bold?: boolean;
}

export interface IPDFTableSection {
  type: 'table';
  title: string;
  /** Secondary parenthetical shown next to the title, e.g. "(Top 5)" — rendered smaller,
   *  unbolded and muted, mirroring AnalyticsTable's titleNote span. */
  titleNote?: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number | null)[][];
  /** Row indices (0-based) that should be rendered bold with a highlighted background — mirrors "Total" rows in the UI */
  highlightRows?: number[];
  /** Row indices (0-based) for grand-total rows — stronger tint and a top rule so
   *  subtotals and grand totals stay distinguishable (e.g. Revenue's "Total Meals"). */
  grandTotalRows?: number[];
  unbanded?: boolean;
  /** Steps the header and cell type down a size for wide tables that would otherwise
   *  collide (e.g. MPLH's 11-column breakdowns). Qualifiers scale with it. */
  compact?: boolean;
  /** Tint used behind `highlightRows` on an unbanded table: 'subtle' is gray-50 (the
   *  default, e.g. Revenue's totals), 'strong' is gray-100 (e.g. Eco Dis's totals). */
  highlightTint?: 'subtle' | 'strong';
  /** Small italic note rendered below the table — mirrors footnote text in the UI (e.g. "* Current free lunch reimbursement rate") */
  footnote?: string;
  /** Per-column flex values. Defaults to [2, 1, 1, ...] when omitted. Use narrow values (e.g. 0.4) for symbol-only separator columns like × and =. */
  columnFlexes?: number[];
  /** Per-column text alignment overrides. Auto-detected from cell values when omitted. */
  columnAligns?: ('left' | 'right' | 'center')[];
  /** Per-cell alignment overrides (rows × columns); null falls back to the column's alignment.
   *  'headerCenter' centres a single-line value under the header label, not the whole column. */
  cellAligns?: (('left' | 'right' | 'center' | 'headerCenter') | null)[][];
  /** Column indices rendered in the brand accent colour — mirrors UI tables that tint a
   *  computed column (e.g. the MEQ column). A cellStatus on the same cell takes precedence. */
  accentColumns?: number[];
  /** Column indices rendered bold — mirrors UI tables that emphasise a label column. */
  boldColumns?: number[];
  /** Column indices rendered in muted grey — mirrors UI tables that de-emphasise a
   *  column, e.g. the × and = operator columns in the MEQ breakdown. */
  mutedColumns?: number[];
  /** Per-cell status for colour. Outer array = rows, inner = columns. null means default colour. */
  cellStatuses?: (ExportStatus | null)[][];
  /** Per-cell status applied ONLY to the stacked sub-line(s) of a cell (the text after an embedded newline).
   *  Mirrors UI tables where the count is neutral but the percentage below it is coloured.
   *  Takes precedence over cellStatuses for the sub-line; null falls back to cellStatuses, then muted grey. */
  subCellStatuses?: (ExportStatus | null)[][];
}

export interface IPDFSummarySection {
  type: 'summary';
  title: string;
  items: IPDFSummaryItem[];
}

// Renders items as a card grid (3 per row) — mirrors MetricsGrid component in the UI
export interface IPDFGridSection {
  type: 'grid';
  title: string;
  columns?: 2 | 3;
  items: IPDFSummaryItem[];
  /** Render 'vs' and '=' separators between cards (mirrors KpiOverviewPanel layout) */
  showSeparators?: boolean;
  /** Overrides the default ['vs', '='] separators — MPLH's school view divides. */
  separatorLabels?: string[];
  /** Plain-text description rendered below the cards */
  subtitle?: string;
  /** Rich inline description — takes precedence over subtitle when present */
  subtitleParts?: IPDFTextPart[];
}

export type IPDFSection = IPDFTableSection | IPDFSummarySection | IPDFGridSection;

/** One paragraph of the About This Metric block; `label` renders bold inline before `text`. */
export interface IPDFAboutParagraph {
  label?: string;
  text: string;
  /** Label in its own column with each `\n`-separated line stacked beside it (MPLH drawer layout). */
  hanging?: boolean;
}

export interface IPDFKpiData {
  kpiName: string;
  kpiValue: string;
  benchmark: string;
  status: ExportStatus;
  dateRange: string;
  siteName: string;
  generatedAt: string;
  sections: IPDFSection[];
  /** Set to true when the first section already contains a comprehensive overview (e.g. a grid).
   *  The top Actual / Benchmark / Status bar is hidden to avoid duplication. */
  hideTopSummary?: boolean;
  /** "About This Metric" copy. A plain string is the stripped kpi.benchmarkDescription;
   *  an array adds the drawer's follow-up paragraphs, each with an optional bold lead-in. */
  aboutMetric?: string | IPDFAboutParagraph[];
  /** Display name of the user who generated the PDF — shown in the footer. */
  generatedBy?: string;
  /** Applied Insights display-preference colours for 'good' / 'bad' / 'noBenchmark'
   *  statuses; the renderer falls back to the default scheme when omitted. */
  statusColors?: IPDFStatusColors;
}

export interface IPDFStatusColors {
  favorable: string;
  unfavorable: string;
  neutral?: string;
}

// ─── Context passed into every adapter ───────────────────────────────────────

export interface ExportContext {
  kpiName: string;
  kpiValue: string;
  benchmark: string;
  status: ExportStatus;
  dateRange: string;
  siteName: string;
  rawData: unknown;
  /** Unformatted actual value — lets adapters recompute differences at full precision. */
  actualRaw?: number;
  /** Unformatted benchmark value — pairs with actualRaw. */
  benchmarkRaw?: number;
  /** Whether a benchmark was returned (0 counts) — benchmarkRaw is already defaulted to a number. */
  hasBenchmark?: boolean;
  /** True when viewing a single school — adapters should suppress district-aggregate/total rows */
  isSingleSite?: boolean;
}
