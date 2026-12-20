// Small pieces the SC Admin screens share (SchoolCafé grid, drawer and filter kit; no new pop-ups).

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { ScBadge } from '../ui/ScGrid';
import { formatDateTime } from '../listModel';
import type { HealthStatus } from '../../service/reportsService';

/** Loads data on mount and when `deps` change; `reload` fetches again. Errors are shown, never swallowed. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; error: string | null; loading: boolean; reload: () => void } {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);
  const fn = useRef(load);
  fn.current = load;
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fn.current().then(
      (data) => alive && setState({ data, error: null, loading: false }),
      (e) => alive && setState({ data: null, error: (e as Error).message, loading: false }),
    );
    return () => { alive = false; };
  }, [tick, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

export const Loading = ({ label = 'Loading…' }: { label?: string }) => (
  <p className="flex items-center gap-2 px-6 py-10 text-[14px] text-gray-600" role="status"><Loader2 size={16} className="animate-spin" aria-hidden /> {label}</p>
);

export const ErrorNote = ({ message }: { message: string }) => <p role="alert" className="m-4 rounded border border-red-200 bg-red-50 px-4 py-3 text-[14px] text-red-800">{message}</p>;

export function HealthBadge({ status }: { status: HealthStatus | string }) {
  return <ScBadge tone={status === 'Healthy' ? 'yes' : status === 'Broken' ? 'danger' : 'warn'}>{status}</ScBadge>;
}

export const when = (iso: string | null | undefined, tz = 'America/Chicago') => (iso ? formatDateTime(iso, tz) : '—');

/** A white card with a heading, like the Custom Reports panels. */
export function Panel({ title, actions, children }: { title?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded border border-gray-200 bg-white">
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
          {title && <h2 className="text-[15px] font-bold text-gray-900">{title}</h2>}
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export const linkBtn = 'text-[13px] font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:no-underline';
