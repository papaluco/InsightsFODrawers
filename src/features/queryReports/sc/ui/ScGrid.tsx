// SchoolCafé grid pieces (sc-custom-reports-list.png): white card, bold header row with a sort arrow, 60px rows,
// YES (green) / NO (orange) badges, purple star, pencil and ⋮ actions, a paging footer.

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, Star } from 'lucide-react';

export function ScBadge({ tone, children }: { tone: 'yes' | 'no' | 'info' | 'warn' | 'danger'; children: ReactNode }) {
  const cls = {
    yes: 'bg-[#5FE3A1] text-gray-900',
    no: 'bg-[#FFA27A] text-gray-900',
    info: 'bg-primary/10 text-primary',
    warn: 'bg-amber-100 text-amber-900',
    danger: 'bg-red-100 text-red-800',
  }[tone];
  return <span className={`inline-block rounded px-2 py-0.5 text-[12px] font-bold uppercase tracking-wide ${cls}`}>{children}</span>;
}

export function ScYesNo({ yes }: { yes: boolean }) {
  return <ScBadge tone={yes ? 'yes' : 'no'}>{yes ? 'Yes' : 'No'}</ScBadge>;
}

export function ScTh({
  children,
  sortKey,
  sort,
  onSort,
  className = '',
}: {
  children?: ReactNode;
  sortKey?: string;
  sort?: { key: string; dir: 'asc' | 'desc' };
  onSort?: (key: string) => void;
  className?: string;
}) {
  const active = sortKey && sort?.key === sortKey;
  return (
    <th
      scope="col"
      aria-sort={active ? (sort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
      className={`border-b border-gray-200 px-4 py-4 text-left text-[14px] font-bold text-gray-800 ${className}`}
    >
      {sortKey && onSort ? (
        <button type="button" onClick={() => onSort(sortKey)} className="flex items-center gap-1 font-bold hover:text-primary">
          {children}
          {active && (sort!.dir === 'asc' ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

export const scTd = 'border-b border-gray-200 px-4 py-4 text-[14px] text-gray-900 align-middle';

export function ScStar({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label} className="rounded p-1 text-primary hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
      <Star size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}

export function ScPager({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-end gap-6 px-4 py-3 text-[13px] text-gray-700">
      <label className="flex items-center gap-2">
        Rows per page
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))} className="rounded border border-gray-300 bg-white px-1.5 py-1">
          {[10, 25, 50, 100].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <span>
        {from}–{to} of {total}
      </span>
      <div className="flex gap-1">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page" className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-30">
          ‹
        </button>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page" className="rounded px-2 py-1 hover:bg-gray-100 disabled:opacity-30">
          ›
        </button>
      </div>
    </div>
  );
}
