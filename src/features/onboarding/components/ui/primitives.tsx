// Small shared UI pieces for the Onboarding prototype. They match the existing app look (white cards,
// gray borders, indigo/primary accents, lucide icons). No business rules here.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, ChevronDown, X } from 'lucide-react';
import { btnDanger, btnPrimary, btnSecondary, inputCls } from './styles';

type Tone = 'gray' | 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'slate';
const TONES: Record<Tone, string> = {
  gray: 'bg-gray-100 text-gray-700 border-gray-200',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-red-50 text-red-700 border-red-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

/** Status text is always shown, never color alone (UI spec: accessibility). */
const STATUS_TONE: Record<string, Tone> = {
  Draft: 'gray',
  Active: 'blue',
  Completed: 'green',
  Closed: 'slate',
  Cancelled: 'slate',
  'Pending Review': 'amber',
  'Returned for Correction': 'red',
  Approved: 'green',
  Applied: 'green',
  'Apply failed': 'red',
  'Approved: apply pending': 'blue',
  'Approved: manual task pending': 'amber',
  Pending: 'gray',
  'Not Answered': 'gray',
  Failed: 'red',
  'Not Started': 'gray',
  'In Progress': 'blue',
  Complete: 'green',
  Configured: 'green',
  Verified: 'green',
  'Not Verified': 'gray',
  'Not Applicable': 'slate',
};

export function StatusChip({ status, tone, onClick, label }: { status: string; tone?: Tone; onClick?: () => void; label?: string }) {
  const cls = `inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${TONES[tone ?? STATUS_TONE[status] ?? 'gray']}`;
  // Clickable status (Onboarding list): opens the screen where that status is worked on. The label is the hover text.
  if (onClick) {
    return (
      <button type="button" onClick={onClick} title={label} aria-label={label ? `${label} (${status})` : status} className={`${cls} cursor-pointer transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50`}>
        {status}
      </button>
    );
  }
  return <span className={cls}>{status}</span>;
}

export function Pill({ children, tone = 'gray' }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${TONES[tone]}`}>{children}</span>;
}

/** Fulfillment type colors, used everywhere the type is shown: automated blue, manual amber, informational gray, control purple. */
const MODE_TONE: Record<string, Tone> = { automated: 'blue', manual: 'amber', informational: 'gray', control: 'purple' };
export function ModePill({ mode }: { mode: string }) {
  return <Pill tone={MODE_TONE[mode] ?? 'gray'}>{mode.charAt(0).toUpperCase() + mode.slice(1)}</Pill>;
}

/** Collapsed sections, remembered for the browser session so a section collapsed once stays collapsed. */
const COLLAPSED_KEY = 'onboarding-demo-collapsed-sections';
function readCollapsed(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(COLLAPSED_KEY) ?? '[]') as string[];
  } catch {
    return [];
  }
}

/**
 * Card with a header. With `collapseKey`, the header toggles the body open and closed (open by default), and the
 * choice is remembered for the session under that key.
 */
export function SectionCard({ title, subtitle, actions, collapseKey, children }: { title?: string; subtitle?: string; actions?: ReactNode; collapseKey?: string; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => (collapseKey ? readCollapsed().includes(collapseKey) : false));
  const toggle = () => {
    if (!collapseKey) return;
    const next = !collapsed;
    setCollapsed(next);
    try {
      const keys = readCollapsed().filter((k) => k !== collapseKey);
      sessionStorage.setItem(COLLAPSED_KEY, JSON.stringify(next ? [...keys, collapseKey] : keys));
    } catch {
      /* storage unavailable: still toggles for this view */
    }
  };
  const heading = (
    <div>
      {title && <h2 className="text-base font-semibold text-slate-800">{title}</h2>}
      {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
    </div>
  );
  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {(title || actions) && (
        <div className={`px-5 py-3 flex items-center justify-between gap-3 ${collapsed ? '' : 'border-b border-gray-100'}`}>
          {collapseKey ? (
            <button type="button" onClick={toggle} aria-expanded={!collapsed} className="flex flex-1 items-center justify-between gap-3 text-left">
              {heading}
              <ChevronDown size={18} className={`shrink-0 text-gray-400 transition-transform ${collapsed ? '' : 'rotate-180'}`} aria-hidden />
            </button>
          ) : (
            heading
          )}
          {actions}
        </div>
      )}
      {!collapsed && <div className="p-5">{children}</div>}
    </section>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="py-12 text-center">
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'amber', children }: { tone?: 'amber' | 'red' | 'blue' | 'green'; children: ReactNode }) {
  const styles = { amber: 'bg-amber-50 border-amber-200 text-amber-900', red: 'bg-red-50 border-red-200 text-red-800', blue: 'bg-blue-50 border-blue-200 text-blue-900', green: 'bg-emerald-50 border-emerald-200 text-emerald-800' };
  return (
    <div role="status" className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${styles[tone]}`}>
      <AlertTriangle size={16} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-tight">{label}</span>
      <span className="text-sm font-semibold text-slate-700 leading-tight">{value || '—'}</span>
    </div>
  );
}

