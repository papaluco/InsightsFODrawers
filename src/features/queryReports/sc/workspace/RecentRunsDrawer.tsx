// Screen 10: Recently Run Reports drawer. Status, run date and time, trigger, run by, rows, and the saved file to download again.
// Newest first. A run's delivery details (who got the file, and which PII columns were skipped) open under the row.

import { Fragment, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Download, XCircle } from 'lucide-react';
import type { Viewer } from '../../access/access';
import { getRunFile, listRuns, type RunRow } from '../../service/distributionService';
import { downloadStored } from '../../workspace/fileStore';
import { formatDateTime } from '../listModel';
import { ScDrawer } from '../ui/ScDrawer';
import { ScPager, scTd, ScTh } from '../ui/ScGrid';

interface Props {
  viewer: Viewer;
  reportId: string;
  reportName: string;
  timeZone: string;
  /** Bump to reload (after a run in the workspace). */
  refreshKey?: number;
  onClose: () => void;
  onMessage: (text: string, tone?: 'success' | 'error') => void;
}

const STATUS = {
  Success: { Icon: CheckCircle2, cls: 'text-emerald-700', label: 'Success' },
  Failed: { Icon: XCircle, cls: 'text-red-700', label: 'Failed' },
  Blocked: { Icon: XCircle, cls: 'text-red-700', label: 'Failed (blocked)' },
  Cancelled: { Icon: AlertTriangle, cls: 'text-amber-700', label: 'Cancelled' },
} as const;

export function RecentRunsDrawer({ viewer, reportId, reportName, timeZone, refreshKey = 0, onClose, onMessage }: Props) {
  const [runs, setRuns] = useState<RunRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [open, setOpen] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    listRuns(viewer, reportId).then(
      (r) => alive && setRuns(r),
      (e) => alive && setError((e as Error).message),
    );
    return () => { alive = false; };
  }, [viewer, reportId, refreshKey]);

  const download = async (r: RunRow) => {
    setBusy(r.id);
    try {
      await downloadStored(await getRunFile(viewer, r.id));
    } catch (err) {
      onMessage((err as Error).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const shown = (runs ?? []).slice((page - 1) * pageSize, page * pageSize);
  // A run that contained PII keeps its file for PII viewers; everyone else gets the PII-free copy, if the run made one.
  const fileState = (r: RunRow): 'none' | 'ok' | 'plain' | 'pii' => (!r.fileName ? 'none' : !r.containsPii || viewer.piiViewer ? 'ok' : r.hasPlainFile ? 'plain' : 'pii');

  return (
    <ScDrawer title="Recently Run Reports" subtitle={reportName} width="max-w-[980px]" onClose={onClose}>
      {error ? (
        <p role="alert" className="text-red-700">{error}</p>
      ) : !runs ? (
        <p className="text-gray-600">Loading…</p>
      ) : runs.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-[16px] font-semibold text-gray-900">No runs yet</p>
          <p className="mt-1 text-[14px] text-gray-600">Runs, scheduled deliveries, emails and full downloads of this report appear here.</p>
        </div>
      ) : (
        <div className="rounded border border-gray-200">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead className="bg-gray-50">
                <tr>
                  <ScTh className="w-8"><span className="sr-only">Details</span></ScTh>
                  <ScTh>Status</ScTh>
                  <ScTh>Run date/time</ScTh>
                  <ScTh>Trigger</ScTh>
                  <ScTh>Run by</ScTh>
                  <ScTh className="text-right">Rows</ScTh>
                  <ScTh>File</ScTh>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const st = STATUS[r.status];
                  const hasDetail = !!r.detail?.recipients?.length || !!r.detail?.skippedReason || !!r.error;
                  const f = fileState(r);
                  return (
                    <Fragment key={r.id}>
                      <tr>
                        <td className={`${scTd} w-8 pr-0`}>
                          {hasDetail && (
                            <button type="button" aria-expanded={open === r.id} aria-label={`${open === r.id ? 'Hide' : 'Show'} details of the ${r.trigger} run`} onClick={() => setOpen(open === r.id ? null : r.id)} className="rounded p-1 text-gray-700 hover:bg-gray-100">
                              {open === r.id ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
                            </button>
                          )}
                        </td>
                        <td className={scTd}><span className={`flex items-center gap-1.5 font-semibold ${st.cls}`}><st.Icon size={16} aria-hidden /> {st.label}</span></td>
                        <td className={`${scTd} whitespace-nowrap`}>{formatDateTime(r.startedOn, timeZone)}</td>
                        <td className={scTd}>{r.trigger}{r.containsPii && <span title="This run contained student PII" className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">PII</span>}</td>
                        <td className={scTd}>{r.runBy}</td>
                        <td className={`${scTd} text-right tabular-nums`}>{r.rowCount === null ? '—' : r.rowCount.toLocaleString()}{r.truncated && <span title="Cut off at the row limit" className="ml-1 text-amber-800">+</span>}</td>
                        <td className={scTd}>
                          {f === 'none' ? <span className="text-gray-500">—</span> : f === 'pii' ? (
                            <span className="text-[13px] text-gray-600" title="You need the PII viewer role to download this file.">Needs PII access</span>
                          ) : (
                            <button type="button" onClick={() => void download(r)} disabled={busy === r.id} title={r.fileName ?? undefined} className="flex items-center gap-1.5 font-semibold text-primary hover:underline disabled:opacity-50">
                              <Download size={15} aria-hidden /> {busy === r.id ? 'Preparing…' : f === 'plain' ? 'Download (without PII)' : 'Download'}
                            </button>
                          )}
                        </td>
                      </tr>
                      {open === r.id && hasDetail && (
                        <tr>
                          <td />
                          <td colSpan={6} className="border-b border-gray-200 bg-gray-50/70 px-4 py-3 text-[13px] text-gray-800">
                            {r.error && <p className="mb-2 text-red-700">{r.error}</p>}
                            {r.detail?.skippedReason && <p className="mb-2">{r.detail.skippedReason}</p>}
                            {r.detail?.subject && <p className="mb-1"><span className="font-semibold">Subject:</span> {r.detail.subject}</p>}
                            {r.fileName && <p className="mb-2"><span className="font-semibold">File:</span> {r.fileName}</p>}
                            {r.detail?.recipients && (
                              <ul className="space-y-1">
                                {r.detail.recipients.map((x, i) => (
                                  <li key={i}>
                                    <span className="font-semibold">{x.name}</span> · {x.channel}{' '}
                                    <span className={x.outcome.startsWith('Blocked') ? 'text-red-700' : x.outcome.startsWith('Skipped') ? 'text-amber-800' : 'text-emerald-800'}>{x.outcome}</span>
                                    {x.skippedColumns && x.skippedColumns.length > 0 && <span className="text-gray-700"> (skipped: {x.skippedColumns.join(', ')})</span>}
                                    {x.note && <span className="text-gray-700"> — {x.note}</span>}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ScPager page={page} pageSize={pageSize} total={runs.length} onPage={setPage} onPageSize={(n) => { setPageSize(n); setPage(1); }} />
        </div>
      )}
    </ScDrawer>
  );
}
