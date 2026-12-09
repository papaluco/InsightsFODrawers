import { createContext, useContext } from 'react';

export type ToastTone = 'info' | 'success';

/** Optional button in the toast, e.g. "View" after saving a goal. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone, action?: ToastAction) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);

/** showToast from the nearest ToastProvider (Toast.tsx). */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside a ToastProvider.');
  return context;
}
