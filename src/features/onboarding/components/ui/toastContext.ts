// Context and hook for the Onboarding toast (separate from the provider component for fast refresh).
import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'error' | 'info';
export interface ToastCtx {
  showToast: (message: string, tone?: ToastTone) => void;
}
export const ToastContext = createContext<ToastCtx | null>(null);

export function useOnboardingToast(): ToastCtx {
  const c = useContext(ToastContext);
  if (!c) throw new Error('useOnboardingToast must be used inside OnboardingToastProvider.');
  return c;
}
