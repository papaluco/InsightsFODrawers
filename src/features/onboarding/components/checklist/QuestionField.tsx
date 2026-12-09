// Metadata-driven question control (UI-07, UI-07A; NXT-78498 §3). One component renders every input kind;
// nothing here is question-specific. False, 0, blank and Unlimited stay distinct. Never shows codes or internal notes.
import type { ReactNode } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatAnswer, isRequired } from '../../domain/questionEngine';
import type { AnswerValue, ChargeLimitAnswer, GracePeriodAnswer, QuestionDef, SiteGroup } from '../../domain/types';
import { btnSecondary, inputCls } from '../ui/styles';

interface Props {
  def: QuestionDef;
  value: AnswerValue | undefined;
  onChange: (v: AnswerValue | undefined) => void;
  disabled: boolean;
  error?: string;
  sites: string[];
  /** No padding or divider of its own: the row around it owns those. */
  bare?: boolean;
  /** Shown at the end of the question text (the internal-instructions icon for staff). */
  adornment?: ReactNode;
}

const ACADEMIC_YEARS = [2025, 2026, 2027, 2028];

export function QuestionField({ def, value, onChange, disabled, error, sites, bare = false, adornment }: Props) {
  const id = `q-${def.id}`;
  const describedBy = [def.customerHelp ? `${id}-help` : '', error ? `${id}-err` : ''].filter(Boolean).join(' ') || undefined;
  const common = { id, disabled, 'aria-describedby': describedBy, 'aria-invalid': !!error } as const;

  const control = (() => {
    switch (def.input) {
      case 'date':
        return <input type="date" {...common} className={`${inputCls} max-w-xs`} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />;

      case 'yesNo':
        return (
          <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex gap-4">
            {[true, false].map((v) => (
              <label key={String(v)} className="inline-flex items-center gap-2 text-sm">
                <input type="radio" name={id} disabled={disabled} checked={value === v} onChange={() => onChange(v)} />
                {v ? 'Yes' : 'No'}
              </label>
            ))}
          </div>
        );

      case 'gracePeriod': {
        const v = (value as GracePeriodAnswer | undefined) ?? { academicYearStart: 0, endDate: '' };
        return (
          // One row, two labelled columns (SME review, 2026-12-09): the academic year, then the end date in it.
          <div className="grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-gray-600">
              Academic year
              <select id={`${id}-year`} disabled={disabled} className={`${inputCls} mt-1 font-normal`} value={v.academicYearStart || ''} onChange={(e) => onChange({ ...v, academicYearStart: Number(e.target.value) })}>
                <option value="">Select…</option>
                {ACADEMIC_YEARS.map((y) => <option key={y} value={y}>{y} - {y + 1}</option>)}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-600">
              Grace period end date
              <input type="date" {...common} className={`${inputCls} mt-1 font-normal`} value={v.endDate} onChange={(e) => onChange({ ...v, endDate: e.target.value })} />
            </label>
          </div>
        );
      }

      case 'select':
        return (
          <select {...common} className={`${inputCls} max-w-xs`} value={String(value ?? '')} onChange={(e) => onChange(e.target.value === '' ? undefined : e.target.value)}>
            <option value="">Select…</option>
            {def.options.map((o) => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
          </select>
        );

      case 'multiSelect': {
        const list = (value as string[] | undefined) ?? [];
        return (
          <div className="flex flex-wrap gap-4" role="group" aria-labelledby={`${id}-label`}>
            {def.options.map((o) => (
              <label key={String(o.value)} className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" disabled={disabled} checked={list.includes(String(o.value))} onChange={(e) => {
                  const next = e.target.checked ? [...list, String(o.value)] : list.filter((x) => x !== o.value);
                  onChange(next.length ? next : undefined);
                }} />
                {o.label}
              </label>
            ))}
          </div>
        );
      }

      case 'emails':
        return <input type="text" {...common} className={`${inputCls} max-w-lg`} placeholder="name@district.org, other@district.org" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />;

      case 'percentage':
      case 'number':
        return (
          <div className="flex items-center gap-2">
            {def.input === 'number' && <span className="text-sm text-gray-500">$</span>}
            <input type="number" {...common} min={0} max={def.input === 'percentage' ? 100 : undefined} step="any" className={`${inputCls} max-w-[10rem]`} value={typeof value === 'number' ? value : ''} onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))} />
            {def.input === 'percentage' && <span className="text-sm text-gray-500">%</span>}
          </div>
        );

      case 'unlimitedOrNumber': {
        const v = value as ChargeLimitAnswer | undefined;
        return (
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="radio" name={id} disabled={disabled} checked={v?.kind === 'unlimited'} onChange={() => onChange({ kind: 'unlimited' })} /> Unlimited
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="radio" name={id} disabled={disabled} checked={v?.kind === 'amount'} onChange={() => onChange({ kind: 'amount', amount: v?.amount })} /> Amount
            </label>
            {v?.kind === 'amount' && (
              <span className="inline-flex items-center gap-1">
                <span className="text-sm text-gray-500">$</span>
                <input type="number" aria-label="Amount" disabled={disabled} min={0} step="0.01" className={`${inputCls} max-w-[8rem]`} value={typeof v.amount === 'number' ? v.amount : ''} onChange={(e) => onChange({ kind: 'amount', amount: e.target.value === '' ? undefined : Number(e.target.value) })} />
              </span>
            )}
          </div>
        );
      }

      case 'siteGroups':
      case 'siteGroupsParent': {
        const groups = (value as SiteGroup[] | undefined) ?? [];
        const update = (i: number, g: SiteGroup) => onChange(groups.map((x, n) => (n === i ? g : x)));
        return (
          <div className="space-y-3">
            {groups.map((g, i) => (
              <fieldset key={i} className="rounded-lg border border-gray-200 p-3">
                <legend className="px-1 text-xs font-semibold text-gray-500">Group {i + 1}</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {sites.map((s) => (
                    <label key={s} className="inline-flex items-center gap-2 text-sm">
                      <input type="checkbox" disabled={disabled} checked={g.sites.includes(s)} onChange={(e) => {
                        const next = e.target.checked ? [...g.sites, s] : g.sites.filter((x) => x !== s);
                        update(i, { ...g, sites: next, parentSite: next.includes(g.parentSite ?? '') ? g.parentSite : undefined });
                      }} />
                      {s}
                    </label>
                  ))}
                </div>
                {def.input === 'siteGroupsParent' && (
                  <label className="mt-2 block text-sm text-gray-700">
                    Parent site
                    <select disabled={disabled} className={`${inputCls} mt-1 max-w-xs`} value={g.parentSite ?? ''} onChange={(e) => update(i, { ...g, parentSite: e.target.value || undefined })}>
                      <option value="">Select parent site…</option>
                      {g.sites.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </label>
                )}
                {g.sites.length < 2 && <p className="mt-2 text-xs text-amber-700">Incomplete: a group needs at least two sites.</p>}
                {!disabled && (
                  <button type="button" className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600" onClick={() => onChange(groups.filter((_, n) => n !== i).length ? groups.filter((_, n) => n !== i) : undefined)}>
                    <Trash2 size={12} /> Remove Group
                  </button>
                )}
              </fieldset>
            ))}
            {!disabled && (
              <button type="button" className={btnSecondary} onClick={() => onChange([...groups, { sites: [] }])}>
                <Plus size={14} /> Add Group
              </button>
            )}
          </div>
        );
      }

      case 'assistedText':
        return <textarea {...common} rows={3} className={`${inputCls} max-w-lg`} placeholder="Optional" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />;

      default:
        return null;
    }
  })();

  // Read-only: show the answer as text (review, pending, approved, view-only).
  const readOnly = disabled;
  return (
    <div className={bare ? '' : 'py-4 border-b border-gray-100 last:border-0'}>
      <p id={`${id}-label`} className="text-sm font-semibold text-gray-900">
        {def.text}
        {isRequired(def) && <span className="text-red-600" aria-label="required"> *</span>}
        {adornment}
      </p>
      {def.customerHelp && <p id={`${id}-help`} className="mt-1 text-xs text-gray-500">{def.customerHelp}</p>}
      <div className="mt-2">
        {readOnly && def.input !== 'manualTask' ? (
          <p className={`text-sm ${value === undefined ? 'italic text-gray-400' : 'text-gray-800'}`}>{formatAnswer(def, value)}</p>
        ) : (
          control
        )}
      </div>
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-semibold text-red-600">{error}</p>}
    </div>
  );
}
