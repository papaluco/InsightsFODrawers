// Data Dictionary model for the Query Reports engine (brief: "Data Dictionary"; plan 3.7).
// The rule-generated seed is loaded unchanged; prototype overrides (all "PM review required") are merged over it.
// Pure TS: built from the seed JSON (tests, loader) or from public.qr_get_dictionary (browser).
//
// Imports use explicit .ts extensions so scripts/qr-seed/loadReference.mjs can run this file with Node.

export type TenantScope = 'Regional' | 'Chained' | 'Global' | 'Needs review' | 'Blocked';
export type Audience = 'District + Support' | 'Support only' | 'None';
export type Visibility = 'Visible' | 'Hidden' | 'PII' | 'ResolveToName' | 'Blocked';
export type Meaning = 'Date' | 'Site' | 'Site type' | 'District' | 'Vendor';
export type QrModule = 'System' | 'DataExchange';

/** Seed shapes (docs/query-reports/data/data-dictionary-seed-system.json). */
export interface SeedColumn {
  name: string;
  type: string;
  /** Characters; "MAX" in the seed (stored as -1 in qr_app.dd_column, the SQL Server convention). */
  maxLength: number | 'MAX' | null;
  nullable: boolean;
  primaryKey: boolean;
  visibility: Visibility;
  resolveTo: { table: string; column: string } | null;
  reason: string;
}
export interface SeedTable {
  schema: string;
  table: string;
  group: string;
  tenantScope: TenantScope;
  regionPath: string[] | null;
  audience: Audience;
  status: string;
  reason: string;
  columns: SeedColumn[];
}
export interface SeedRelationship {
  child: string;
  childColumn: string;
  parent: string;
  parentColumn: string;
  source: 'foreignKey' | 'suggested' | 'manual';
}
export interface DictionarySeed {
  database: string;
  tables: SeedTable[];
  relationships: SeedRelationship[];
}

/** One override row (qr_app.dd_override). */
export interface OverrideRow {
  id: string;
  target: 'table' | 'column' | 'relationship';
  table_name: string;
  column_name: string | null;
  changes: Record<string, unknown>;
  reason: string;
  pm_review_required: boolean;
}

export interface DictColumn {
  name: string;
  /** SQL Server type from the schema export. */
  type: string;
  /** -1 = MAX */
  maxLength: number | null;
  primaryKey: boolean;
  visibility: Visibility;
  resolveTo: { table: string; column: string } | null;
  friendlyName: string;
  description: string | null;
  meaning: Meaning | null;
  /** Ids of overrides applied to this column (PM review required). */
  overrides: string[];
}

export interface DictTable {
  /** Canonical key, e.g. dbo.DE_ImportHeader */
  key: string;
  schema: string;
  name: string;
  friendlyName: string;
  description: string | null;
  module: QrModule;
  tenantScope: TenantScope;
  regionPath: string[] | null;
  audience: Audience;
  status: string;
  mirrored: boolean;
  columns: DictColumn[];
  overrides: string[];
}

export interface Dictionary {
  database: string;
  tables: Map<string, DictTable>; // key: lower-case table name without schema
  relationships: SeedRelationship[];
}

// ---------------------------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------------------------

/** Prototype rule (PO decision 14): DE_* tables are Data Exchange, everything else in the System database is System. */
export function moduleForTable(name: string): QrModule {
  return name.toUpperCase().startsWith('DE_') ? 'DataExchange' : 'System';
}

/** Seed status "suggested" counts as Approved in the prototype (PO decision; PM review before production). */
export function isApproved(status: string): boolean {
  // 'changed': the scan found a difference in the table. Its existing columns keep working; a new column stays invisible until approved.
  return status === 'approved' || status === 'suggested' || status === 'changed';
}

/** Readable default: "DE_ImportHeader" → "DE Import Header", "CreatedOn" → "Created On". */
export function defaultFriendlyName(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .trim();
}

export const tableKey = (name: string) => name.replace(/^\[?dbo\]?\./i, '').replace(/[[\]]/g, '').toLowerCase();

