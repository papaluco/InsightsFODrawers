// Data Dictionary admin (A1): the list rows, filters and counts. Pure TypeScript; the component renders what this decides.

import type { Audience, DictTable, Dictionary, QrModule, TenantScope } from '../engine/dictionary';
import { defaultFriendlyName, effectiveVisibility, findColumn, findTable } from '../engine/dictionary';

export type TableStatus = 'Suggested' | 'Approved' | 'Changed' | 'Blocked';

const STATUS: Record<string, TableStatus> = { suggested: 'Suggested', approved: 'Approved', changed: 'Changed', blocked: 'Blocked' };
export const statusLabel = (raw: string): TableStatus => STATUS[raw] ?? 'Suggested';

export interface DictionaryRow {
  /** Raw name, e.g. DE_ImportHeader. */
  table: string;
  friendlyName: string;
  module: QrModule;
  tenantScope: TenantScope;
  audience: Audience;
  columns: number;
  pii: number;
  blocked: number;
  hidden: number;
  status: TableStatus;
  reviewedBy: string | null;
  reviewedOn: string | null;
  /** The table or one of its columns has a rule set in SC Admin. */
  adminRules: boolean;
}

export interface TableReview { table: string; status: string; reviewedBy: string | null; reviewedOn: string | null }

export function buildDictionaryRows(dict: Dictionary, reviews: TableReview[]): DictionaryRow[] {
  const byTable = new Map(reviews.map((r) => [r.table.toLowerCase(), r]));
  return [...dict.tables.values()]
    .filter((t) => t.mirrored)
    .map((t) => rowFor(dict, t, byTable.get(t.name.toLowerCase())))
    .sort((a, b) => a.friendlyName.localeCompare(b.friendlyName));
}

function rowFor(dict: Dictionary, t: DictTable, review?: TableReview): DictionaryRow {
  const vis = t.columns.map((c) => effectiveVisibility(dict, c));
  return {
    table: t.name,
    friendlyName: t.friendlyName,
    module: t.module,
    tenantScope: t.tenantScope,
    audience: t.audience,
    columns: t.columns.length,
    pii: vis.filter((v) => v === 'PII').length,
    blocked: vis.filter((v) => v === 'Blocked').length,
    hidden: vis.filter((v) => v === 'Hidden').length,
    status: statusLabel(review?.status ?? t.status),
    reviewedBy: review?.reviewedBy ?? null,
    reviewedOn: review?.reviewedOn ?? null,
    adminRules: t.overrides.some((id) => id.startsWith('admin:')) || t.columns.some((c) => c.overrides.some((id) => id.startsWith('admin:'))),
  };
}

export interface DictionaryFilters {
  module: 'All' | QrModule;
  tenantScope: 'All' | TenantScope;
  status: 'All' | TableStatus;
  hasPii: 'All' | 'Yes' | 'No';
  name: string;
}
export const EMPTY_DICTIONARY_FILTERS: DictionaryFilters = { module: 'All', tenantScope: 'All', status: 'All', hasPii: 'All', name: '' };

export function filterRows(rows: DictionaryRow[], f: DictionaryFilters): DictionaryRow[] {
  const q = f.name.trim().toLowerCase();
  return rows.filter((r) =>
    (f.module === 'All' || r.module === f.module) &&
    (f.tenantScope === 'All' || r.tenantScope === f.tenantScope) &&
    (f.status === 'All' || r.status === f.status) &&
    (f.hasPii === 'All' || (f.hasPii === 'Yes') === r.pii > 0) &&
    (!q || `${r.friendlyName} ${r.table}`.toLowerCase().includes(q)),
  );
}

/** The Review queue tab: tables still Suggested or Changed (the scan found a difference). */
export const inReviewQueue = (r: DictionaryRow): boolean => r.status === 'Suggested' || r.status === 'Changed';

/** The modules a role may change: Platform admin all, a module PM their own, Customer Support none. */
export function canEditModule(access: 'none' | 'read' | 'all' | 'DataExchange', module: QrModule): boolean {
  return access === 'all' || (access === 'DataExchange' && module === 'DataExchange');
}

/**
 * "Description (DE_Vendor.Description)" or "Vendors (DE_Vendor)": the dictionary's friendly name with the raw name in brackets, for
 * admin screens (Prompt 5 item 39). District-facing text drops the brackets.
 */
export function friendlyRef(dict: Dictionary, raw: string): string {
  const [table, column] = raw.replace(/^dbo\./, '').split('.');
  const t = findTable(dict, table);
  if (!column) return `${t?.friendlyName ?? defaultFriendlyName(table)} (${table})`;
  const c = t ? findColumn(t, column) : undefined;
  return `${c?.friendlyName ?? defaultFriendlyName(column)} (${table}.${column})`;
}
