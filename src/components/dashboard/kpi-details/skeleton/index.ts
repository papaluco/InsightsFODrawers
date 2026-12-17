/**
 * KPI Details Skeleton System
 *
 * Provides reusable skeleton components for loading states across all KPI detail pages.
 * Uses layout variants (participation, multi-table, etc.) rather than KPI-specific implementations.
 */

export { KpiDetailsSkeleton } from './KpiDetailsSkeleton';
export { KpiSummaryCardsSkeleton } from './KpiSummaryCardsSkeleton';
export { KpiSummaryCardSkeleton } from './KpiSummaryCardSkeleton';
export { KpiSummaryTextSkeleton } from './KpiSummaryTextSkeleton';
export { KpiSectionSkeleton } from './KpiSectionSkeleton';
export { KpiTableSkeleton } from './KpiTableSkeleton';
export { KpiTableRowSkeleton } from './KpiTableRowSkeleton';
export { KpiAboutMetricSkeleton } from './KpiAboutMetricSkeleton';

export { SKELETON_CONFIG } from './skeletonConfig';
export type { KpiDetailsSkeletonVariant } from './skeletonConfig';

export { getKpiSkeletonVariant, SKELETON_MIGRATED_KPIS } from './kpiSkeletonMapping';