// ---------------------------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------------------------

export function buildDictionary(seed: DictionarySeed, overrides: OverrideRow[], mirrored: string[]): Dictionary {
  const mirroredSet = new Set(mirrored.map((m) => m.toLowerCase()));
  const tables = new Map<string, DictTable>();

  for (const t of seed.tables) {
    if (t.schema !== 'dbo') continue; // other schemas (cdc, ImportTable_System, …) are Blocked internal copies
    tables.set(t.table.toLowerCase(), {
      key: `dbo.${t.table}`,
      schema: t.schema,
      name: t.table,
      friendlyName: defaultFriendlyName(t.table),
      description: null,
      module: moduleForTable(t.table),
      tenantScope: t.tenantScope,
      regionPath: t.regionPath,
      audience: t.audience,
      status: t.status,
      mirrored: mirroredSet.has(t.table.toLowerCase()),
      overrides: [],
      columns: t.columns.map((c) => ({
        name: c.name,
        type: c.type,
        maxLength: c.maxLength === 'MAX' ? -1 : c.maxLength,
        primaryKey: c.primaryKey,
        visibility: c.visibility,
        resolveTo: c.resolveTo,
        friendlyName: defaultFriendlyName(c.name),
        description: null,
        meaning: null,
        overrides: [],
      })),
    });
  }

  const relationships: SeedRelationship[] = [...seed.relationships];

  for (const o of overrides) {
    const table = tables.get(o.table_name.toLowerCase());
    if (!table) continue;
    const ch = o.changes;
    if (o.target === 'table') {
      if (typeof ch.tenantScope === 'string') table.tenantScope = ch.tenantScope as TenantScope;
      if (typeof ch.audience === 'string') table.audience = ch.audience as Audience;
      if (Array.isArray(ch.regionPath)) table.regionPath = ch.regionPath as string[];
      if (typeof ch.friendlyName === 'string') table.friendlyName = ch.friendlyName;
      if (typeof ch.description === 'string') table.description = ch.description;
      table.overrides.push(o.id);
    } else if (o.target === 'column') {
      const col = table.columns.find((c) => c.name.toLowerCase() === (o.column_name ?? '').toLowerCase());
      if (!col) continue;
      if (typeof ch.visibility === 'string') col.visibility = ch.visibility as Visibility;
      if (typeof ch.resolveTable === 'string' && typeof ch.resolveColumn === 'string') {
        col.resolveTo = { table: ch.resolveTable, column: ch.resolveColumn };
      }
      if (typeof ch.friendlyName === 'string') col.friendlyName = ch.friendlyName;
      if (typeof ch.description === 'string') col.description = ch.description;
      if (typeof ch.meaning === 'string') col.meaning = ch.meaning as Meaning;
      col.overrides.push(o.id);
    } else if (o.target === 'relationship') {
      const parent = String(ch.parent ?? '');
      const parentColumn = String(ch.parentColumn ?? '');
      const child = `dbo.${table.name}`;
      const existing = relationships.find(
        (r) => r.child === child && r.childColumn === o.column_name && r.parent === parent && r.parentColumn === parentColumn,
      );
      if (existing) existing.source = existing.source === 'suggested' && ch.accept ? 'manual' : existing.source;
      else relationships.push({ child, childColumn: o.column_name ?? '', parent, parentColumn, source: 'manual' });
    }
  }

  return { database: seed.database, tables, relationships };
}

// ---------------------------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------------------------

export function findTable(dict: Dictionary, name: string): DictTable | undefined {
  return dict.tables.get(tableKey(name));
}

export function findColumn(table: DictTable, name: string): DictColumn | undefined {
  const n = name.toLowerCase();
  return table.columns.find((c) => c.name.toLowerCase() === n);
}

/** The RegionId column of a Regional table (DE_Config spells it RegionID). */
export function regionColumn(table: DictTable): DictColumn | undefined {
  return table.columns.find((c) => c.name.toLowerCase() === 'regionid');
}