/** Right-hand slide-over (same shape as the Audit History reference). Escape and backdrop close it unless `locked`. */
export function Drawer({
  title,
  subtitle,
  onClose,
  children,
  footer,
  headerActions,
  width = 'max-w-md',
  locked = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  /** Buttons shown at the end of the content (not pinned to the bottom of the drawer). Primary action first. */
  footer?: ReactNode;
  /** Icon-only actions in the top right, before the close button. */
  headerActions?: ReactNode;
  width?: string;
  locked?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !locked && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, locked]);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-gray-500 bg-opacity-75" onClick={() => !locked && onClose()} />
      <div className={`relative flex h-full w-full ${width} flex-col bg-white shadow-xl`}>
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-1">
            {headerActions}
            <button type="button" onClick={onClose} disabled={locked} aria-label="Close" className="rounded-md p-1 text-gray-400 hover:text-gray-600 disabled:opacity-40">
              <X size={20} />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {children}
          {footer && <div className="mt-6 flex flex-wrap items-center gap-2">{footer}</div>}
        </div>
      </div>
    </div>
  );
}

/** Icon-only action for the top right of a screen or drawer. Same faint gray look as the Insights download icon. */
export function IconButton({ label, icon, onClick, disabled = false, disabledReason }: { label: string; icon: ReactNode; onClick: () => void; disabled?: boolean; disabledReason?: string }) {
  return (
    <span title={disabled && disabledReason ? disabledReason : label} className="inline-block">
      <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className="group flex items-center justify-center rounded-full px-3 py-1.5 transition-all hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40">
        <span className="text-gray-500 transition-colors group-hover:text-indigo-600">{icon}</span>
      </button>
    </span>
  );
}

/** Confirmation dialog with an optional required reason (Cancel, Return for correction). */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  reasonLabel,
  reasonRequired = false,
  afterReason,
  error,
  busy = false,
  onConfirm,
  onClose,
}: {
  title: string;
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  reasonLabel?: string;
  reasonRequired?: boolean;
  /** Extra content shown below the reason box (for example an option checkbox). */
  afterReason?: ReactNode;
  error?: string | null;
  busy?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const blocked = busy || (reasonRequired && !reason.trim());
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-gray-500 bg-opacity-75" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        <div className="mt-2 space-y-3 text-sm text-gray-600">{children}</div>
        {reasonLabel && (
          <label className="mt-4 block text-sm font-semibold text-gray-700">
            {reasonLabel}
            {reasonRequired && <span className="text-red-600"> *</span>}
            <textarea ref={ref} value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={`${inputCls} mt-1 font-normal`} />
          </label>
        )}
        {afterReason && <div className="mt-3 text-sm text-gray-600">{afterReason}</div>}
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>{cancelLabel}</button>
          <button type="button" className={destructive ? btnDanger : btnPrimary} disabled={blocked} onClick={() => onConfirm(reason)}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, active, onChange }: { tabs: Array<{ id: T; label: string; badge?: string }>; active: T; onChange: (id: T) => void }) {
  return (
    <div role="tablist" className="flex gap-1 border-b border-gray-200">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2 text-sm font-semibold border-b-2 -mb-px ${active === t.id ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
        >
          {t.label}
          {t.badge && <span className="ml-2 rounded-full bg-gray-100 px-1.5 text-xs text-gray-600">{t.badge}</span>}
        </button>
      ))}
    </div>
  );
}
