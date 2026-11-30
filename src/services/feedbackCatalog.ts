/**
 * Product Feedback catalog + classifier.
 *
 * Pure TypeScript (no React, no mock-data imports). This is the single place that decides
 * WHAT a feedback record is about, so every chart, filter, list, detail panel and export in the
 * Product Feedback dashboard agrees.
 *
 * Every record resolves to:
 *   - an Area  — which product surface collected it (Insights Dashboard, KPI Detail, Schoolie, Reports)
 *   - an Item  — the specific thing inside that area (e.g. the MPLH drawer, the Trend Analysis prompt)
 *
 * The catalog lists every item that exists in the product, so reporting can show items with zero
 * feedback (a KPI nobody has rated yet is still a row in the coverage table).
 *
 * How the `feedback` row maps to an area/item (see classifyFeedback):
 *   feedback_type = 'Insights' + source_entry_point = 'Dashboard'  → Insights Dashboard
 *   feedback_type = 'Insights' + kpi_identifier                     → KPI Detail / <KPI>
 *   feedback_type = 'Schoolie' + analysis_identifier = <prompt id>  → Schoolie / <prompt>
 *   feedback_type = 'Reports'                                       → Reports / Reports Dashboard
 * Older rows written before attribution was added are mapped via fallbacks documented below.
 */
import type { FeedbackRecord } from '../types/feedbackTypes';

// ─── Areas ────────────────────────────────────────────────────────────────────

export type FeedbackArea = 'InsightsDashboard' | 'KpiDetail' | 'Schoolie' | 'Reports' | 'MenuAnalysis';

export const AREA_LABELS: Record<FeedbackArea, string> = {
  InsightsDashboard: 'Insights Dashboard',
  KpiDetail: 'KPI Detail',
  Schoolie: 'Schoolie AI',
  Reports: 'Reports',
  MenuAnalysis: 'Menu Analysis',
};

/** Areas shown in reporting, in display order. Menu Analysis has no page yet, so it is not listed. */
export const REPORTED_AREAS: FeedbackArea[] = ['InsightsDashboard', 'KpiDetail', 'Schoolie', 'Reports'];

// ─── KPIs (one per Insights KPI / detail drawer; matches constants/kpiDefinitions.ts) ─

export interface KpiDef {
  /** Value stored in feedback.kpi_identifier */
  key: string;
  label: string;
  /** Schoolie prompt id that analyzes this KPI */
  schooliePromptId: string;
}

export const KPI_CATALOG: KpiDef[] = [
  { key: 'MPLH',                 label: 'MPLH',             schooliePromptId: 'mplh' },
  { key: 'PAID_NOT_APPLIED',     label: 'PNA',              schooliePromptId: 'pna' },
  { key: 'ENP',                  label: 'ENP',              schooliePromptId: 'enp' },
  { key: 'WASTE',                label: 'Waste',            schooliePromptId: 'waste' },
  { key: 'BREAKFAST',            label: 'Breakfast',        schooliePromptId: 'breakfast' },
  { key: 'LUNCH',                label: 'Lunch',            schooliePromptId: 'lunch' },
  { key: 'SUPPER',               label: 'Supper',           schooliePromptId: 'supper' },
  { key: 'SNACK',                label: 'Snack',            schooliePromptId: 'snack' },
  { key: 'MEAL_EQUIVALENTS',     label: 'MEQs',             schooliePromptId: 'meqs' },
  { key: 'MEALS',                label: 'Meals',            schooliePromptId: 'meals' },
  { key: 'ECON_DISADVANTAGED',   label: 'Eco Dis',          schooliePromptId: 'eco_dis' },
  { key: 'REVENUE',              label: 'Revenue',          schooliePromptId: 'revenue' },
  { key: 'ALA_CARTE',            label: 'A La Carte',       schooliePromptId: 'ala_carte' },
  { key: 'REIMBURSEMENT',        label: 'Reimbursement',    schooliePromptId: 'reimbursement' },
  { key: 'INV_VALUE',            label: 'Inv. Value',       schooliePromptId: 'inv_value' },
  { key: 'INV_TURNOVER',         label: 'Inv. Turnover',    schooliePromptId: 'inv_turnover' },
  { key: 'PHYS_INV_DISCREPANCY', label: 'Inv. Discrepancy', schooliePromptId: 'inv_discrepancy' },
];

