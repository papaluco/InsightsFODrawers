// Drill-down: "show the rows behind a click" (default). The rows are a SELECT over the same report (engine/widget.ts
// drillRowsSql), run through the same compiler, so the same scoping and PII rules apply.

import { useEffect, useState } from 'react';
import { ScDrawer } from '../sc/ui/ScDrawer';
import { cellKind, formatCell } from '../workspace/format';
import type { QueryRunResult } from '../service/queryReportsService';

export function DrillDrawer({ title, subtitle, load, timeZone, onClose }: { title: string; subtitle?: string; load: () => Promise<QueryRunResult>; timeZone: string; onClose: () => void }) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'ready'; result: QueryRunResult } | { status: 'error'; error: string }>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    load().then((result) => alive && setState({ status: 'ready', result }), (e) => alive && setState({ status: 'error', error: (e as Error).message }));
    return () => { alive = false; };
  }, [load]);
  return (
    <ScDrawer title={title} subtitle={subtitle} width="max-w-[860px]" onClose={onClose}>
      {state.status === 'loading' && <p className="text-slate-600">Loading the rows…</p>}
      {state.status === 'error' && <p role="alert" className="text-red-700">{state.error}</p>}
      {state.status === 'ready' && (
        <>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-[13px]">
              <thead className="bg-slate-50"><tr>{state.result.columns.map((c) => <th key={c.name} className="px-3 py-2 text-left font-semibold text-slate-700">{c.name}</th>)}</tr></thead>
              <tbody>
                {state.result.rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100">{state.result.columns.map((c) => <td key={c.name} className="px-3 py-1.5">{formatCell(r[c.name], cellKind(c.type), undefined, timeZone)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {state.result.rows.length === 0 && <p className="px-3 py-6 text-center text-[13px] text-slate-600">No rows match.</p>}
          <p className="mt-2 text-[12px] text-slate-600">{state.result.rowCount.toLocaleString()} {state.result.rowCount === 1 ? 'row' : 'rows'}{state.result.truncated ? ' (the first rows only)' : ''}.</p>
        </>
      )}
    </ScDrawer>
  );
}
