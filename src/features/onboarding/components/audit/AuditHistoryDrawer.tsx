// Shared Audit History drawer (UI-16, NXT-78513/78529/78533). Adapted from the License Management / Districts
// "History" drawer in C:\GitHub\audit-history-reference (same slide-over layout, timeline, badges, collapsible changes).
// Extended with: actor, scope filter, readable summary, before/after, and a shared event model.
import { useMemo } from 'react';
import { CheckCircle, Clock, FileText, Mail, Pencil, Plus, XCircle } from 'lucide-react';
import { useOnboardingStore } from '../../services/onboardingStore';
import type { AuditEvent, AuditScope } from '../../domain/types';
import { Drawer } from '../ui/primitives';
import { formatDateTime } from '../ui/format';

interface Props {
  /** Null shows events not tied to one record (Question Settings). */
  recordId: string | null;
  entityName: string;
  /** Limits the history to certain scopes (e.g. Data Exchange only). */
  scopes?: AuditScope[];
  title?: string;
  onClose: () => void;
}

type Kind = 'created' | 'updated' | 'good' | 'bad' | 'mail' | 'other';
const kindOf = (e: AuditEvent): Kind => {
  const a = e.action.toLowerCase();
  if (a.includes('notification')) return 'mail';
  if (a === 'created') return 'created';
  if (/(cancel|return|failed|flagged)/.test(a)) return 'bad';
  if (/(approved|completed|verified|submitted|resubmitted|closed|apply|retry)/.test(a)) return 'good';
  if (/(changed|saved|linked|updated|synchronized|edited)/.test(a)) return 'updated';
  return 'other';
};
const BADGE: Record<Kind, string> = {
  created: 'bg-green-100 text-green-800',
  updated: 'bg-blue-100 text-blue-800',
  good: 'bg-emerald-100 text-emerald-800',
  bad: 'bg-red-100 text-red-800',
  mail: 'bg-purple-100 text-purple-800',
  other: 'bg-gray-100 text-gray-800',
};
const DOT: Record<Kind, string> = { created: 'bg-green-500', updated: 'bg-blue-500', good: 'bg-emerald-500', bad: 'bg-red-500', mail: 'bg-purple-500', other: 'bg-gray-500' };
const ICON: Record<Kind, typeof Plus> = { created: Plus, updated: Pencil, good: CheckCircle, bad: XCircle, mail: Mail, other: FileText };

export function AuditHistoryDrawer({ recordId, entityName, scopes, title = 'Audit History', onClose }: Props) {
  const all = useOnboardingStore((s) => s.events);
  const events = useMemo(
    () =>
      all
        .filter((e) => e.recordId === recordId && (!scopes || scopes.includes(e.scope)))
        .sort((a, b) => b.at.localeCompare(a.at)),
    [all, recordId, scopes],
  );

  return (
    <Drawer title={title} subtitle={`${entityName}${scopes ? ` · ${scopes.join(', ')}` : ''}`} onClose={onClose}>
      {events.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <Clock className="h-12 w-12 text-gray-300 mb-4" />
          <h3 className="text-base font-medium text-gray-900 mb-2">No History Yet</h3>
          <p className="text-sm text-gray-500 max-w-sm">Activity will appear here once changes are made.</p>
        </div>
      ) : (
        <ul className="-mb-8">
          {events.map((e, idx) => {
            const kind = kindOf(e);
            const Icon = ICON[kind];
            const hasDetail = e.before !== undefined || e.after !== undefined;
            return (
              <li key={e.id}>
                <div className="relative pb-8">
                  {idx !== events.length - 1 && <span className="absolute top-4 left-4 -ml-px h-full w-0.5 bg-gray-200" aria-hidden="true" />}
                  <div className="relative flex space-x-3">
                    <span className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center ring-8 ring-white ${DOT[kind]}`}>
                      <Icon className="h-4 w-4 text-white" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 inline-flex text-xs font-semibold rounded-full ${BADGE[kind]}`}>{e.action}</span>
                        <span className="text-xs text-gray-400">{e.scope}</span>
                      </div>
                      <p className="mt-1 text-sm text-gray-800">{e.summary}</p>
                      <p className="mt-1 text-xs text-gray-500">
                        {e.actor} · {formatDateTime(e.at)}
                      </p>
                      {hasDetail && (
                        <details className="mt-2 text-sm text-gray-700">
                          <summary className="cursor-pointer font-medium text-gray-900 hover:text-gray-700">View changes</summary>
                          <div className="mt-2 grid gap-2 text-xs">
                            {e.before !== undefined && (
                              <div>
                                <p className="font-semibold text-gray-500">Before</p>
                                <pre className="bg-gray-50 p-2 rounded overflow-x-auto">{JSON.stringify(e.before, null, 2)}</pre>
                              </div>
                            )}
                            {e.after !== undefined && (
                              <div>
                                <p className="font-semibold text-gray-500">After</p>
                                <pre className="bg-gray-50 p-2 rounded overflow-x-auto">{JSON.stringify(e.after, null, 2)}</pre>
                              </div>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
