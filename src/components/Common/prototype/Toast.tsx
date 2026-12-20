import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { CheckCircle, Info, X } from 'lucide-react';
import { ToastAction, ToastContext, ToastOptions, ToastTone } from '../toastContext';

/**
 * Minimal toast. The app has no toast provider (App.tsx notes the ToastContainer is missing);
 * this matches the look of CSVFullExpButton's demo toast (white card, colored left border,
 * bottom-right) without its manual DOM injection. Production can swap in its own provider.
 */

interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
  action?: ToastAction;
  /** Kept until dismissed (the full-download link): it is the only kind that outlives a page change. */
  sticky: boolean;
}

const AUTO_DISMISS_MS = 4000;

const TONE_STYLES: Record<ToastTone, { border: string; iconTile: string; icon: React.ReactNode }> = {
  info: { border: 'border-indigo-500', iconTile: 'bg-indigo-50', icon: <Info size={18} className="text-indigo-600" /> },
  success: { border: 'border-emerald-500', iconTile: 'bg-emerald-50', icon: <CheckCircle size={18} className="text-emerald-600" /> },
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  const dismiss = useCallback(() => {
    clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = 'info', action?: ToastAction, options?: ToastOptions) => {
    clearTimeout(timerRef.current);
    // A new id restarts the entry transition when the same message is shown twice.
    const sticky = options?.duration === null;
    setToast({ id: Date.now(), message, tone, action, sticky });
    // A duration of null keeps the toast until it is dismissed (the full-download link, Prompt 3 step 0).
    const duration = options?.duration === undefined ? AUTO_DISMISS_MS : options.duration;
    if (duration !== null) timerRef.current = setTimeout(() => setToast(null), duration);
  }, []);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // An ordinary toast belongs to the page it was shown on: it never follows the person to another report (Prompt 3b item 18).
  const { pathname } = useLocation();
  useEffect(() => {
    setToast((t) => {
      if (t && !t.sticky) clearTimeout(timerRef.current);
      return t && t.sticky ? t : null;
    });
  }, [pathname]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {createPortal(
        // Above the overlay (z-50), Site Drivers (z-[55]) and Schoolie (z-[60]).
        <div role="status" aria-live="polite" className="fixed bottom-6 right-6 z-[70] pointer-events-none">
          {toast && <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} />}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
};

const ToastCard: React.FC<{ toast: ToastMessage; onDismiss: () => void }> = ({ toast, onDismiss }) => {
  // tailwindcss-animate isn't installed, so slide in with a plain transition (spec §12).
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const style = TONE_STYLES[toast.tone];

  return (
    <div
      // Solid white from the first frame (Prompt 3b item 19): only the slide animates, never the opacity.
      className={`pointer-events-auto flex items-center gap-3 min-w-[280px] max-w-sm bg-white border-l-4 ${style.border} shadow-2xl rounded-r p-4 transition-transform duration-300 ${
        entered ? 'translate-x-0' : 'translate-x-4'
      }`}
    >
      <div className={`p-2 rounded-full shrink-0 ${style.iconTile}`}>{style.icon}</div>
      <p className="flex-1 text-sm font-semibold text-slate-800">{toast.message}</p>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action?.onClick();
            onDismiss();
          }}
          className="rounded px-2 py-1 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
        >
          {toast.action.label}
        </button>
      )}
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 text-slate-300 hover:text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
      >
        <X size={14} />
      </button>
    </div>
  );
};
