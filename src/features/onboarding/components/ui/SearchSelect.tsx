// Searchable single-select (District, Lead Implementer). Keyboard: type to filter, Enter picks the first match, Esc closes.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { inputCls } from './styles';

export interface SearchOption {
  value: string;
  label: string;
}

export function SearchSelect({
  label,
  options,
  value,
  onChange,
  disabled = false,
  required = false,
  error,
  placeholder = 'Search…',
}: {
  label: string;
  options: SearchOption[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  required?: boolean;
  error?: string | null;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase())), [options, query]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={box} className="relative">
      <label className="block text-sm font-semibold text-gray-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
        <div className="relative mt-1">
          <input
            role="combobox"
            aria-expanded={open}
            aria-invalid={!!error}
            disabled={disabled}
            placeholder={placeholder}
            value={open ? query : selected?.label ?? ''}
            onFocus={() => !disabled && setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
              if (e.key === 'Enter' && open && filtered[0]) {
                e.preventDefault();
                pick(filtered[0].value);
              }
            }}
            className={`${inputCls} pr-8 font-normal ${error ? 'border-red-400' : ''}`}
          />
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-2.5 text-gray-400" />
        </div>
      </label>
      {open && (
        <ul role="listbox" className="absolute z-30 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {filtered.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">No matches</li>}
          {filtered.map((o) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" onClick={() => pick(o.value)} className={`block w-full px-3 py-2 text-left text-sm hover:bg-gray-50 ${o.value === value ? 'font-semibold text-primary' : 'text-gray-800'}`}>
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