/** Relationship from child.column to a parent table (foreign key, accepted suggestion or manual link). */
export function linkBetween(dict: Dictionary, child: DictTable, parent: DictTable): SeedRelationship | undefined {
  const c = `dbo.${child.name}`;
  const p = `dbo.${parent.name}`;
  const candidates = dict.relationships.filter((r) => r.child === c && r.parent === p);
  return (
    candidates.find((r) => r.source === 'foreignKey') ??
    candidates.find((r) => r.source === 'manual') ??
    candidates.find((r) => r.source === 'suggested')
  );
}

/**
 * Name shown for a column in the Data panel and as the default column heading. IDs that show as names drop the "Id"
 * ("Config Id" → "Config"); a raw ID (CyberSoft roles only) says so.
 */
export function columnDisplayName(col: DictColumn, raw = false): string {
  if (raw) return `${col.friendlyName} (ID)`;
  if (col.visibility === 'ResolveToName') return col.friendlyName.replace(/\s*(Id|ID)$/, '') || col.friendlyName;
  return col.friendlyName;
}

/** Tables a report builder may use: mirrored and approved, not Blocked, audience not None. */
export function isUsableTable(t: DictTable): boolean {
  return t.mirrored && isApproved(t.status) && t.tenantScope !== 'Blocked' && t.audience !== 'None';
}

/** A Show-as-name column whose lookup table isn't mirrored can't be resolved, so it behaves as Hidden. */
export function effectiveVisibility(dict: Dictionary, col: DictColumn): Visibility {
  if (col.visibility === 'ResolveToName' && col.resolveTo) {
    const target = findTable(dict, col.resolveTo.table);
    if (!target || !target.mirrored) return 'Hidden';
  }
  return col.visibility;
}

/** Map a qr_get_dictionary payload (qr_app rows) back to the seed shape so buildDictionary can be reused. */
export interface DbDictionaryPayload {
  database: string;
  tables: Array<{
    schema_name: string; table_name: string; grp: string | null; tenant_scope: TenantScope; region_path: string[] | null;
    audience: Audience; status: string; reason: string | null; mirrored: boolean;
  }>;
  columns: Array<{
    table_name: string; column_name: string; ordinal: number; data_type: string; max_length: number | null;
    nullable: boolean; primary_key: boolean; visibility: Visibility; resolve_table: string | null;
    resolve_column: string | null; reason: string | null;
  }>;
  relationships: Array<{ child: string; child_column: string; parent: string; parent_column: string; source: SeedRelationship['source'] }>;
  overrides: OverrideRow[];
}

export function seedFromDbPayload(payload: DbDictionaryPayload): { seed: DictionarySeed; mirrored: string[] } {
  const byTable = new Map<string, SeedColumn[]>();
  for (const c of [...payload.columns].sort((a, b) => a.ordinal - b.ordinal)) {
    const list = byTable.get(c.table_name) ?? [];
    list.push({
      name: c.column_name, type: c.data_type, maxLength: c.max_length, nullable: c.nullable, primaryKey: c.primary_key,
      visibility: c.visibility, resolveTo: c.resolve_table && c.resolve_column ? { table: c.resolve_table, column: c.resolve_column } : null,
      reason: c.reason ?? '',
    });
    byTable.set(c.table_name, list);
  }
  return {
    seed: {
      database: payload.database,
      tables: payload.tables.map((t) => ({
        schema: t.schema_name, table: t.table_name, group: t.grp ?? '', tenantScope: t.tenant_scope, regionPath: t.region_path,
        audience: t.audience, status: t.status, reason: t.reason ?? '', columns: byTable.get(t.table_name) ?? [],
      })),
      relationships: payload.relationships.map((r) => ({
        child: r.child, childColumn: r.child_column, parent: r.parent, parentColumn: r.parent_column, source: r.source,
      })),
    },
    mirrored: payload.tables.filter((t) => t.mirrored).map((t) => t.table_name),
  };
}
