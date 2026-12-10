/**
 * Focus handling for the Goals layers (Phase 10 accessibility pass, WCAG 2.4.3).
 *
 * Layers stack as: Goals page → details drawer → guided setup / Clone goals / Update targets → dialogs. Each is a
 * `role="dialog" aria-modal="true"` element; the later one in the document is on top (layers are portaled to the
 * body when they open). Escape is handled by each layer (topmost only); this module handles Tab and focus return.
 */

import { useEffect, useState } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function isVisible(el: HTMLElement): boolean {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
}

/** The open modal layer on top: the last visible aria-modal dialog in the document. */
export function getTopmostModal(): HTMLElement | null {
  const dialogs = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')].filter(d => d.getAttribute('aria-hidden') !== 'true' && isVisible(d));
  return dialogs[dialogs.length - 1] ?? null;
}

function focusables(container: HTMLElement): HTMLElement[] {
  // A nested dialog's controls belong to it, not to the layer that contains it.
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => isVisible(el) && el.closest('[role="dialog"][aria-modal="true"]') === container);
}

/**
 * Keeps Tab and Shift+Tab inside the topmost layer. Mounted once by the Goals page while it's open. Focus that is
 * outside the layer on purpose (a portaled menu or date picker) is left alone; those handle their own keys.
 */
export function useTopmostFocusTrap(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const top = getTopmostModal();
      const current = document.activeElement as HTMLElement | null;
      // Toasts sit outside every layer (portaled); their actions ("View") join the end of the cycle.
      const toasts = [...document.querySelectorAll<HTMLElement>('[role="status"][aria-live] button')].filter(isVisible);
      if (!top || !current || !(top.contains(current) || toasts.includes(current))) return;
      const items = [...focusables(top), ...toasts];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (current === first || current === top)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [active]);
}

/**
 * Returns focus to the element that opened a layer when the layer closes. If that element is gone (Cancel Goal in
 * the drawer header disappears once the goal is cancelled), focus goes to the first control of the layer now on top.
 */
export function useRestoreFocus(): void {
  // Recorded during the first render, before any effect (this layer's or a child's) moves focus. An effect would
  // record the layer's own heading under React StrictMode, which runs mount effects twice in development.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    return () => {
      // After the closing layer has left the DOM.
      setTimeout(() => {
        // Another layer has already taken focus (e.g. "View" closed Clone goals and opened the drawer).
        const now = document.activeElement;
        if (now && now !== document.body && getTopmostModal()?.contains(now)) return;
        if (opener && opener.isConnected && isVisible(opener)) {
          opener.focus({ preventScroll: true });
          return;
        }
        const top = getTopmostModal();
        if (top && !top.contains(document.activeElement)) focusables(top)[0]?.focus({ preventScroll: true });
      }, 0);
    };
  }, [opener]);
}
