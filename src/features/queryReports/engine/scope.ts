// Region scoping (brief: Query safety layer 4; decision "Chained tables"; plan 4.4).
// Every table reference is replaced by a derived table filtered to the districts in scope, following the table's
// chain in the Data Dictionary when it has no RegionId of its own. This is the prototype's stand-in for the
// production RegionId sanitizer. Fails closed: a table that can't be scoped is rejected.

import { findTable, linkBetween, regionColumn, type Dictionary, type DictTable } from './dictionary';

export const PG_SCHEMA = 'qr_demo';

export const quoteIdent = (name: string) => `"${name.replace(/"/g, '""')}"`;
export const pgTable = (table: DictTable) => `${PG_SCHEMA}.${quoteIdent(table.name)}`;

export function regionArray(regionIds: number[]): string {
  const ids = regionIds.map((n) => {
    if (!Number.isInteger(n)) throw new Error(`Invalid RegionId ${n}`);
    return String(n);
  });
  return `ARRAY[${ids.join(', ')}]::integer[]`;
}

export type ScopeResult =
  | { ok: true; sql: string; scoped: boolean }
  | { ok: false; reason: string };

/** Columns the read-only role may read: everything except Blocked columns (NF_User.Password). */
function selectableColumns(table: DictTable, alias: string): string {
  return table.columns
    .filter((c) => c.visibility !== 'Blocked')
    .map((c) => `${alias}.${quoteIdent(c.name)}`)
    .join(', ');
}

/**
 * SQL for one table reference, aliased as the user wrote it.
 * Global lookups are not filtered; Regional tables filter on their RegionId; Chained tables use nested EXISTS along
 * the dictionary's region path.
 */
export function scopedTableSql(
  dict: Dictionary,
  table: DictTable,
  regionIds: number[],
  alias: string,
  allowUnscoped: boolean,
): ScopeResult {
  const hasBlocked = table.columns.some((c) => c.visibility === 'Blocked');
  const as = ` AS ${quoteIdent(alias)}`;

  if (table.tenantScope === 'Global') {
    if (!hasBlocked) return { ok: true, sql: pgTable(table) + as, scoped: false };
    return { ok: true, sql: `(SELECT ${selectableColumns(table, 's0')} FROM ${pgTable(table)} AS s0)${as}`, scoped: false };
  }

  if (regionIds.length === 0) return { ok: false, reason: 'No district is in scope.' };

  if (table.tenantScope === 'Regional') {
    const rc = regionColumn(table);
    if (!rc) return { ok: false, reason: `${table.name} has no RegionId column, so it can't be limited to a district.` };
    return {
      ok: true,
      scoped: true,
      sql:
        `(SELECT ${selectableColumns(table, 's0')} FROM ${pgTable(table)} AS s0 ` +
        `WHERE s0.${quoteIdent(rc.name)} = ANY(${regionArray(regionIds)}))${as}`,
    };
  }

  if (table.tenantScope === 'Chained') {
    const path = table.regionPath ?? [];
    if (path.length < 2) return { ok: false, reason: `${table.name} has no chain to a RegionId.` };
    const chain: DictTable[] = [];
    for (const step of path) {
      const t = findTable(dict, step);
      if (!t || !t.mirrored) return { ok: false, reason: `${table.name}'s chain goes through ${step}, which isn't available.` };
      chain.push(t);
    }
    const last = chain[chain.length - 1];
    const rc = regionColumn(last);
    if (!rc) return { ok: false, reason: `${table.name}'s chain ends at ${last.name}, which has no RegionId.` };

    // Build from the regional end inwards: EXISTS (… s2.RegionId = ANY(…)) nested inside each link.
    let inner = `s${chain.length - 1}.${quoteIdent(rc.name)} = ANY(${regionArray(regionIds)})`;
    for (let i = chain.length - 1; i >= 1; i -= 1) {
      const child = chain[i - 1];
      const parent = chain[i];
      const link = linkBetween(dict, child, parent);
      if (!link) return { ok: false, reason: `No link from ${child.name} to ${parent.name} in the Data Dictionary.` };
      inner =
        `EXISTS (SELECT 1 FROM ${pgTable(parent)} AS s${i} ` +
        `WHERE s${i}.${quoteIdent(link.parentColumn)} = s${i - 1}.${quoteIdent(link.childColumn)} AND ${inner})`;
    }
    return {
      ok: true,
      scoped: true,
      sql: `(SELECT ${selectableColumns(table, 's0')} FROM ${pgTable(table)} AS s0 WHERE ${inner})${as}`,
    };
  }

  // Needs review (no known scope). CyberSoft users may query it unscoped; district users may not.
  if (allowUnscoped) {
    return { ok: true, scoped: false, sql: `(SELECT ${selectableColumns(table, 's0')} FROM ${pgTable(table)} AS s0)${as}` };
  }
  return { ok: false, reason: `${table.name} isn't reviewed yet, so it can't be limited to your district.` };
}
