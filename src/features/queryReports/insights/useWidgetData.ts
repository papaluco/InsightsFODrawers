// Loads a chart or pivot result when its inputs change (debounced, latest wins). The loader runs the SQL; nothing is
// aggregated here.

import { useEffect, useRef, useState } from 'react';

export type Async<T> = { status: 'idle' } | { status: 'loading'; data?: T } | { status: 'ready'; data: T } | { status: 'error'; error: string };

export function useAsync<T>(key: string | null, load: () => Promise<T>, delay = 350): Async<T> {
  const [state, setState] = useState<Async<T>>({ status: 'idle' });
  const seq = useRef(0);
  const loader = useRef(load);
  loader.current = load;
  useEffect(() => {
    if (key === null) {
      setState({ status: 'idle' });
      return;
    }
    const mine = ++seq.current;
    setState((s) => ({ status: 'loading', data: s.status === 'ready' ? s.data : s.status === 'loading' ? s.data : undefined }));
    const t = setTimeout(() => {
      loader.current().then(
        (data) => mine === seq.current && setState({ status: 'ready', data }),
        (e) => mine === seq.current && setState({ status: 'error', error: (e as Error).message }),
      );
    }, delay);
    return () => clearTimeout(t);
  }, [key, delay]);
  return state;
}
