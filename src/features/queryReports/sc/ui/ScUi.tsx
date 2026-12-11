// SchoolCafé UI kit (plan 2.3), built in Tailwind from docs/query-reports/reference/sc-custom-reports-*.png.
// Prompt 1 ships the pieces the shell needs; Prompt 2 adds fields, grid, drawers and the rest.

import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

/** SchoolCafé purple (header, primary buttons, active tabs). Same value as Tailwind `primary`. */
export const SC_PURPLE = '#665AD8';

const base =
  'inline-flex items-center justify-center gap-2 rounded px-4 py-2 text-[13px] font-semibold uppercase tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40';

export function ScButton({
  variant = 'primary',
  children,
  ...props
}: { variant?: 'primary' | 'outline' | 'text' } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles = {
    primary: 'bg-primary text-white shadow-sm hover:bg-primary-dark',
    outline: 'border border-primary bg-white text-primary hover:bg-primary/5',
    text: 'text-gray-800 hover:bg-gray-100',
  }[variant];
  return (
    <button type="button" className={`${base} ${styles}`} {...props}>
      {children}
    </button>
  );
}

export interface Crumb {
  label: string;
  to?: string;
}

/** Breadcrumb, page title and right-aligned actions (Custom Reports list header). */
export function ScPageHeader({ crumbs, title, actions }: { crumbs: Crumb[]; title: string; actions?: ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-4">
      <div>
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[15px] text-gray-700">
          {crumbs.map((c, i) => (
            <span key={c.label} className="flex items-center gap-2">
              {i > 0 && <ChevronRight size={14} className="text-gray-500" aria-hidden />}
              {c.to ? (
                <Link to={c.to} className="hover:text-primary">
                  {c.label}
                </Link>
              ) : (
                <span>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="mt-0.5 text-[24px] font-semibold text-gray-900">{title}</h1>
      </div>
      {actions && <div className="flex items-center gap-3 pt-3">{actions}</div>}
    </div>
  );
}

/** Uppercase tabs with a purple underline on a white card (Custom Reports tabs). */
export function ScTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="flex gap-1 rounded border border-gray-200 bg-white px-2">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            role="tab"
            aria-selected={isActive}
            type="button"
            onClick={() => onChange(t.id)}
            className={`-mb-px border-b-2 px-4 py-3 text-[14px] font-semibold uppercase tracking-wide transition-colors ${
              isActive ? 'border-primary text-primary' : 'border-transparent text-gray-700 hover:text-primary'
            }`}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

/** White card with the SchoolCafé border and radius. */
export function ScCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded border border-gray-200 bg-white ${className}`}>{children}</section>;
}

/** Placeholder content for routes built in a later prompt. */
export function ComingSoon({ prompt, title, children }: { prompt: number; title: string; children?: ReactNode }) {
  return (
    <ScCard className="p-10 text-center">
      <p className="text-[12px] font-semibold uppercase tracking-widest text-primary">Coming in Prompt {prompt}</p>
      <h2 className="mt-2 text-lg font-semibold text-gray-900">{title}</h2>
      {children && <div className="mx-auto mt-2 max-w-xl text-sm text-gray-600">{children}</div>}
    </ScCard>
  );
}
