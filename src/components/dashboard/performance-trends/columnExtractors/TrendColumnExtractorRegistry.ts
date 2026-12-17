import { FEATURE_NAMES } from '../../../../constants';
import type { ITrendColumnExtractor } from './ITrendColumnExtractor';

// Extractors live in toolTips/extractors/ alongside their paired tooltip files
import { DefaultColumnExtractor } from '../components/toolTips/extractors/DefaultColumnExtractor';
import { MplhColumnExtractor } from '../components/toolTips/extractors/MplhColumnExtractor';
import { InventoryValueColumnExtractor } from '../components/toolTips/extractors/InventoryValueColumnExtractor';
import { InventoryTurnoverColumnExtractor } from '../components/toolTips/extractors/InventoryTurnoverColumnExtractor';
import { PhysicalDiscrepancyColumnExtractor } from '../components/toolTips/extractors/PhysicalDiscrepancyColumnExtractor';

const defaultExtractor = new DefaultColumnExtractor();

const registry = new Map<number, ITrendColumnExtractor>([
  [FEATURE_NAMES.MPLH_BENCHMARK_ID,                           new MplhColumnExtractor()],
  [FEATURE_NAMES.INVENTORY_BENCHMARK_ID,                      new InventoryValueColumnExtractor()],
  [FEATURE_NAMES.TREND_INVENTORY_RATE_BENCHMARK_ID,           new InventoryTurnoverColumnExtractor()],
  [FEATURE_NAMES.PHYSICAL_INVENTORY_DISCREPANCY_BENCHMARK_ID, new PhysicalDiscrepancyColumnExtractor()],
]);

export function getColumnExtractor(benchmarkId: number | undefined): ITrendColumnExtractor {
  return (benchmarkId !== undefined && registry.get(benchmarkId)) || defaultExtractor;
}
