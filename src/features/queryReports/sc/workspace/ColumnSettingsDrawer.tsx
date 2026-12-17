// Screen 4: Column settings drawer. Display name, a transform chain (Trim, Map values, Convert date to text, If blank show,
// Formula; applied in order), display format, sort and its order across columns, and Hide from output.
// Changes apply to the configuration as you make them; Done closes the drawer.

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { Dictionary } from '../../engine/dictionary';
import type { ColumnFormat, ColumnTransform, VisualDefinition, VisualField } from '../../engine/visual';
import { fieldLabel, fieldType, moveSort, setSort, updateField } from '../../workspace/model';
import { FormulaEditor } from './FormulaEditor';
import { ScSelect, ScTextField, ScToggle } from '../ui/ScForm';
import { ScDrawer } from '../ui/ScDrawer';
import { ScButton } from '../ui/ScUi';

interface Props {
  def: VisualDefinition;
  dict: Dictionary;
  fieldId: string;
  readOnly: boolean;
  onChange: (def: VisualDefinition) => void;
  onClose: () => void;
}

const TRANSFORM_LABEL: Record<ColumnTransform['kind'], string> = {
  trim: 'Trim',
  mapValues: 'Map values',
  dateFormat: 'Convert date to text',
  ifBlank: 'If blank, show',
  formula: 'Formula',
};

const DATE_PATTERNS = ['MM/dd/yyyy', 'yyyy-MM-dd', 'MMM dd, yyyy', 'MMMM yyyy', 'yyyy-MM', 'dddd', 'MM/dd/yyyy hh:mm tt'];

const newTransform = (kind: ColumnTransform['kind']): ColumnTransform => {
  switch (kind) {
    case 'trim': return { kind };
    case 'mapValues': return { kind, rows: [{ when: '', then: '' }], otherwise: '' };
    case 'dateFormat': return { kind, pattern: 'MM/dd/yyyy' };
    case 'ifBlank': return { kind, value: '' };
    case 'formula': return { kind, expression: 'UPPER([Value])' };
  }
};

