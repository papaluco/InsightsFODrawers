import type { ExportStatus, IPDFTextPart } from '../contracts/ExportContracts';
import type { IKpiSummaryPart } from '../../../utility/kpiSummaries';
import { getExportStatus } from '../../../utility/benchmarkStatusColor';

/**
 * One row of `cellStatuses`: the benchmark colour on the given column indices, null
 * elsewhere. Mirrors the UI rows that colour only their status-bearing cells (e.g.
 * MPLH's MPLH and Difference columns) off the row's own benchmarkStatusId.
 */
export const rowStatuses = (
  statusId: number | null | undefined,
  columnCount: number,
  statusColumns: number[],
): (ExportStatus | null)[] => {
  const status = getExportStatus(statusId);
  return Array.from({ length: columnCount }, (_, i) =>
    statusColumns.includes(i) ? status : null,
  );
};

/** Format a number as USD currency: -$1,234.56 or $1,234.56 */
export const fmtUSD = (v?: number): string => {
  const val = v ?? 0;
  const formatted = Math.abs(val).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return val < 0 ? `-$${formatted}` : `$${formatted}`;
};

/** Format a whole count the way the drawer's formatInteger does: 125,400 */
export const fmtCount = (v?: number): string => Number(v ?? 0).toLocaleString('en-US');

/** Format a percentage the way the drawer's formatDecimal does: 1,234.56% */
export const fmtPct = (v?: number): string =>
  `${Number(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

/** Format a number as USD with accounting-style parentheses for negatives: ($1,234.56) */
export const fmtUSDAccounting = (v?: number): string => {
  const val = v ?? 0;
  const abs = Math.abs(val);
  const formatted = abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return val < 0 ? `($${formatted})` : `$${formatted}`;
};

/**
 * Map shared KPI summary parts (see utility/kpiSummaries) onto PDF text runs.
 * `value` parts take the section's benchmark status colour; `neutral` parts are
 * bold but uncoloured — the same split KpiOverviewPanel applies on screen.
 */
export const toPdfTextParts = (
  parts: IKpiSummaryPart[] | null | undefined,
  status: ExportStatus,
): IPDFTextPart[] | undefined =>
  parts?.map(part => ({
    text: part.text,
    bold: part.emphasis != null,
    ...(part.emphasis === 'value' ? { status } : {}),
  }));
