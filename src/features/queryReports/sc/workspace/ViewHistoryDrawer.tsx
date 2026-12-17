// Screen 11: View History drawer. The standard audit trail (decision 79): every add, edit and delete of a report or template,
// with who, when and what changed. Anyone who can view the report can read it.

import { useEffect, useState } from 'react';
import { listAudit, type AuditEntry } from '../../service/distributionService';
import type { Viewer } from '../../access/access';
import { formatDateTime } from '../listModel';
import { ScDrawer } from '../ui/ScDrawer';
import { ScBadge } from '../ui/ScGrid';

interface Props {
  viewer: Viewer;
  reportId: string;
  reportName: string;
  timeZone: string;
  onClose: () => void;
}

const TONE: Record<string, 'yes' | 'info' | 'danger' | 'warn'> = { Add: 'yes', Edit: 'info', Delete: 'danger', Publish: 'yes', Unpublish: 'warn' };

/** A before or after value as text. */
const show = (v: unknown): string => (v === null || v === undefined || v === '' ? 'empty' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export function ViewHistoryDrawer({ viewer, reportId, reportName, timeZone, onClose }: Props) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    listAudit(viewer, reportId).then(
      (r) => alive && setEntries(r),
      (e) => alive && setError((e as Error).message),
    );
    return () => { alive = false; };
  }, [viewer, reportId]);

  return (
    <ScDrawer title="View History" subtitle={reportName} onClose={onClose} width="max-w-[620px]">
      {error ? (
        <p role="alert" className="text-red-700">{error}</p>
      ) : !entries ? (
        <p className="text-gray-600">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="py-10 text-center text-gray-600">No history yet.</p>
      ) : (
        <ol className="space-y-5">
          {entries.map((e) => (
            <li key={e.id} className="rounded border border-gray-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-[14px] font-semibold text-gray-900"><ScBadge tone={TONE[e.action] ?? 'info'}>{e.action}</ScBadge> {e.actor}</p>
                <time dateTime={e.at} className="text-[13px] text-gray-600">{formatDateTime(e.at, timeZone)}</time>
              </div>
              {e.changes && e.changes.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-[13px] text-gray-800">
                  {e.changes.map((c, i) => (
                    <li key={i}>
                      <span className="font-semibold">{c.field}</span>
                      {'before' in c || 'after' in c ? <>: <span className="text-gray-600 line-through decoration-gray-400">{show(c.before)}</span> → <span className="font-medium">{show(c.after)}</span></> : null}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
    </ScDrawer>
  );
}
