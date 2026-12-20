// Multi-select with chips (Distribute drawer "Users" and "Roles", Email Now "To"). The SchoolCafé look from
// sc-custom-reports-wizard-distribution-email-inbox-ftp.png: an outlined field with the label in the border, selected
// values as chips with ×, and a list that opens under it. `minChars` makes it a type-ahead ("Type 3+ characters to search").

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';

export interface ChipOption {
  id: number;
  label: string;
  /** Shown small under the label (an email address). */
  detail?: string;
}

interface Props {
  label: string;
  options: ChipOption[];
  value: number[];
  onChange: (ids: number[]) => void;
  /** 0 = pick from the whole list; 3 = the list shows after 3 typed characters. */
  minChars?: number;
  placeholder?: string;
  hint?: string;
  error?: string | null;
  disabled?: boolean;
}

export function ScChipPicker({ label, options, value, onChange, minChars = 0, placeholder, hint, error, disabled }: Props) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const byId = useMemo(() => new Map(options.map((o) => [o.id, o])), [options]);

  const q = query.trim().toLowerCase();
  const ready = q.length >= minChars;
  const matches = useMemo(
    () => (ready ? options.filter((o) => !value.includes(o.id) && (o.label + ' ' + (o.detail ?? '')).toLowerCase().includes(q)).slice(0, 40) : []),
    [options, value, q, ready],
  );

  // A pick closes the list (Prompt 3b item 10); typing or clicking the field opens it again. A click anywhere else closes it too.
  const add = (opt: ChipOption) => {
    onChange([...value, opt.id]);
    setQuery('');
    setOpen(false);
  };
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  return (
    <div className="relative" ref={root}>
      <div className="relative">
        <label htmlFor={id} className="pointer-events-none absolute -top-2 left-2.5 z-10 bg-white px-1 text-[12px] leading-none text-gray-600">{label}</label>
        <div
          className={`flex min-h-[44px] flex-wrap items-center gap-1.5 rounded border bg-white px-2 py-1.5 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary ${error ? 'border-red-500' : 'border-gray-300'} ${disabled ? 'bg-gray-50' : ''}`}
          onClick={() => { input.current?.focus(); setOpen(true); }}
        >
          {value.map((v) => (
            <span key={v} className="flex items-center gap-1 rounded-full bg-gray-100 py-0.5 pl-2.5 pr-1 text-[13px] text-gray-900">
              {byId.get(v)?.label ?? `User ${v}`}
              <button type="button" aria-label={`Remove ${byId.get(v)?.label ?? v}`} disabled={disabled} onClick={() => onChange(value.filter((x) => x !== v))} className="rounded-full p-0.5 text-gray-600 hover:bg-gray-300">
                <X size={13} aria-hidden />
              </button>
            </span>
          ))}
          <input
            ref={input}
            id={id}
            role="combobox"
            aria-expanded={open && ready}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            disabled={disabled}
            value={query}
            placeholder={value.length ? '' : placeholder}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0] && open) { e.preventDefault(); add(matches[0]); }
              if (e.key === 'Backspace' && !query && value.length) onChange(value.slice(0, -1));
              if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); }
            }}
            className="min-w-[120px] flex-1 bg-transparent px-1 py-1 text-[14px] text-gray-900 placeholder-gray-500 focus:outline-none"
          />
        </div>
      </div>
      {/* With a minimum length, the list (and its "Type 3+ characters" hint) appears once the person starts typing. */}
      {open && !disabled && (minChars === 0 || q.length > 0) && (
        <ul id={`${id}-list`} role="listbox" aria-label={`${label} matches`} className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-auto rounded border border-gray-200 bg-white py-1 shadow-lg">
          {!ready ? (
            <li className="px-3 py-2 text-[13px] text-gray-600">Type {minChars}+ characters to search.</li>
          ) : matches.length === 0 ? (
            <li className="px-3 py-2 text-[13px] text-gray-600">No one matches "{query.trim()}".</li>
          ) : (
            matches.map((o) => (
              <li key={o.id} role="option" aria-selected={false}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(o)} className="block w-full px-3 py-1.5 text-left text-[14px] text-gray-900 hover:bg-primary/5">
                  {o.label}
                  {o.detail && <span className="ml-2 text-[12px] text-gray-500">{o.detail}</span>}
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      {error ? <p role="alert" className="mt-1 text-[12px] text-red-600">{error}</p> : hint && <p className="mt-1 text-[12px] text-gray-500">{hint}</p>}
    </div>
  );
}
