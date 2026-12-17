import { KPI_TYPES, MEAL_TYPES } from '../../../constants';
import { KpiExportAdapterRegistry } from './KpiExportAdapterRegistry';
import { MplhExportAdapter } from './kpi/MplhExportAdapter';
import { PnaExportAdapter } from './kpi/PnaExportAdapter';
import { EnpExportAdapter } from './kpi/EnpExportAdapter';
import { RevenueExportAdapter } from './kpi/RevenueExportAdapter';
import { RevenuePerMeqExportAdapter } from './kpi/RevenuePerMeqExportAdapter'; // NXT-80220
import { WasteExportAdapter } from './kpi/WasteExportAdapter';
import { MealParticipationExportAdapter } from './kpi/MealParticipationExportAdapter';
import { EcoDisExportAdapter } from './kpi/EcoDisExportAdapter';
import { MeqsExportAdapter } from './kpi/MeqsExportAdapter';
import { InventoryValueExportAdapter } from './kpi/InventoryValueExportAdapter';
import { InventoryTurnoverExportAdapter } from './kpi/InventoryTurnoverExportAdapter';
import { PhysicalInventoryExportAdapter } from './kpi/PhysicalInventoryExportAdapter';
import { MealsExportAdapter } from './kpi/MealsExportAdapter';
import { AlaCartExportAdapter } from './kpi/AlaCartExportAdapter';
import { ReimbursablesAdapter } from './kpi/ReimbursablesAdapter';

let registered = false;

// Call once at app startup (idempotent)
export function registerKpiExportAdapters(): void {
  if (registered) return;
  registered = true;

  KpiExportAdapterRegistry.register(KPI_TYPES.MPLH,   new MplhExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.PNA,    new PnaExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.ENP,    new EnpExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.REVENUE,new RevenueExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.REVENUE_PER_MEQ, new RevenuePerMeqExportAdapter()); // NXT-80220
  KpiExportAdapterRegistry.register(KPI_TYPES.WASTE,  new WasteExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.MEQS,   new MeqsExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.MEALS,  new MealsExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.ECODIS, new EcoDisExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.INVENTORY,                  new InventoryValueExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.INVENTORY_TURNOVER_RATE,    new InventoryTurnoverExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY, new PhysicalInventoryExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.A_LA_CARTE, new AlaCartExportAdapter());
  KpiExportAdapterRegistry.register(KPI_TYPES.REIMBURSABLES, new ReimbursablesAdapter());

  const mealAdapter = new MealParticipationExportAdapter();
  KpiExportAdapterRegistry.register(MEAL_TYPES.BREAKFAST, mealAdapter);
  KpiExportAdapterRegistry.register(MEAL_TYPES.LUNCH,     mealAdapter);
  KpiExportAdapterRegistry.register(MEAL_TYPES.SNACK,     mealAdapter);
  KpiExportAdapterRegistry.register(MEAL_TYPES.SUPPER,    mealAdapter);
}
