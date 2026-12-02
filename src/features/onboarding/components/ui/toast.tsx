// Onboarding's own toast. The shared Toast.tsx supports only info/success and is not app-wide, so this feature
// keeps a small provider with an error tone and leaves the shared one untouched.
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { CheckCircle, Info, XCircle } from 'lucide-react';

import { ToastContext, type ToastTone } from './toastContext';

const STYLE: Record<ToastTone, { border: string; icon: ReactNode }> = {
  success: { border: 'border-emerald-500', icon: <CheckCircle size={18} className="text-emerald-600" /> },
  error: { border: 'border-red-500', icon: <XCircle size={18} className="text-red-600" /> },
  info: { border: 'border-indigo-500', icon: <Info size={18} className="text-indigo-600" /> },
};

export function OnboardingToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; tone: ToastTone } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), 5000);
  }, []);
  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div key={toast.id} role="status" aria-live="polite" className={`fixed bottom-6 right-6 z-[70] flex max-w-sm items-start gap-3 rounded-lg border-l-4 bg-white p-4 shadow-lg ${STYLE[toast.tone].border}`}>
          {STYLE[toast.tone].icon}
          <p className="text-sm text-gray-800">{toast.message}</p>
        </div>
      )}
    </ToastContext.Provider>
  );
}
