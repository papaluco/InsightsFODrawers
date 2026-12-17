/**
 * Maps each KPI to its skeleton variant.
 * This single source of truth drives which KPIs get skeletons vs spinners.
 */

import { KpiDetailsSkeletonVariant } from './skeletonConfig';
import { KPI_TYPES, MEAL_TYPES } from '../../../../constants';

/**
 * Resolves the skeleton variant for a given KPI.
 * Returns undefined if the KPI hasn't been migrated to skeletons yet.
 */
export function getKpiSkeletonVariant(
  kpiName: string | undefined
): KpiDetailsSkeletonVariant | undefined {
  if (!kpiName) return undefined;

  // Meal participation KPIs (all 4 use the same skeleton)
  switch (kpiName) {
    case MEAL_TYPES.BREAKFAST:
    case MEAL_TYPES.LUNCH:
    case MEAL_TYPES.SNACK:
    case MEAL_TYPES.SUPPER:
    case KPI_TYPES.MEALS:
      return 'participation';

    // Multi-table KPIs (ENP, MPLH, PNA)
    case KPI_TYPES.ENP:
    case KPI_TYPES.MPLH:
    case KPI_TYPES.PNA:
      return 'multi-table';

    // Overview-table KPIs (single table + overview)
    case KPI_TYPES.REIMBURSABLES:
    case KPI_TYPES.A_LA_CARTE:
    case KPI_TYPES.INVENTORY_TURNOVER_RATE:
    case KPI_TYPES.WASTE:
    case KPI_TYPES.REVENUE:
    case KPI_TYPES.REVENUE_PER_MEQ: // NXT-80220
    case KPI_TYPES.MEQS:
      return 'overview-table';

    // Eligibility KPIs (Eco Dis: summary table + school eligibility table)
    case KPI_TYPES.ECODIS:
      return 'eligibility';

    // Inventory-specific KPIs
    case KPI_TYPES.INVENTORY:
      return 'inventory';

    case KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY:
      return 'discrepancy';

    // Not yet migrated to skeletons
    default:
      return undefined;
  }
}

/**
 * List of KPIs that have been migrated to skeletons.
 * Useful for quickly checking if a KPI should show skeleton vs spinner.
 */
export const SKELETON_MIGRATED_KPIS = new Set<string>([
  MEAL_TYPES.BREAKFAST,
  MEAL_TYPES.LUNCH,
  MEAL_TYPES.SNACK,
  MEAL_TYPES.SUPPER,
  KPI_TYPES.MEALS,
  KPI_TYPES.ENP,
  KPI_TYPES.MPLH,
  KPI_TYPES.PNA,
  KPI_TYPES.REIMBURSABLES,
  KPI_TYPES.A_LA_CARTE,
  KPI_TYPES.INVENTORY_TURNOVER_RATE,
  KPI_TYPES.WASTE,
  KPI_TYPES.REVENUE,
  KPI_TYPES.REVENUE_PER_MEQ, // NXT-80220
  KPI_TYPES.MEQS,
  KPI_TYPES.ECODIS,
  KPI_TYPES.INVENTORY,
  KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY,
]);
