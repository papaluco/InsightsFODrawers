// Row action menu: every action is always listed; those that do not apply are disabled with the reason
// as a tooltip and visible text (UI-01 "disabled with a reason", accessible without hover).
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, CheckCircle2, Database, History, ListChecks, Lock, MoreHorizontal, Settings2, type LucideIcon } from 'lucide-react';

/** The leading icon for each row action, muted gray like the Reports action menu. */
const ICONS: Record<string, LucideIcon> = {
  checklist: ListChecks,
  fulfillment: Settings2,
  dx: Database,
  audit: History,
  complete: CheckCircle2,
  close: Lock,
  cancel: Ban,
};

export interface MenuAction {
  key: string;
  label: string;
  onSelect: () => void;
  disabledReason?: string;
  danger?: boolean;
}

export function RowMenu({ actions, label }: { actions: MenuAction[]; label: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  const toggle = () => {
    if (!open && btn.current) {
      const r = btn.current.getBoundingClientRect();
      const menuHeight = actions.length * 40 + 8;
      const top = r.bottom + menuHeight > window.innerHeight ? Math.max(8, r.top - menuHeight) : r.bottom + 4;
      setPos({ top, right: window.innerWidth - r.right });
    }
    setOpen((o) => !o);
  };

  return (
    <>
      <button ref={btn} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${label}`} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100">
        <MoreHorizontal size={18} />
      </button>
      {/* Rendered into <body>: the Actions column is sticky, and a sticky cell traps its children in its own
          layer, so the pinned cells of the rows below would paint over the menu. */}
      {open && pos && createPortal(
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div role="menu" style={{ top: pos.top, right: pos.right }} className="fixed z-50 w-72 rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
            {actions.map((a) => {
              const Icon = ICONS[a.key];
              return (
              <button
                key={a.key}
                role="menuitem"
                disabled={!!a.disabledReason}
                title={a.disabledReason}
                onClick={() => {
                  setOpen(false);
                  a.onSelect();
                }}
                className={`flex w-full items-start gap-3 px-3 py-2 text-left text-sm disabled:cursor-not-allowed ${a.disabledReason ? 'text-gray-400' : a.danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-800 hover:bg-gray-50'}`}
              >
                {Icon && <Icon size={16} className={`mt-0.5 shrink-0 ${a.disabledReason ? 'text-gray-300' : a.danger ? 'text-red-400' : 'text-gray-400'}`} />}
                <span className="min-w-0">
                  {a.label}
                  {a.disabledReason && <span className="block text-[11px] font-normal text-gray-400">{a.disabledReason}</span>}
                </span>
              </button>
              );
            })}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
