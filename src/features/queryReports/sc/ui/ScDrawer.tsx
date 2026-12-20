// SchoolCafé drawer: secondary screens open as a right-hand drawer, not a modal (brief: "Drawers, not modals").
// Portaled to the body, focus trapped, Esc closes (topmost only), focus returns to the opener.

import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { getTopmostModal, useRestoreFocus, useTopmostFocusTrap } from '../../../goals/components/layerFocus';

export function ScDrawer({
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 'max-w-[520px]',
  locked = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  /** Blocks closing (while saving). */
  locked?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useRestoreFocus();
  useTopmostFocusTrap(true);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || locked || getTopmostModal() !== ref.current) return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, locked]);

  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button[data-autofocus]');
    (first ?? ref.current?.querySelector<HTMLElement>('button[aria-label="Close"]'))?.focus();
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[55]">
      <div className="absolute inset-0 bg-gray-900/40" onClick={() => !locked && onClose()} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`absolute right-0 top-0 flex h-full w-full ${width} flex-col bg-white shadow-2xl`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-6 py-4">
          <div>
            <h2 className="text-[20px] font-semibold text-gray-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-gray-600">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={locked} aria-label="Close" className="rounded p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-40">
            <X size={22} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <footer className="flex items-center justify-end gap-3 border-t border-gray-200 px-6 py-4">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
