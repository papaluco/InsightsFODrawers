import { FeedbackRecord, FeedbackReviewStatus } from '../../../types/feedbackTypes';
import { formatPlatform } from '../../../utils/formatPlatform';
import {
  AREA_LABELS,
  FeedbackArea,
  REASON_LABELS,
  classifyFeedback,
  getItemByKey,
  getItemLabelForKey,
} from '../../../services/feedbackCatalog';

export interface DashboardFilters {
  /** FeedbackArea, or '' for all */
  area: string;
  /** FeedbackItem.key, or '' for all */
  item: string;
  startDate: string;
  endDate: string;
  platform: string;
  district: string;
  /** FeedbackReviewStatus, or '' for all */
  status: string;
}

export const DEFAULT_FILTERS: DashboardFilters = {
  area: '',
  item: '',
  startDate: '',
  endDate: '',
  platform: '',
  district: '',
  status: '',
};

// ─── Legacy Schoolie display helpers ──────────────────────────────────────────
// Still used by the Usage → Schoolie Satisfaction tab, which reports Schoolie prompts only.

export const SOURCE_DISPLAY: Record<string, string> = {
  Workspace: 'Workspace',
  Dashboard: 'Dashboard',
  KpiDrawer: 'KPI Drawer',
  CompareSites: 'Compare Sites',
  TrendAnalysis: 'Trend Analysis',
  UsageScreen: 'Usage',
};

export const KPI_DISPLAY: Record<string, string> = {
  MPLH: 'MPLH',
  ENP: 'ENP',
  BREAKFAST: 'Breakfast',
  LUNCH: 'Lunch',
  SNACK: 'Snack',
  SUPPER: 'Supper',
  REVENUE: 'Revenue',
  ALA_CARTE: 'A La Carte',
  REIMBURSEMENT: 'Reimbursement',
  WASTE: 'Waste',
  MEALS: 'Meals',
  MEAL_EQUIVALENTS: 'MEQs',
  ECON_DISADVANTAGED: 'Eco Dis',
  PAID_NOT_APPLIED: 'PNA',
  INV_VALUE: 'Inv. Value',
  INV_TURNOVER: 'Inv. Turnover',
  PHYS_INV_DISCREPANCY: 'Inv. Discrepancy',
};

export function getPromptName(record: FeedbackRecord): string {
  if (record.kpiIdentifier) {
    return KPI_DISPLAY[record.kpiIdentifier] ?? record.kpiIdentifier;
  }
  return SOURCE_DISPLAY[record.sourceEntryPoint] ?? record.sourceEntryPoint;
}

export function getPromptTypeDisplay(ep: string): string {
  return SOURCE_DISPLAY[ep] ?? ep;
}

// ─── Product Feedback helpers ─────────────────────────────────────────────────

export function getAreaLabel(area: string): string {
  return AREA_LABELS[area as FeedbackArea] ?? area;
}

export const REASON_DISPLAY: Record<string, string> = REASON_LABELS;

export const PIE_COLORS = [
  '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6',
  '#3b82f6', '#ec4899', '#14b8a6', '#f97316', '#84cc16',
];

// ─── Helpfulness thresholds (one definition for every card, table and color) ──

/** At or above: "High Performing", shown green */
export const HELPFUL_HIGH_PCT = 80;
/** Below: "Low Performing", shown red. Between the two: amber. */
export const HELPFUL_LOW_PCT = 70;

/** Tailwind text color for a helpful ratio (0–1). */
export function helpfulColorClass(ratio: number): string {
  const pctValue = ratio * 100;
  if (pctValue >= HELPFUL_HIGH_PCT) return 'text-green-600';
  if (pctValue >= HELPFUL_LOW_PCT) return 'text-amber-600';
  return 'text-red-500';
}

// ─── Review status ────────────────────────────────────────────────────────────

export const REVIEW_STATUSES: FeedbackReviewStatus[] = ['new', 'reviewed', 'actioned'];

export const REVIEW_STATUS_LABELS: Record<FeedbackReviewStatus, string> = {
  new: 'New',
  reviewed: 'Reviewed',
  actioned: 'Actioned',
};

export const REVIEW_STATUS_STYLES: Record<FeedbackReviewStatus, string> = {
  new: 'bg-sky-50 text-sky-700 border-sky-200',
  reviewed: 'bg-gray-50 text-gray-600 border-gray-200',
  actioned: 'bg-green-50 text-green-700 border-green-200',
};

export function getReviewStatus(r: FeedbackRecord): FeedbackReviewStatus {
  return r.reviewStatus ?? 'new';
}

export function getReasonDisplay(code: string): string {
  return REASON_DISPLAY[code] ?? code;
}

export function pct(a: number, b: number): string {
  if (b === 0) return '0%';
  return `${Math.round((a / b) * 100)}%`;
}

export function applyFilters(records: FeedbackRecord[], filters: DashboardFilters): FeedbackRecord[] {
  return records.filter(r => {
    if (filters.area || filters.item) {
      const { area, item } = classifyFeedback(r);
      if (filters.area && area !== filters.area) return false;
      if (filters.item && item.key !== filters.item) return false;
    }
    if (filters.status && getReviewStatus(r) !== filters.status) return false;
    if (filters.platform && r.platform !== filters.platform) return false;
    if (filters.district && r.districtId !== filters.district) return false;
    if (filters.startDate && r.createdAt.slice(0, 10) < filters.startDate) return false;
    if (filters.endDate && r.createdAt.slice(0, 10) > filters.endDate) return false;
    return true;
  });
}

/**
 * Human-readable list of the active filters. Used by the filter chips and stamped on exports so a
 * downloaded file says what it contains.
 */
export function getFilterChips(
  filters: DashboardFilters,
  allData: FeedbackRecord[]
): { label: string; value: string }[] {
  const chips: { label: string; value: string }[] = [];
  if (filters.area) chips.push({ label: 'Area', value: getAreaLabel(filters.area) });
  if (filters.item) {
    chips.push({ label: 'Item', value: getItemByKey(filters.item)?.label ?? getItemLabelForKey(filters.item, allData) });
  }
  if (filters.status) chips.push({ label: 'Status', value: REVIEW_STATUS_LABELS[filters.status as FeedbackReviewStatus] ?? filters.status });
  if (filters.platform) chips.push({ label: 'Platform', value: formatPlatform(filters.platform) });
  if (filters.district) {
    const match = allData.find(r => r.districtId === filters.district);
    chips.push({ label: 'District', value: (match?.contextJson?.districtName as string) ?? filters.district });
  }
  if (filters.startDate) chips.push({ label: 'From', value: filters.startDate });
  if (filters.endDate) chips.push({ label: 'To', value: filters.endDate });
  return chips;
}