/** Older identifiers that mean the same KPI. */
const KPI_ALIASES: Record<string, string> = { PNA: 'PAID_NOT_APPLIED' };

const KPI_BY_KEY = new Map(KPI_CATALOG.map(k => [k.key, k]));

/** Normalizes a KPI identifier (or drawer analysis id like 'MPLH_SingleSchool') to a catalog key. */
export function normalizeKpiKey(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const upper = raw.replace(/_SingleSchool$/i, '').toUpperCase();
  const key = KPI_ALIASES[upper] ?? upper;
  return KPI_BY_KEY.has(key) ? key : null;
}

// ─── Schoolie prompts (ids match the Schoolie prompt library) ─────────────────

export interface SchooliePromptDef {
  id: string;
  label: string;
}

const SCHOOLIE_SURFACE_PROMPTS: SchooliePromptDef[] = [
  { id: 'insights',               label: 'School Performance' },
  { id: 'trend_analysis',         label: 'Trend Analysis' },
  { id: 'performance_comparison', label: 'Performance Comparison' },
  { id: 'compare_sites',          label: 'Compare Sites' },
  { id: 'workspace',              label: 'Workspace' },
  { id: 'schoolie_feedback',      label: 'Feedback Analysis' },
];

export const SCHOOLIE_PROMPT_CATALOG: SchooliePromptDef[] = [
  ...SCHOOLIE_SURFACE_PROMPTS,
  ...KPI_CATALOG.map(k => ({ id: k.schooliePromptId, label: `${k.label} Analysis` })),
];

const SCHOOLIE_PROMPT_BY_ID = new Map(SCHOOLIE_PROMPT_CATALOG.map(p => [p.id, p]));
const SCHOOLIE_PROMPT_BY_KPI = new Map(KPI_CATALOG.map(k => [k.key, k.schooliePromptId]));

/** Pre-attribution rows only carried the entry point; this is the prompt each entry point ran. */
const SCHOOLIE_PROMPT_BY_ENTRY_POINT: Record<string, string> = {
  Dashboard: 'insights',
  TrendAnalysis: 'trend_analysis',
  CompareSites: 'compare_sites',
  Workspace: 'workspace',
};

// ─── Items ────────────────────────────────────────────────────────────────────

export interface FeedbackItem {
  /** Stable key, unique across areas: `${area}:${id}` */
  key: string;
  area: FeedbackArea;
  id: string;
  label: string;
}

const UNATTRIBUTED_ID = 'unattributed';

function makeItem(area: FeedbackArea, id: string, label: string): FeedbackItem {
  return { key: `${area}:${id}`, area, id, label };
}

/** Every item that exists in the product, grouped by area in display order. */
export const ITEM_CATALOG: FeedbackItem[] = [
  makeItem('InsightsDashboard', 'insights_dashboard', 'Insights Dashboard'),
  ...KPI_CATALOG.map(k => makeItem('KpiDetail', k.key, k.label)),
  ...SCHOOLIE_PROMPT_CATALOG.map(p => makeItem('Schoolie', p.id, p.label)),
  makeItem('Reports', 'reports_dashboard', 'Reports Dashboard'),
];

const ITEM_BY_KEY = new Map(ITEM_CATALOG.map(i => [i.key, i]));

export function getItemByKey(key: string): FeedbackItem | undefined {
  return ITEM_BY_KEY.get(key);
}

export function getCatalogItems(area?: FeedbackArea | ''): FeedbackItem[] {
  return area ? ITEM_CATALOG.filter(i => i.area === area) : ITEM_CATALOG;
}

// ─── Classifier ───────────────────────────────────────────────────────────────

export interface FeedbackClassification {
  area: FeedbackArea;
  areaLabel: string;
  item: FeedbackItem;
}

