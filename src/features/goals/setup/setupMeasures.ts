/**
 * KPIs and measures for setup step 1 (NXT-78516, BRD §5.1, §5.3). Names, units and direction come from
 * KPI_DEFINITIONS; the measure saved on the goal is chosen here (Waste can be dollars or a percentage).
 */

import { getKpiDefinition, type KpiDisplayFormat } from '../../../constants/kpiDefinitions';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import type { GoalMeasure } from '../types';
import { getGoalKpiSubject } from '../ui/goalStatement';

/** Tile groups (Phase 7 brief). */
export const KPI_GROUPS: ReadonlyArray<{ title: string; kpis: ComparisonKpiKey[] }> = [
  { title: 'Participation', kpis: ['Breakfast', 'Lunch', 'Snack', 'Supper', 'Eco Dis'] },
  { title: 'Financial', kpis: ['Revenue', 'A La Carte', 'Reimbursement'] },
  { title: 'Operations', kpis: ['Meals', 'MEQs', 'MPLH', 'Waste', 'PNA', 'ENP'] },
  { title: 'Inventory', kpis: ['Inventory Value', 'Inventory Turnover Rate', 'Physical Inventory Discrepancy'] },
];

const UNIT_TEXT: Record<KpiDisplayFormat, string> = {
  percent: 'Percent (%)',
  currency: 'Dollars ($)',
  count: 'Count',
  mplh: 'Meals per labor hour',
  days: 'Days',
  percentOfInventoryValue: '% of inventory value',
};

const DIRECTION_TEXT = { higher: 'Higher is better', lower: 'Lower is better', none: 'No direction' } as const;

/** What a KPI tile shows: name, unit and direction. */
export function getKpiTile(kpi: ComparisonKpiKey): { name: string; unit: string; direction: string } {
  const d = getKpiDefinition(kpi);
  return { name: d.name, unit: UNIT_TEXT[d.displayFormat], direction: DIRECTION_TEXT[d.favorableDirection] };
}

export const PARTICIPATION_KPIS: readonly ComparisonKpiKey[] = ['Breakfast', 'Lunch', 'Snack', 'Supper'];

export type WasteUnit = 'dollars' | 'percent';

/** Only Waste asks which measure to use (§5.3). */
export function needsMeasureChoice(kpi: ComparisonKpiKey | null): boolean {
  return kpi === 'Waste';
}

const MEASURES: Partial<Record<ComparisonKpiKey, GoalMeasure>> = {
  'Eco Dis': { aggregation: 'rate', unit: 'percent', label: 'Economically disadvantaged (%)' },
  Revenue: { aggregation: 'total', unit: 'dollars', label: 'Revenue ($)' },
  'A La Carte': { aggregation: 'total', unit: 'dollars', label: 'A la carte sales ($)' },
  Reimbursement: { aggregation: 'total', unit: 'dollars', label: 'Reimbursement ($)' },
  Meals: { aggregation: 'total', unit: 'count', label: 'Meals served' },
  MEQs: { aggregation: 'total', unit: 'count', label: 'Meal equivalents (MEQs)' },
  MPLH: { aggregation: 'rate', unit: 'mplh', label: 'Meals per labor hour' },
  PNA: { aggregation: 'rate', unit: 'percent', label: 'Paid not applied (%)' },
  ENP: { aggregation: 'rate', unit: 'percent', label: 'Eligible not participating (%)' },
  'Inventory Value': { aggregation: 'snapshot', unit: 'dollars', label: 'Inventory value ($)' },
  'Inventory Turnover Rate': { aggregation: 'rate', unit: 'days', label: 'Inventory turnover (days)' },
  'Physical Inventory Discrepancy': { aggregation: 'rate', unit: 'percent', label: 'Discrepancy (% of inventory value)' },
};

export const WASTE_MEASURES: Record<WasteUnit, GoalMeasure> = {
  dollars: { aggregation: 'total', unit: 'dollars', label: 'Waste ($)' },
  percent: { aggregation: 'rate', unit: 'percent', label: 'Waste (% of food cost)' },
};

/** The measure saved on the goal; null until Waste's unit is chosen. */
export function getMeasureFor(kpi: ComparisonKpiKey | null, wasteUnit: WasteUnit | null): GoalMeasure | null {
  if (!kpi) return null;
  if (kpi === 'Waste') return wasteUnit ? WASTE_MEASURES[wasteUnit] : null;
  if (PARTICIPATION_KPIS.includes(kpi)) return { aggregation: 'rate', unit: 'percent', label: 'Participation rate (%)' };
  return MEASURES[kpi] ?? null;
}

const UNIT_SYMBOL = { percent: '%', dollars: '$', count: 'count', mplh: 'MPLH', days: 'days' } as const;

/** Step rail summary: "Lunch participation (%)", "Revenue ($)", "Waste (% of food cost)". */
export function describeMeasure(kpi: ComparisonKpiKey, measure: GoalMeasure | null): string {
  const subject = getGoalKpiSubject(kpi);
  if (!measure) return subject;
  if (measure.label.toLowerCase().startsWith(subject.toLowerCase())) return measure.label;
  return `${subject} (${UNIT_SYMBOL[measure.unit]})`;
}
