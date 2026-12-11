// Expands data/dictionaryOverrides.json into qr_app.dd_override rows (plan 3.7, PO decision 13).
// Every row is "PM review required". Used by the engine (tests, browser fallback) and by
// scripts/qr-seed/loadReference.mjs, so this file has no imports.

import type { OverrideRow } from './dictionary.ts';

export interface OverridesFile {
  overrides: Array<{
    id: string;
    target: 'table' | 'column' | 'relationship';
    table: string;
    column?: string;
    changes: Record<string, unknown>;
    reason: string;
  }>;
  tableLabels: Record<string, [string, string]>;
  columnLabels: Record<string, string>;
  meanings: Record<string, string>;
}

export function expandOverrides(file: OverridesFile): OverrideRow[] {
  const rows: OverrideRow[] = file.overrides.map((o) => ({
    id: o.id,
    target: o.target,
    table_name: o.table,
    column_name: o.column ?? null,
    changes: o.changes,
    reason: o.reason,
    pm_review_required: true,
  }));

  for (const [table, [friendlyName, description]] of Object.entries(file.tableLabels)) {
    rows.push({
      id: `label:${table}`,
      target: 'table',
      table_name: table,
      column_name: null,
      changes: { friendlyName, description },
      reason: 'Friendly name and description for the Data panel (the seed has none).',
      pm_review_required: true,
    });
  }

  for (const [ref, friendlyName] of Object.entries(file.columnLabels)) {
    const [table, column] = ref.split('.');
    rows.push({
      id: `label:${ref}`,
      target: 'column',
      table_name: table,
      column_name: column,
      changes: { friendlyName },
      reason: 'Friendly name for the Data panel (the seed has none).',
      pm_review_required: true,
    });
  }

  for (const [ref, meaning] of Object.entries(file.meanings)) {
    const [table, column] = ref.split('.');
    rows.push({
      id: `meaning:${ref}`,
      target: 'column',
      table_name: table,
      column_name: column,
      changes: { meaning },
      reason: 'Meaning tag for smart parameters and cascading filters (the seed has none).',
      pm_review_required: true,
    });
  }

  return rows;
}
