// "Leaving with unsaved changes warns" (brief Q2). The app uses a plain router (no data-router blocker), so the guard watches
// clicks on in-app links: when the page has unsaved changes the click is held and `onBlock` is told where it was going. Closing or
// reloading the tab is covered by the workspace's beforeunload warning.

import { useEffect } from 'react';

export function useLeaveGuard(active: boolean, onBlock: (to: string) => void): void {
  useEffect(() => {
    if (!active) return;
    const handler = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const to = url.pathname + url.search + url.hash;
      if (to === window.location.pathname + window.location.search + window.location.hash) return;
      e.preventDefault();
      e.stopPropagation();
      onBlock(to);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [active, onBlock]);
}