function classifyItem(r: FeedbackRecord): FeedbackItem {
  const analysisId = r.analysisIdentifier ?? '';

  switch (r.feedbackType) {
    case 'Reports':
      return ITEM_BY_KEY.get('Reports:reports_dashboard')!;

    case 'MenuAnalysis':
      return makeItem('MenuAnalysis', analysisId || 'menu_analysis', 'Menu Analysis');

    case 'Insights': {
      if (r.sourceEntryPoint === 'Dashboard' || analysisId === 'InsightsDashboard') {
        return ITEM_BY_KEY.get('InsightsDashboard:insights_dashboard')!;
      }
      // KPI drawers: kpi_identifier, or (older rows) the drawer's analysis id, e.g. 'MPLH_SingleSchool'
      const kpi = normalizeKpiKey(r.kpiIdentifier) ?? normalizeKpiKey(analysisId);
      return kpi
        ? ITEM_BY_KEY.get(`KpiDetail:${kpi}`)!
        : makeItem('KpiDetail', UNATTRIBUTED_ID, 'KPI Detail (unattributed)');
    }

    case 'Schoolie':
    default: {
      // 1. Real prompt id recorded
      const byId = SCHOOLIE_PROMPT_BY_ID.get(analysisId.toLowerCase());
      if (byId) return ITEM_BY_KEY.get(`Schoolie:${byId.id}`)!;
      // 2. KPI analysis recorded by KPI
      const kpi = normalizeKpiKey(r.kpiIdentifier);
      if (kpi) return ITEM_BY_KEY.get(`Schoolie:${SCHOOLIE_PROMPT_BY_KPI.get(kpi)}`)!;
      // 3. Usage screen analysis (Usage is not a production surface; kept so old rows still read well)
      if (r.sourceEntryPoint === 'UsageScreen') return makeItem('Schoolie', 'usage_analysis', 'Usage Analysis');
      // 4. Pre-attribution rows: infer from the entry point
      const byEntry = SCHOOLIE_PROMPT_BY_ENTRY_POINT[r.sourceEntryPoint];
      if (byEntry) return ITEM_BY_KEY.get(`Schoolie:${byEntry}`)!;
      return makeItem('Schoolie', UNATTRIBUTED_ID, 'Schoolie (unattributed)');
    }
  }
}

export function classifyFeedback(r: FeedbackRecord): FeedbackClassification {
  const item = classifyItem(r);
  return { area: item.area, areaLabel: AREA_LABELS[item.area], item };
}

/** "KPI Detail · MPLH" — used where items from several areas share one list or chart. */
export function getItemFullLabel(item: FeedbackItem): string {
  return `${AREA_LABELS[item.area]} · ${item.label}`;
}

/** Label for a stored item key, including keys for non-catalog items (unattributed, usage). */
export function getItemLabelForKey(key: string, records: FeedbackRecord[] = []): string {
  const known = ITEM_BY_KEY.get(key);
  if (known) return known.label;
  const match = records.find(r => classifyFeedback(r).item.key === key);
  return match ? classifyFeedback(match).item.label : key;
}

// ─── Scope (district vs single-school drawer) ─────────────────────────────────

export function getScopeLabel(r: FeedbackRecord): string | undefined {
  if (r.drawerType === 'Site') return 'Single School';
  if (r.drawerType === 'District') return 'District';
  if (/_SingleSchool$/i.test(r.analysisIdentifier ?? '')) return 'Single School';
  return undefined;
}

// ─── Reasons (union of every area's "not helpful" reasons) ───────────────────

export const REASON_LABELS: Record<string, string> = {
  incorrect_data: 'Incorrect Data',
  missing_data: 'Missing Data',
  misleading: 'Misleading',
  too_vague: 'Too Vague',
  not_useful: 'Not Useful',
  not_actionable: 'Not Actionable',
  missing_recommendation: 'Missing Recommendation',
  hard_to_understand: 'Hard to Understand',
  formatting_issue: 'Formatting Issue',
  other: 'Other',
};