export function ColumnSettingsDrawer({ def, dict, fieldId, readOnly, onChange, onClose }: Props) {
  const field = def.fields.find((f) => f.id === fieldId);
  if (!field) return null;
  const type = fieldType(dict, field);
  const transforms = field.transforms ?? [];
  const sortIndex = (def.sort ?? []).findIndex((s) => s.field === field.id);
  const sort = sortIndex >= 0 ? def.sort![sortIndex] : null;
  const patch = (p: Partial<VisualField>) => onChange(updateField(def, field.id, p));
  const setTransforms = (next: ColumnTransform[]) => patch({ transforms: next.length ? next : undefined });
  const setStep = (i: number, t: ColumnTransform) => setTransforms(transforms.map((x, j) => (j === i ? t : x)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...transforms];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setTransforms(next);
  };
  const otherLabels = def.fields.filter((f) => f.id !== field.id).map((f) => fieldLabel(dict, f));
  const isFormulaColumn = field.calc?.kind === 'formula';

  const setFormat = (kind: string) => {
    if (!kind) return patch({ format: undefined });
    const format: ColumnFormat = { kind: kind as ColumnFormat['kind'], ...(kind === 'date' ? { dateStyle: 'medium' as const } : kind === 'number' || kind === 'currency' || kind === 'percent' ? { decimals: kind === 'currency' ? 2 : 0 } : {}) };
    patch({ format });
  };

  return (
    <ScDrawer
      title="Column settings"
      subtitle={fieldLabel(dict, field)}
      onClose={onClose}
      footer={
        <ScButton onClick={onClose} data-autofocus>
          Done
        </ScButton>
      }
    >
      <fieldset disabled={readOnly} className="space-y-7">
        <ScTextField
          label="Display name"
          value={field.label ?? ''}
          placeholder={fieldLabel(dict, { ...field, label: undefined })}
          onChange={(e) => patch({ label: e.target.value || undefined })}
          hint="Shown as the column heading. Leave blank to use the Data Dictionary's name."
        />

        {isFormulaColumn && field.calc?.kind === 'formula' && (
          <section aria-label="Formula" className="space-y-1">
            <h3 className="text-[13px] font-bold uppercase tracking-wide text-gray-700">Formula</h3>
            <FormulaEditor
              value={field.calc.expression}
              onChange={(expression) => patch({ calc: { kind: 'formula', expression } })}
              fieldLabels={otherLabels}
              disabled={readOnly}
            />
          </section>
        )}

        <section aria-label="Transform" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-bold uppercase tracking-wide text-gray-700">Transform</h3>
            <div className="relative">
              <label htmlFor="add-transform" className="sr-only">Add a transform</label>
              <select
                id="add-transform"
                value=""
                onChange={(e) => e.target.value && setTransforms([...transforms, newTransform(e.target.value as ColumnTransform['kind'])])}
                className="h-8 rounded border border-primary bg-white px-2 text-[13px] font-semibold text-primary"
              >
                <option value="">+ Add transform…</option>
                {(Object.keys(TRANSFORM_LABEL) as Array<ColumnTransform['kind']>).map((k) => (
                  <option key={k} value={k}>
                    {TRANSFORM_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {transforms.length === 0 && <p className="text-[13px] text-gray-600">None. Transforms change the value in the query, in the order listed.</p>}
          <ol className="space-y-3">
            {transforms.map((t, i) => (
              <li key={i} className="rounded border border-gray-200 bg-gray-50/60 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white">{i + 1}</span>
                  <span className="text-[14px] font-semibold text-gray-900">{TRANSFORM_LABEL[t.kind]}</span>
                  <span className="ml-auto flex gap-0.5">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${TRANSFORM_LABEL[t.kind]} up`} className="rounded p-1 text-gray-600 hover:bg-gray-200 disabled:opacity-30"><ArrowUp size={15} /></button>
                    <button type="button" disabled={i === transforms.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${TRANSFORM_LABEL[t.kind]} down`} className="rounded p-1 text-gray-600 hover:bg-gray-200 disabled:opacity-30"><ArrowDown size={15} /></button>
                    <button type="button" onClick={() => setTransforms(transforms.filter((_, j) => j !== i))} aria-label={`Remove ${TRANSFORM_LABEL[t.kind]}`} className="rounded p-1 text-gray-600 hover:bg-red-100 hover:text-red-700"><Trash2 size={15} /></button>
                  </span>
                </div>
                {t.kind === 'trim' && <p className="text-[13px] text-gray-600">Removes spaces at the start and end.</p>}
                {t.kind === 'ifBlank' && (
                  <ScTextField label="Show" value={t.value} onChange={(e) => setStep(i, { ...t, value: e.target.value })} />
                )}
                {t.kind === 'dateFormat' && (
                  <div className="space-y-3">
                    <p className="text-[13px] text-gray-700">
                      Turns the date into <strong>text</strong> in a fixed pattern, for example 2026-12-09. The column is text from here on, so it sorts and
                      filters as text and exports with that exact pattern. To only change how a date looks and keep it a date, use <strong>Format</strong> below.
                    </p>
                    <ScSelect label="Style" value={DATE_PATTERNS.includes(t.pattern) ? t.pattern : ''} onChange={(e) => e.target.value && setStep(i, { ...t, pattern: e.target.value })}>
                      {DATE_PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
                      {!DATE_PATTERNS.includes(t.pattern) && <option value="">Custom</option>}
                    </ScSelect>
                    <ScTextField label="Pattern" value={t.pattern} onChange={(e) => setStep(i, { ...t, pattern: e.target.value })} hint="For example yyyy-MM-dd or MMM dd, yyyy." />
                  </div>
                )}
                {t.kind === 'mapValues' && (
                  <div className="space-y-2">
                    {t.rows.map((r, j) => (
                      <div key={j} className="flex items-end gap-2">
                        <ScTextField className="flex-1" label="When" value={r.when} onChange={(e) => setStep(i, { ...t, rows: t.rows.map((x, k) => (k === j ? { ...x, when: e.target.value } : x)) })} />
                        <ScTextField className="flex-1" label="Then" value={r.then} onChange={(e) => setStep(i, { ...t, rows: t.rows.map((x, k) => (k === j ? { ...x, then: e.target.value } : x)) })} />
                        <button type="button" aria-label="Remove this mapping" onClick={() => setStep(i, { ...t, rows: t.rows.filter((_, k) => k !== j) })} className="mb-1.5 rounded p-1.5 text-gray-600 hover:bg-red-100 hover:text-red-700"><Trash2 size={15} /></button>
                      </div>
                    ))}
                    <button type="button" onClick={() => setStep(i, { ...t, rows: [...t.rows, { when: '', then: '' }] })} className="flex items-center gap-1 text-[13px] font-semibold text-primary hover:underline"><Plus size={14} /> Add a value</button>
                    <ScTextField label="Otherwise" value={t.otherwise ?? ''} onChange={(e) => setStep(i, { ...t, otherwise: e.target.value })} hint="Leave blank to keep the original value." />
                  </div>
                )}
                {t.kind === 'formula' && (
                  <FormulaEditor value={t.expression} onChange={(expression) => setStep(i, { ...t, expression })} fieldLabels={otherLabels} allowValue disabled={readOnly} />
                )}
              </li>
            ))}
          </ol>
        </section>

        <section aria-label="Format" className="space-y-3">
          <ScSelect label="Format" value={field.format?.kind ?? ''} onChange={(e) => setFormat(e.target.value)} hint={type === 'date' ? "How the date looks in results. The value stays a date, so it still sorts and filters as a date. To turn it into text in a fixed pattern, add Convert date to text above." : "How the value looks in results. It doesn't change the query."}>
            <option value="">Default</option>
            {type === 'number' && (
              <>
                <option value="number">Number</option>
                <option value="currency">Currency</option>
                <option value="percent">Percent</option>
              </>
            )}
            {type === 'date' && <option value="date">Date style</option>}
            {type !== 'number' && type !== 'date' && <option value="text">Text</option>}
          </ScSelect>
          {field.format && (field.format.kind === 'number' || field.format.kind === 'currency' || field.format.kind === 'percent') && (
            <ScSelect label="Decimal places" value={field.format.decimals ?? 0} onChange={(e) => patch({ format: { ...field.format!, decimals: Number(e.target.value) } })}>
              {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
            </ScSelect>
          )}
          {field.format?.kind === 'date' && (
            <ScSelect label="Date style" value={field.format.dateStyle ?? 'medium'} onChange={(e) => patch({ format: { kind: 'date', dateStyle: e.target.value as ColumnFormat['dateStyle'] } })}>
              <option value="short">12/9/2026</option>
              <option value="medium">Dec 9, 2026</option>
              <option value="long">December 9, 2026</option>
              <option value="dateTime">Dec 9, 2026, 8:15 AM</option>
            </ScSelect>
          )}
        </section>

        <section aria-label="Sort" className="space-y-3">
          <ScSelect
            label="Sort"
            value={sort?.dir ?? ''}
            onChange={(e) => onChange(setSort(def, field.id, (e.target.value || null) as 'asc' | 'desc' | null))}
          >
            <option value="">None</option>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </ScSelect>
          {sort && (def.sort ?? []).length > 1 && (
            <div className="flex items-center gap-2 text-[13px] text-gray-700">
              Sort order: {sortIndex + 1} of {(def.sort ?? []).length}
              <button type="button" disabled={sortIndex === 0} onClick={() => onChange(moveSort(def, field.id, -1))} aria-label="Sort earlier" className="rounded border border-gray-300 p-1 hover:bg-gray-100 disabled:opacity-30"><ArrowUp size={14} /></button>
              <button type="button" disabled={sortIndex === (def.sort ?? []).length - 1} onClick={() => onChange(moveSort(def, field.id, 1))} aria-label="Sort later" className="rounded border border-gray-300 p-1 hover:bg-gray-100 disabled:opacity-30"><ArrowDown size={14} /></button>
            </div>
          )}
        </section>

        <ScToggle
          label="Hide from output"
          checked={!!field.hidden}
          onChange={(v) => patch({ hidden: v })}
          info="Keeps the column for filters or sorting without showing it in the results."
        />
      </fieldset>
    </ScDrawer>
  );
}
