/**
 * KPI-specific types for selective refresh infrastructure
 *
 * Phase 1A infrastructure: types only, no implementation yet.
 */

/**
 * Defines which KPIs should be executed in a refresh cycle
 * Empty scope = execute all active KPIs
 * Specific scope = execute only these KPIs
 */
export type ExecutionScope = {
  kpiNames?: Set<string>;
  benchmarkIds?: Set<number>;
};

/**
 * Metadata for KPI execution context
 */
export interface KpiExecutionContext {
  benchmarkId: number;
  name: string;
  isEnabled: boolean;
  isActive: boolean;
  scope?: ExecutionScope;
}

/**
 * Result of execution decision
 */
export interface KpiExecutionDecision {
  benchmarkId: number;
  shouldExecute: boolean;
  reason?: string;
}

/**
 * KPI execution criteria
 * Used by canExecuteKpi() to evaluate whether a KPI should run
 */
export interface KpiExecutionCriteria {
  isEnabled: boolean;
  isActive: boolean;
  scope?: ExecutionScope;
  hasBenchmark?: boolean;
}

/**
 * Describes what changed in KPI configuration
 * Produced by buildKpiRefreshRequest() after comparing two KPI arrays
 * Consumed by refreshAffectedKpis() to determine which KPIs to reload
 *
 * Uses KPI.name (domain identity like "Meals", "Revenue") not preferenceId (database ID).
 * This keeps orchestration decoupled from persistence identifiers.
 */
export interface KpiRefreshRequest {
  enabledIds: string[]; // KPI.name values that transitioned OFF → ON (e.g., ["Meals"])
  disabledIds: string[]; // KPI.name values that transitioned ON → OFF
  reorderedIds: string[]; // KPI.name values whose display order changed
}
