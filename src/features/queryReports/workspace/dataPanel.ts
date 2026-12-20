// The Data panel (brief screen 3): tables of the chosen module from the Data Dictionary, linked tables nested under them,
// search across fields. Only fields the user may see appear: PII fields show a PII tag and only for PII viewers; Hidden
// columns (keys, audit fields) only for CyberSoft roles, who can also add the raw ID behind a name; Blocked never.

import {
  columnDisplayName,
  effectiveVisibility,
  findTable,
  isUsableTable,
  type Dictionary,
  type DictColumn,
  type DictTable,
  type QrModule,
} from '../engine/dictionary';

export interface PanelField {
  /** Unique within the panel: table.column, with #id for a raw ID. */
  key: string;
  table: DictTable;
  column: DictColumn;
  label: string;
  tag: 'PII' | 'Hidden' | 'ID' | null;
  raw: boolean;
  description: string | null;
}

export interface PanelNode {
  table: DictTable;
  /** The top-level table this node is nested under (a field from a nested table is added relative to it). */
  root: DictTable;
  fields: PanelField[];
  linked: PanelNode[];
}

export interface PanelAudience {
  audience: 'district' | 'cybersoft';
  piiViewer: boolean;
}

const MAX_DEPTH = 2;

/** Tables this audience may see (Support-only tables are CyberSoft's). */
const tableAllowed = (t: DictTable, a: PanelAudience) => isUsableTable(t) && (t.audience !== 'Support only' || a.audience === 'cybersoft');

export function panelFields(dict: Dictionary, table: DictTable, a: PanelAudience): PanelField[] {
  const out: PanelField[] = [];
  for (const col of table.columns) {
    const vis = effectiveVisibility(dict, col);
    if (vis === 'Blocked') continue;
    if (vis === 'PII' && !a.piiViewer) continue;
    if (vis === 'Hidden' && a.audience !== 'cybersoft') continue;
    out.push({
      key: `${table.key}.${col.name}`,
      table,
      column: col,
      label: columnDisplayName(col),
      tag: vis === 'PII' ? 'PII' : vis === 'Hidden' ? 'Hidden' : null,
      raw: false,
      description: col.description,
    });
    // CyberSoft roles can also use the raw ID behind a name (decision 31).
    if (vis === 'ResolveToName' && a.audience === 'cybersoft') {
      out.push({ key: `${table.key}.${col.name}#id`, table, column: col, label: columnDisplayName(col, true), tag: 'ID', raw: true, description: col.description });
    }
  }
  return out;
}

function node(dict: Dictionary, table: DictTable, root: DictTable, a: PanelAudience, depth: number, seen: Set<string>): PanelNode {
  const linked: PanelNode[] = [];
  if (depth < MAX_DEPTH) {
    const nextSeen = new Set(seen).add(table.key);
    const parents = new Map<string, DictTable>();
    for (const r of dict.relationships) {
      if (r.child !== table.key || r.source === 'suggested') continue;
      const p = findTable(dict, r.parent);
      if (p && tableAllowed(p, a) && !nextSeen.has(p.key)) parents.set(p.key, p);
    }
    for (const p of [...parents.values()].sort((x, y) => x.friendlyName.localeCompare(y.friendlyName))) {
      linked.push(node(dict, p, root, a, depth + 1, nextSeen));
    }
  }
  return { table, root, fields: panelFields(dict, table, a), linked };
}

/** The panel for a module: every usable table of the module, each with its linked tables nested. */
export function buildDataPanel(dict: Dictionary, module: QrModule, a: PanelAudience): PanelNode[] {
  return [...dict.tables.values()]
    .filter((t) => t.module === module && tableAllowed(t, a))
    .sort((x, y) => x.friendlyName.localeCompare(y.friendlyName))
    .map((t) => node(dict, t, t, a, 0, new Set()));
}

/** Search across fields (label, column name, table): keeps nodes that match or have matching fields below them. */
export function searchPanel(nodes: PanelNode[], query: string): PanelNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return nodes;
  const walk = (n: PanelNode): PanelNode | null => {
    const tableMatch = n.table.friendlyName.toLowerCase().includes(q) || n.table.name.toLowerCase().includes(q);
    const fields = tableMatch ? n.fields : n.fields.filter((f) => f.label.toLowerCase().includes(q) || f.column.name.toLowerCase().includes(q));
    const linked = n.linked.map(walk).filter((x): x is PanelNode => !!x);
    return fields.length || linked.length ? { ...n, fields, linked } : null;
  };
  return nodes.map(walk).filter((x): x is PanelNode => !!x);
}
