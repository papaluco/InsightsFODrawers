// Q4. Pivot settings panel (brief): Rows, Columns and Values (field and aggregate), plus Show totals. Calculated in the query,
// so it is not cut off by the row limit.

import { useState } from 'react';
import { AGGREGATES, columnKind, type Aggregate, type ColumnInfo, type WidgetDef } from '../engine/widget';
import { BtnPrimary, Field, inputCls, PanelCard, Section } from './panelUi';

interface Props {
  widget: WidgetDef;
  columns: ColumnInfo[];
  onChange: (w: WidgetDef) => void;
  onSaveAsView: (name: string) => void;
  editingView?: string | null;
  canSaveView: boolean;
  saveBlockedReason?: string;
}

export function PivotSettingsPanel({ widget, columns, onChange, onSaveAsView, editingView, canSaveView, saveBlockedReason }: Props) {
  const [viewName, setViewName] = useState('');
  const p = widget.mapping.pivot ?? { rows: [], columns: null, values: { aggregate: 'COUNT' as Aggregate, label: 'Rows' }, totals: true };
  const set = (patch: Partial<typeof p>) => onChange({ ...widget, mapping: { pivot: { ...p, ...patch } } });
  const numberCols = columns.filter((c) => columnKind(c) === 'number');
  const countLike = p.values.aggregate === 'COUNT' || p.values.aggregate === 'COUNT_DISTINCT';
  const setValue = (aggregate: Aggregate, field: string | undefined) => {
    const f = aggregate === 'COUNT' || aggregate === 'COUNT_DISTINCT' ? field : field ?? numberCols[0]?.name;
    set({ values: { aggregate, field: f, label: aggregate === 'COUNT' && !f ? 'Rows' : `${AGGREGATES.find((a) => a.id === aggregate)?.label} of ${f}` } });
  };
  const rowField = (i: number, v: string) => set({ rows: (i === 0 ? [v, ...p.rows.slice(1)] : [p.rows[0] ?? '', v]).filter(Boolean) });
  const name = viewName.trim() || 'Pivot';

  return (
    <PanelCard
      title="Pivot settings"
      footer={editingView ? (
        <p className="text-[13px] text-slate-600">Editing the view <strong className="text-slate-900">{editingView}</strong>. Save the report to keep your changes.</p>
      ) : (
        <div className="space-y-2">
          <input aria-label="View name" className={inputCls} placeholder="Pivot" value={viewName} onChange={(e) => setViewName(e.target.value)} disabled={!canSaveView} />
          <BtnPrimary className="w-full" disabled={!canSaveView} title={saveBlockedReason} onClick={() => { onSaveAsView(name); setViewName(''); }}>Save as view</BtnPrimary>
          {!canSaveView && saveBlockedReason && <p className="text-[12px] text-slate-500">{saveBlockedReason}</p>}
        </div>
      )}
    >
      <Section title="Rows">
        <Field label="Row field">
          <select className={inputCls} value={p.rows[0] ?? ''} onChange={(e) => rowField(0, e.target.value)}>
            <option value="">None</option>
            {columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Then by (optional)">
          <select className={inputCls} disabled={!p.rows[0]} value={p.rows[1] ?? ''} onChange={(e) => set({ rows: e.target.value ? [p.rows[0], e.target.value] : [p.rows[0]] })}>
            <option value="">None</option>
            {columns.filter((c) => c.name !== p.rows[0]).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
      </Section>
      <Section title="Columns">
        <Field label="Column field">
          <select className={inputCls} value={p.columns ?? ''} onChange={(e) => set({ columns: e.target.value || null })}>
            <option value="">None</option>
            {columns.filter((c) => !p.rows.includes(c.name)).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
      </Section>
      <Section title="Values">
        <Field label="Calculate">
          <select className={inputCls} value={p.values.aggregate} onChange={(e) => setValue(e.target.value as Aggregate, p.values.field)}>
            {AGGREGATES.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </Field>
        <Field label="Of" hint="Calculated in the query, so the row limit doesn't cut it off.">
          <select className={inputCls} value={p.values.field ?? ''} onChange={(e) => setValue(p.values.aggregate, e.target.value || undefined)}>
            {countLike && <option value="">All rows</option>}
            {(countLike ? columns : numberCols).map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-2 text-[14px] text-slate-800">
          <input type="checkbox" className="h-4 w-4 rounded accent-indigo-600" checked={p.totals} onChange={(e) => set({ totals: e.target.checked })} /> Show totals
        </label>
      </Section>
    </PanelCard>
  );
}
