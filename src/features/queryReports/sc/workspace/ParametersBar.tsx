// Parameters bar (brief screen 3): one control per parameter, smart defaults, cascading where defined (Site narrows by Site
// type), required parameters must be filled before Run. Date parameters resolve in the district's time zone and
// school-year calendar; the resolved dates are shown under the control.

import { useEffect, useState } from 'react';
import { DATE_SMART_CHOICES, SITE_TYPE_CHOICES, type ParameterDef, type ParameterInput } from '../../engine/parameters';
import { siteTypeCategoryFor } from '../../engine/smartParameters';
import type { SiteChoice } from '../../workspace/hooks';

interface Props {
  defs: ParameterDef[];
  inputs: Record<string, ParameterInput>;
  /** Readable resolved value per parameter ("Last week (Nov 30, 2026 – Dec 6, 2026)"). */
  labels: Record<string, string>;
  missing: string[];
  showMissing: boolean;
  sites: SiteChoice[];
  onChange: (name: string, input: ParameterInput | undefined) => void;
}

const control = 'h-9 rounded border bg-white px-2 text-[14px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary';

export function ParametersBar({ defs, inputs, labels, missing, showMissing, sites, onChange }: Props) {
  if (defs.length === 0) return null;
  return (
    <section aria-label="Parameters" className="flex flex-wrap items-start gap-x-6 gap-y-3 rounded border border-gray-200 bg-white px-4 py-3">
      <h3 className="pt-6 text-[12px] font-bold uppercase tracking-wide text-gray-600">Parameters</h3>
      {defs.map((p) => (
        <ParameterControl key={p.name} def={p} defs={defs} inputs={inputs} label={labels[p.name]} invalid={showMissing && missing.includes(p.name)} sites={sites} onChange={onChange} />
      ))}
    </section>
  );
}

function ParameterControl({
  def, defs, inputs, label, invalid, sites, onChange,
}: {
  def: ParameterDef;
  defs: ParameterDef[];
  inputs: Record<string, ParameterInput>;
  label?: string;
  invalid: boolean;
  sites: SiteChoice[];
  onChange: Props['onChange'];
}) {
  const id = `param-${def.name}`;
  const input = inputs[def.name];
  const border = invalid ? 'border-red-500' : 'border-gray-300';
  const [custom, setCustom] = useState(!!input && 'range' in input);
  useEffect(() => {
    if (input && 'range' in input) setCustom(true);
  }, [input]);

  const head = (
    <label htmlFor={id} className="mb-1 block text-[12px] text-gray-600">
      {def.label}
      {def.required && <span className="text-red-600"> *</span>}
    </label>
  );
  const hint = invalid ? <p role="alert" className="mt-1 text-[12px] text-red-600">Required before you can run.</p> : label ? <p className="mt-1 max-w-[260px] text-[12px] text-gray-600">{label}</p> : null;

  if (def.type === 'dateRange') {
    const value = input && 'smart' in input ? input.smart : custom ? 'custom' : '';
    return (
      <div>
        {head}
        <select
          id={id}
          value={value}
          aria-invalid={invalid}
          onChange={(e) => {
            if (e.target.value === 'custom') {
              setCustom(true);
              onChange(def.name, undefined);
            } else {
              setCustom(false);
              onChange(def.name, e.target.value ? { smart: e.target.value } : undefined);
            }
          }}
          className={`${control} ${border} w-[220px]`}
        >
          <option value="">Choose…</option>
          {DATE_SMART_CHOICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="custom">Custom range…</option>
        </select>
        {custom && (
          <div className="mt-2 flex items-center gap-2">
            <input type="date" aria-label={`${def.label} from`} value={input && 'range' in input ? input.range.from : ''} onChange={(e) => onChange(def.name, { range: { from: e.target.value, to: input && 'range' in input ? input.range.to : '' } })} className={`${control} ${border}`} />
            <span className="text-gray-600">to</span>
            <input type="date" aria-label={`${def.label} to`} value={input && 'range' in input ? input.range.to : ''} onChange={(e) => onChange(def.name, { range: { from: input && 'range' in input ? input.range.from : '', to: e.target.value } })} className={`${control} ${border}`} />
          </div>
        )}
        {hint}
      </div>
    );
  }

  if (def.type === 'siteType') {
    return (
      <div>
        {head}
        <select id={id} value={input && 'smart' in input ? input.smart : ''} aria-invalid={invalid} onChange={(e) => onChange(def.name, e.target.value ? { smart: e.target.value } : undefined)} className={`${control} ${border} w-[220px]`}>
          <option value="">Choose…</option>
          {SITE_TYPE_CHOICES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {hint}
      </div>
    );
  }

  if (def.type === 'site') {
    // Cascading: when this parameter depends on a Site type parameter, only Sites of that type are offered.
    const parent = (def.dependsOn ?? []).map((n) => defs.find((d) => d.name === n)).find((d) => d?.type === 'siteType');
    const parentInput = parent ? inputs[parent.name] : undefined;
    const category = parentInput && 'smart' in parentInput ? siteTypeCategoryFor(parentInput.smart) : null;
    const options = sites.filter((s) => !category || s.category === category);
    const chosen = input && 'value' in input && Array.isArray(input.value) ? input.value : [];
    return (
      <div>
        {head}
        <details className="relative">
          <summary id={id} className={`${control} ${border} flex w-[240px] cursor-pointer list-none items-center justify-between leading-[34px]`} aria-invalid={invalid}>
            <span className="truncate">{chosen.length === 0 ? 'All Sites' : chosen.length === 1 ? chosen[0] : `${chosen.length} Sites`}</span>
            <span aria-hidden className="text-[9px] text-gray-600">▼</span>
          </summary>
          <div className="absolute z-20 mt-1 max-h-56 w-[260px] overflow-y-auto rounded border border-gray-200 bg-white p-2 shadow-lg">
            {options.length === 0 && <p className="p-1 text-[13px] text-gray-600">No Sites to choose from.</p>}
            {chosen.length > 0 && <button type="button" onClick={() => onChange(def.name, undefined)} className="mb-1 text-[12px] font-semibold text-primary hover:underline">Clear</button>}
            {options.map((s) => (
              <label key={s.name} className="flex items-center gap-2 py-0.5 text-[13px]">
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={chosen.includes(s.name)} onChange={(e) => { const next = e.target.checked ? [...chosen, s.name] : chosen.filter((x) => x !== s.name); onChange(def.name, next.length ? { value: next } : undefined); }} />
                {s.name}
              </label>
            ))}
          </div>
        </details>
        {category && <p className="mt-1 text-[12px] text-gray-600">Narrowed by {parent!.label}.</p>}
        {hint}
      </div>
    );
  }

  if (def.type === 'select' && def.options) {
    return (
      <div>
        {head}
        <select id={id} value={input && 'value' in input ? String(input.value) : ''} aria-invalid={invalid} onChange={(e) => onChange(def.name, e.target.value ? { value: e.target.value } : undefined)} className={`${control} ${border} w-[220px]`}>
          <option value="">Choose…</option>
          {def.options.map((o) => <option key={o}>{o}</option>)}
        </select>
        {hint}
      </div>
    );
  }

  return (
    <div>
      {head}
      <input id={id} type={def.type === 'number' ? 'number' : 'text'} value={input && 'value' in input ? String(input.value) : ''} aria-invalid={invalid} onChange={(e) => onChange(def.name, e.target.value === '' ? undefined : { value: def.type === 'number' ? Number(e.target.value) : e.target.value })} className={`${control} ${border} w-[220px]`} />
      {hint}
    </div>
  );
}
