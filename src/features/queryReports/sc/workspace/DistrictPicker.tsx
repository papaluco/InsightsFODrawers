// District control (brief: Header > District): Global (Customer Support) users only. One district, several, or All.
// One alphabetical list with a search box (Prompt 6 item 53); the demo's groupings are gone. When more than one district is chosen, a
// District name column is added to Visual results. District users never see this control.

import { useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { DistrictChoice } from '../../workspace/hooks';

interface Props {
  choices: DistrictChoice[];
  regionIds: number[];
  allDistricts: boolean;
  /** Kept for callers that still pass it: the first of these is the one district chosen when "All districts" is cleared. */
  mainIds: number[];
  onChange: (regionIds: number[], all: boolean) => void;
}

export function DistrictPicker({ choices, regionIds, allDistricts, mainIds, onChange }: Props) {
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDetailsElement>(null);
  const summary = allDistricts
    ? `All districts (${choices.length || '…'})`
    : regionIds.length === 1
      ? choices.find((c) => c.regionId === regionIds[0])?.name ?? `District ${regionIds[0]}`
      : `${regionIds.length} districts`;
  const sorted = useMemo(() => [...choices].sort((a, b) => a.name.localeCompare(b.name)), [choices]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? sorted.filter((c) => c.name.toLowerCase().includes(q)) : sorted;
  }, [sorted, query]);
  const toggle = (id: number, on: boolean) => {
    const next = on ? [...regionIds, id] : regionIds.filter((x) => x !== id);
    onChange(next.length ? next : [id], false);
  };
  const close = () => { if (root.current) { root.current.open = false; root.current.querySelector('summary')?.focus(); } };

  return (
    <details ref={root} className="relative" onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <summary
        aria-label={`District: ${summary}`}
        className="flex h-10 w-[280px] cursor-pointer list-none items-center justify-between rounded border border-gray-300 bg-white px-3 text-[15px] text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
      >
        <span className="truncate"><span className="mr-2 text-[12px] text-gray-600">District</span>{summary}</span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      <div className="absolute z-30 mt-1 w-[320px] rounded border border-gray-200 bg-white p-3 shadow-xl">
        <input
          type="search"
          aria-label="Search districts"
          placeholder="Search districts"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="mb-2 h-9 w-full rounded border border-gray-300 px-2 text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
        />
        <label className="flex items-center gap-2 border-b border-gray-200 pb-2 text-[14px] font-semibold">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDistricts} onChange={(e) => onChange(e.target.checked ? choices.map((c) => c.regionId) : [mainIds[0] ?? choices[0]?.regionId], e.target.checked)} />
          All districts
        </label>
        <ul className="mt-1 max-h-64 overflow-y-auto" aria-label="Districts">
          {shown.length === 0 && <li className="py-3 text-center text-[13px] text-gray-600">No district matches "{query.trim()}".</li>}
          {shown.map((c) => (
            <li key={c.regionId}>
              <label className="flex items-center gap-2 py-1 text-[14px]">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDistricts || regionIds.includes(c.regionId)} disabled={allDistricts} onChange={(e) => toggle(c.regionId, e.target.checked)} />
                {c.name}
              </label>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
