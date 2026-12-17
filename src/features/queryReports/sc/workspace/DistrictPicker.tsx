// District control (brief: Header > District): Global (Customer Support) users only. One district, several, or All.
// When more than one is chosen, a District name column is added to Visual results. District users never see this control.

import { ChevronDown } from 'lucide-react';
import type { DistrictChoice } from '../../workspace/hooks';

interface Props {
  choices: DistrictChoice[];
  regionIds: number[];
  allDistricts: boolean;
  mainIds: number[];
  onChange: (regionIds: number[], all: boolean) => void;
}

export function DistrictPicker({ choices, regionIds, allDistricts, mainIds, onChange }: Props) {
  const summary = allDistricts
    ? `All districts (${choices.length || '…'})`
    : regionIds.length === 1
      ? choices.find((c) => c.regionId === regionIds[0])?.name ?? `District ${regionIds[0]}`
      : `${regionIds.length} districts`;
  const toggle = (id: number, on: boolean) => {
    const next = on ? [...regionIds, id] : regionIds.filter((x) => x !== id);
    onChange(next.length ? next : [id], false);
  };
  const main = choices.filter((c) => mainIds.includes(c.regionId));
  const others = choices.filter((c) => !mainIds.includes(c.regionId));
  return (
    <details className="relative">
      <summary
        aria-label={`District: ${summary}`}
        className="flex h-10 w-[280px] cursor-pointer list-none items-center justify-between rounded border border-gray-300 bg-white px-3 text-[15px] text-gray-900"
      >
        <span className="truncate"><span className="mr-2 text-[12px] text-gray-600">District</span>{summary}</span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      <div className="absolute z-30 mt-1 max-h-80 w-[320px] overflow-y-auto rounded border border-gray-200 bg-white p-3 shadow-xl">
        <label className="flex items-center gap-2 border-b border-gray-200 pb-2 text-[14px] font-semibold">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDistricts} onChange={(e) => onChange(e.target.checked ? choices.map((c) => c.regionId) : [mainIds[0]], e.target.checked)} />
          All districts
        </label>
        <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-gray-600">Districts with Sites and users</p>
        {main.map((c) => (
          <label key={c.regionId} className="flex items-center gap-2 py-1 text-[14px]">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDistricts || regionIds.includes(c.regionId)} disabled={allDistricts} onChange={(e) => toggle(c.regionId, e.target.checked)} />
            {c.name}
          </label>
        ))}
        <p className="mt-2 text-[11px] font-bold uppercase tracking-wide text-gray-600">Other districts</p>
        {others.map((c) => (
          <label key={c.regionId} className="flex items-center gap-2 py-1 text-[14px]">
            <input type="checkbox" className="h-4 w-4 accent-primary" checked={allDistricts || regionIds.includes(c.regionId)} disabled={allDistricts} onChange={(e) => toggle(c.regionId, e.target.checked)} />
            {c.name}
          </label>
        ))}
      </div>
    </details>
  );
}
