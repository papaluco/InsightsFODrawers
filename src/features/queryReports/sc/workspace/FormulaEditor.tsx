// Formula editor (screen 4 and "+ calculated column"): an Excel-style formula over [Field] references. Menus for functions
// (by category) and fields, autocomplete as you type, and a live check that shows the T-SQL it becomes or what is wrong.
// The function catalog (data/functionCatalog.json) feeds the menus, the autocomplete and the allowlist (compiler).

import { useMemo, useRef, useState } from 'react';
import { FUNCTION_CATALOG, findFunction } from '../../engine/functions';
import { formulaFunctionNames, translateFormula } from '../../engine/formula';

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** Display names of the columns a formula can refer to. */
  fieldLabels: string[];
  /** [Value] (the previous step's result) is available in a transform chain. */
  allowValue?: boolean;
  disabled?: boolean;
  label?: string;
}

const CATEGORIES = ['Text', 'Date and time', 'Math', 'Conversion', 'Logical', 'Blanks'] as const;

interface Suggestion {
  label: string;
  insert: string;
  detail: string;
  kind: 'function' | 'field';
}

export function FormulaEditor({ value, onChange, fieldLabels, allowValue = false, disabled = false, label = 'Formula' }: Props) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(0);
  const [pick, setPick] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  const refs = useMemo(() => new Set([...fieldLabels, ...(allowValue ? ['Value'] : [])].map((l) => l.toLowerCase())), [fieldLabels, allowValue]);
  const check = useMemo(() => (value.trim() ? translateFormula(value, (l) => (refs.has(l.toLowerCase()) ? `x.[${l}]` : null)) : null), [value, refs]);

  // The word being typed at the caret: a function name, or text after an open [ for a field.
  const typing = useMemo(() => {
    const before = value.slice(0, caret);
    const field = /\[([^\]\[]*)$/.exec(before);
    if (field) return { kind: 'field' as const, text: field[1], from: caret - field[1].length };
    const word = /([A-Za-z_][A-Za-z0-9_]*)$/.exec(before);
    return word ? { kind: 'function' as const, text: word[1], from: caret - word[1].length } : null;
  }, [value, caret]);

  const suggestions: Suggestion[] = useMemo(() => {
    if (!typing || dismissed) return [];
    const q = typing.text.toLowerCase();
    if (typing.kind === 'field') {
      return [...fieldLabels, ...(allowValue ? ['Value'] : [])]
        .filter((l) => l.toLowerCase().includes(q))
        .slice(0, 8)
        .map((l) => ({ label: l, insert: `${l}]`, detail: 'Field', kind: 'field' as const }));
    }
    if (q.length < 1) return [];
    return formulaFunctionNames()
      .filter((n) => n.toLowerCase().startsWith(q) && n.toLowerCase() !== q)
      .slice(0, 8)
      .map((n) => {
        const f = findFunction(n);
        return { label: n, insert: `${n}(`, detail: f ? `${f.category}: ${f.description}` : 'Excel name', kind: 'function' as const };
      });
  }, [typing, dismissed, fieldLabels, allowValue]);

  const insertAt = (from: number, to: number, text: string) => {
    const next = value.slice(0, from) + text + value.slice(to);
    onChange(next);
    setDismissed(false);
    requestAnimationFrame(() => {
      area.current?.focus();
      const pos = from + text.length;
      area.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  };

  const accept = (s: Suggestion) => typing && insertAt(typing.from, caret, s.insert);
  const insertAtCaret = (text: string) => insertAt(area.current?.selectionStart ?? value.length, area.current?.selectionEnd ?? value.length, text);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor="formula-fn">Insert function</label>
        <select
          id="formula-fn"
          disabled={disabled}
          value=""
          onChange={(e) => e.target.value && insertAtCaret(`${e.target.value}(`)}
          className="h-8 rounded border border-gray-300 bg-white px-2 text-[13px] text-gray-800"
        >
          <option value="">Insert function…</option>
          {CATEGORIES.map((c) => (
            <optgroup key={c} label={c}>
              {FUNCTION_CATALOG.filter((f) => f.category === c).map((f) => (
                <option key={f.name} value={f.name} title={`${f.description} Example: ${f.example}`}>
                  {f.name}
                </option>
              ))}
              {c === 'Logical' && <option value="IF">IF (Excel name for IIF)</option>}
            </optgroup>
          ))}
        </select>
        <label className="sr-only" htmlFor="formula-field">Insert field</label>
        <select
          id="formula-field"
          disabled={disabled}
          value=""
          onChange={(e) => e.target.value && insertAtCaret(`[${e.target.value}]`)}
          className="h-8 rounded border border-gray-300 bg-white px-2 text-[13px] text-gray-800"
        >
          <option value="">Insert field…</option>
          {allowValue && <option value="Value">Value (the result so far)</option>}
          {fieldLabels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      <div className="relative">
        <label htmlFor="formula-text" className="mb-1 block text-[12px] text-gray-600">
          {label}
        </label>
        <textarea
          id="formula-text"
          ref={area}
          value={value}
          disabled={disabled}
          rows={3}
          spellCheck={false}
          placeholder='IF([Status]="A", "Apple", "Other")'
          aria-describedby="formula-check"
          aria-autocomplete="list"
          onChange={(e) => {
            onChange(e.target.value);
            setCaret(e.target.selectionStart);
            setPick(0);
            setDismissed(false);
          }}
          onSelect={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
          onKeyDown={(e) => {
            if (suggestions.length === 0) return;
            if (e.key === 'ArrowDown') { e.preventDefault(); setPick((p) => (p + 1) % suggestions.length); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setPick((p) => (p - 1 + suggestions.length) % suggestions.length); }
            else if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); accept(suggestions[pick] ?? suggestions[0]); }
            else if (e.key === 'Escape') { e.stopPropagation(); setDismissed(true); }
          }}
          className="w-full rounded border border-gray-300 px-3 py-2 font-mono text-[13px] focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:bg-gray-50"
        />
        {suggestions.length > 0 && (
          <ul role="listbox" aria-label="Suggestions" className="absolute left-0 right-0 z-20 mt-1 max-h-48 overflow-y-auto rounded border border-gray-200 bg-white py-1 shadow-lg">
            {suggestions.map((s, i) => (
              <li key={`${s.kind}-${s.label}`} role="option" aria-selected={i === pick}>
                <button
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    accept(s);
                  }}
                  className={`flex w-full items-baseline gap-2 px-3 py-1 text-left text-[13px] ${i === pick ? 'bg-primary text-white' : 'hover:bg-gray-100'}`}
                >
                  <span className="font-mono font-semibold">{s.kind === 'field' ? `[${s.label}]` : s.label}</span>
                  <span className={`truncate text-[11px] ${i === pick ? 'text-white/80' : 'text-gray-500'}`}>{s.detail}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div id="formula-check" aria-live="polite" className="min-h-[20px] text-[12px]">
        {check === null ? (
          <span className="text-gray-500">Write a formula with [Field] names and functions from the menu.</span>
        ) : check.ok ? (
          <span className="text-emerald-700">
            Looks good. <span className="font-mono text-gray-600">{check.tsql}</span>
          </span>
        ) : (
          <span role="alert" className="text-red-700">
            {check.error}
          </span>
        )}
      </div>
    </div>
  );
}
