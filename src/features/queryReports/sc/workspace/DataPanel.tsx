// Data panel (brief screen 3): tables of the chosen module from the Data Dictionary, linked tables nested under them, a search
// across fields, a PII / Hidden / ID tag where it applies. Checking a field adds a column (Visual mode); in SQL mode a click
// inserts the name at the cursor.

import { useMemo, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import type { PanelField, PanelNode } from '../../workspace/dataPanel';
import { searchPanel } from '../../workspace/dataPanel';
import { isColumnShown } from '../../workspace/model';
import type { VisualDefinition } from '../../engine/visual';

interface Props {
  nodes: PanelNode[];
  def: VisualDefinition;
  mode: 'Visual' | 'SQL';
  readOnly: boolean;
  onToggleField: (node: PanelNode, field: PanelField) => void;
  onInsert: (text: string) => void;
}

const TAG_STYLE: Record<NonNullable<PanelField['tag']>, string> = {
  PII: 'bg-red-50 text-red-700 border-red-200',
  Hidden: 'bg-gray-100 text-gray-700 border-gray-300',
  ID: 'bg-sky-50 text-sky-700 border-sky-200',
};

export function DataPanel({ nodes, def, mode, readOnly, onToggleField, onInsert }: Props) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const shown = useMemo(() => searchPanel(nodes, query), [nodes, query]);
  const searching = query.trim().length > 0;

  const toggle = (path: string) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(path)) n.delete(path);
      else n.add(path);
      return n;
    });

  const renderNode = (n: PanelNode, path: string, depth: number): JSX.Element => {
    const isOpen = searching || open.has(path) || n.fields.some((f) => mode === 'Visual' && isColumnShown(def, f.table.key, f.column.name, f.raw));
    return (
      <li key={path}>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => toggle(path)}
          className="flex w-full items-center gap-1.5 rounded px-1.5 py-1.5 text-left text-[14px] font-semibold text-gray-900 hover:bg-gray-100"
          style={{ paddingLeft: 6 + depth * 14 }}
          title={n.table.description ?? undefined}
        >
          <ChevronRight size={14} className={`shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} aria-hidden />
          <span className="truncate">{n.table.friendlyName}</span>
          {depth > 0 && <span className="shrink-0 text-[11px] font-normal text-gray-500">(linked)</span>}
          {mode === 'SQL' && (
            <span
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                onInsert(`dbo.${n.table.name}`);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  e.preventDefault();
                  onInsert(`dbo.${n.table.name}`);
                }
              }}
              className="ml-auto shrink-0 rounded border border-gray-300 px-1.5 text-[11px] font-normal text-gray-700 hover:border-primary hover:text-primary"
              title={`Insert dbo.${n.table.name}`}
            >
              {n.table.name}
            </span>
          )}
        </button>
        {isOpen && (
          <>
            <ul className="mb-1" style={{ paddingLeft: 14 + depth * 14 }}>
              {n.fields.map((f) => {
                const checked = isColumnShown(def, f.table.key, f.column.name, f.raw);
                const id = `df-${path}-${f.key}`;
                return (
                  <li key={f.key} className="flex items-center gap-2 py-[3px]">
                    {mode === 'Visual' ? (
                      <>
                        <input
                          id={id}
                          type="checkbox"
                          checked={checked}
                          disabled={readOnly}
                          onChange={() => onToggleField(n, f)}
                          className="h-4 w-4 shrink-0 rounded accent-primary"
                        />
                        <label htmlFor={id} title={f.description ?? f.column.name} className={`min-w-0 flex-1 truncate text-[13px] ${readOnly ? 'text-gray-500' : 'cursor-pointer text-gray-800'}`}>
                          {f.label}
                        </label>
                      </>
                    ) : (
                      <button type="button" onClick={() => onInsert(f.column.name)} title={f.description ?? f.column.name} className="min-w-0 flex-1 truncate text-left text-[13px] text-gray-800 hover:text-primary">
                        {f.column.name}
                        {f.label !== f.column.name && <span className="ml-1.5 text-[11px] text-gray-500">{f.label}</span>}
                      </button>
                    )}
                    {f.tag && <span className={`shrink-0 rounded border px-1 text-[10px] font-bold uppercase ${TAG_STYLE[f.tag]}`}>{f.tag}</span>}
                  </li>
                );
              })}
            </ul>
            {n.linked.length > 0 && <ul>{n.linked.map((l) => renderNode(l, `${path}>${l.table.key}`, depth + 1))}</ul>}
          </>
        )}
      </li>
    );
  };

  return (
    <aside aria-label="Data" className="flex min-h-0 flex-col rounded border border-gray-200 bg-white">
      <div className="border-b border-gray-200 px-3 py-2.5 text-[13px] font-bold uppercase tracking-wide text-gray-700">Data</div>
      <div className="relative border-b border-gray-200 p-2">
        <Search size={15} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search fields"
          aria-label="Search fields"
          className="h-8 w-full rounded border border-gray-300 pl-8 pr-2 text-[13px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-1.5" aria-label="Tables and fields">
        {nodes.length === 0 && <li className="p-3 text-[13px] text-gray-600">Pick a module to see its tables.</li>}
        {nodes.length > 0 && shown.length === 0 && <li className="p-3 text-[13px] text-gray-600">No fields match "{query}".</li>}
        {shown.map((n) => renderNode(n, n.table.key, 0))}
      </ul>
    </aside>
  );
}
