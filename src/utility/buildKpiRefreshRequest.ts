import { KPI } from "../types";
import { KpiRefreshRequest } from "../types/kpi";

/**
 * Compare two KPI configurations and describe what changed.
 *
 * Pure function: no side effects, no external dependencies.
 * Input: two KPI arrays (before and after modal save)
 * Output: structured description of changes using domain identities (KPI names, not database IDs)
 *
 * Maps from preferenceId (persistence layer) to KPI.name (orchestration layer).
 * This keeps orchestration decoupled from database identifiers.
 */
export function buildKpiRefreshRequest(
  previous: KPI[],
  current: KPI[]
): KpiRefreshRequest {
  const enabledIds: string[] = [];
  const disabledIds: string[] = [];
  const reorderedIds: string[] = [];

  // Map previous by preferenceId for easy lookup
  const prevMap = new Map(previous.map((kpi) => [kpi.preferenceId, kpi]));
  const currMap = new Map(current.map((kpi) => [kpi.preferenceId, kpi]));

  // Find enabled (OFF → ON) and reordered KPIs
  current.forEach((currKpi) => {
    const prevKpi = prevMap.get(currKpi.preferenceId);

    if (!prevKpi) {
      // New KPI (should not happen in normal flow, but be safe)
      if (currKpi.isActive) {
        enabledIds.push(currKpi.name);
      }
    } else if (!prevKpi.isActive && currKpi.isActive) {
      // Transitioned OFF → ON (use domain identity: kpi.name)
      enabledIds.push(currKpi.name);
    } else if (prevKpi.isActive === currKpi.isActive) {
      // Same active state, check if order changed
      const prevIndex = previous.indexOf(prevKpi);
      const currIndex = current.indexOf(currKpi);
      if (prevIndex !== currIndex) {
        reorderedIds.push(currKpi.name);
      }
    }
  });

  // Find disabled (ON → OFF) KPIs
  previous.forEach((prevKpi) => {
    const currKpi = currMap.get(prevKpi.preferenceId);

    if (!currKpi) {
      // Removed KPI (should not happen in normal flow)
      if (prevKpi.isActive) {
        disabledIds.push(prevKpi.name);
      }
    } else if (prevKpi.isActive && !currKpi.isActive) {
      // Transitioned ON → OFF (use domain identity: kpi.name)
      disabledIds.push(prevKpi.name);
    }
  });

  return {
    enabledIds,
    disabledIds,
    reorderedIds,
  };
}
