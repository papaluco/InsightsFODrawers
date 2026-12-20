// Loads Query Reports reference data into qr_app (plan 3.6, 3.7) through public.qr_load_reference (upserts):
//   - the Data Dictionary seed, unchanged (all 707 tables, their columns, the 809 relationships)
//   - the prototype overrides (data/dictionaryOverrides.json, every row "PM review required")
//   - the function catalog and the smart parameters
//
// qr_load_reference is not executable by the browser roles. Before running, grant it for the load and revoke it after:
//   grant execute on function public.qr_load_reference(text, jsonb) to anon;
//   node scripts/qr-seed/loadReference.mjs
//   revoke execute on function public.qr_load_reference(text, jsonb) from anon;
//
// Reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from .env (no service key).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { expandOverrides } from '../../src/features/queryReports/engine/dictionaryOverrides.ts';
import { moduleForTable } from '../../src/features/queryReports/engine/dictionary.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));

const env = Object.fromEntries(
  readFileSync(resolve(root, '.env'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_ANON_KEY;

const seed = read('docs/query-reports/data/data-dictionary-seed-system.json');
const mirrored = new Set(read('src/features/queryReports/data/mirroredTables.json').tables.map((t) => t.toLowerCase()));
const overridesFile = read('src/features/queryReports/data/dictionaryOverrides.json');
const catalog = read('src/features/queryReports/data/functionCatalog.json');
const smart = read('src/features/queryReports/data/smartParameters.json');

async function load(kind, rows, chunk = 1000) {
  let total = 0;
  for (let i = 0; i < rows.length; i += chunk) {
    const res = await fetch(`${URL_}/rest/v1/rpc/qr_load_reference`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_kind: kind, p_rows: rows.slice(i, i + chunk) }),
    });
    if (!res.ok) throw new Error(`${kind}: ${res.status} ${await res.text()}`);
    total += Number(await res.json());
  }
  console.log(`${kind}: ${total} rows`);
}

const tables = seed.tables.map((t) => ({
  database: seed.database,
  schema_name: t.schema,
  table_name: t.table,
  grp: t.group,
  module: moduleForTable(t.table),
  tenant_scope: t.tenantScope,
  region_path: t.regionPath,
  audience: t.audience,
  status: t.status,
  reason: t.reason,
  mirrored: t.schema === 'dbo' && mirrored.has(t.table.toLowerCase()),
  friendly_name: null,
  description: null,
}));

const columns = seed.tables.flatMap((t) =>
  t.columns.map((c, i) => ({
    database: seed.database,
    schema_name: t.schema,
    table_name: t.table,
    column_name: c.name,
    ordinal: i + 1,
    data_type: c.type,
    max_length: typeof c.maxLength === 'number' ? c.maxLength : c.maxLength === 'MAX' ? -1 : null, // MAX → -1 (SQL Server convention)
    nullable: c.nullable,
    primary_key: c.primaryKey,
    visibility: c.visibility,
    resolve_table: c.resolveTo?.table ?? null,
    resolve_column: c.resolveTo?.column ?? null,
    reason: c.reason,
  })),
);

const relationships = seed.relationships.map((r) => ({
  database: seed.database,
  child: r.child,
  child_column: r.childColumn,
  parent: r.parent,
  parent_column: r.parentColumn,
  source: r.source,
}));

const overrides = expandOverrides(overridesFile).map((o) => ({ ...o, database: seed.database, schema_name: 'dbo', locked: true }));

const functions = catalog.functions.map((f) => ({
  name: f.name,
  category: f.category,
  args: f.args,
  return_type: f.returnType,
  description: f.description,
  example: f.example,
  pg_template: f.pg,
}));

const smartParameters = smart.parameters.map((p) => ({
  id: p.id,
  name: p.name,
  meaning: p.meaning,
  resolves_to: p.resolvesTo,
  depends_on: p.dependsOn ?? null,
  active: true,
}));

await load('dd_table', tables);
await load('dd_column', columns, 1500);
await load('dd_relationship', relationships);
await load('dd_override', overrides);
await load('function_catalog', functions);
await load('smart_parameter', smartParameters);
await load('dd_scan', [{ database: seed.database, last_scan: '2026-12-09T02:00:00Z' }]);
console.log('Reference data loaded.');
