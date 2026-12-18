// The pivot grid (Q4): rows, columns and a value, with row, column and grand totals when "Show totals" is on. Every number came from
// the database (workspace/widgetData.ts assembles the SQL results into this grid).

import { formatNumber, type NumberFormatId } from '../engine/widget';
import { pivotCellKey, pivotRowKey, type PivotData } from '../workspace/widgetData';

export function PivotView({ data, format, valueLabel, title }: { data: PivotData; format: NumberFormatId; valueLabel: string; title?: string }) {
  const f = (v: number | undefined | null) => (v === undefined || v === null ? '' : formatNumber(v, format));
  const cols = data.columnField ? data.columnKeys : [null];
  const showRowTotals = !!data.rowTotals && !!data.columnField;
  if (!data.rowKeys.length) return <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-[14px] text-slate-600">There are no rows to pivot.</div>;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white" data-pivot>
      {title && <h3 className="px-4 pt-4 text-[15px] font-semibold text-slate-900">{title}</h3>}
      <div className="max-h-[520px] overflow-auto">
        <table className="w-full border-collapse text-[14px]">
          <thead className="sticky top-0 z-10 bg-slate-50">
            <tr>
              {data.rowFields.map((r) => <th key={r} scope="col" className="px-4 py-2.5 text-left font-semibold text-slate-700">{r}</th>)}
              {cols.map((c) => <th key={c ?? 'v'} scope="col" className="px-4 py-2.5 text-right font-semibold text-slate-700">{c ?? valueLabel}</th>)}
              {showRowTotals && <th scope="col" className="border-l border-slate-200 px-4 py-2.5 text-right font-bold text-slate-900">Total</th>}
            </tr>
          </thead>
          <tbody>
            {data.rowKeys.map((rk) => (
              <tr key={pivotRowKey(rk)} className="border-t border-slate-100">
                {rk.map((v, i) => <th key={i} scope="row" className="px-4 py-2 text-left font-medium text-slate-900">{v}</th>)}
                {cols.map((c) => <td key={c ?? 'v'} className="px-4 py-2 text-right tabular-nums">{f(data.cells.get(pivotCellKey(rk, c)))}</td>)}
                {showRowTotals && <td className="border-l border-slate-200 px-4 py-2 text-right font-semibold tabular-nums">{f(data.rowTotals!.get(pivotRowKey(rk)))}</td>}
              </tr>
            ))}
          </tbody>
          {data.grand !== null && (
            <tfoot className="sticky bottom-0 bg-slate-50">
              <tr className="border-t-2 border-slate-300 font-bold text-slate-900">
                <th scope="row" colSpan={Math.max(1, data.rowFields.length)} className="px-4 py-2.5 text-left">Total</th>
                {data.columnField && data.columnTotals ? data.columnKeys.map((c) => <td key={c} className="px-4 py-2.5 text-right tabular-nums">{f(data.columnTotals!.get(c))}</td>) : (!data.columnField ? <td className="px-4 py-2.5 text-right tabular-nums">{f(data.grand)}</td> : null)}
                {showRowTotals && <td className="border-l border-slate-200 px-4 py-2.5 text-right tabular-nums">{f(data.grand)}</td>}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
