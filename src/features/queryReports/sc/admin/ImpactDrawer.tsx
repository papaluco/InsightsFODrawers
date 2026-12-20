// A3. Impact check drawer (brief): opens before saving a change that could break or expose something. Shows "Used by 14 reports,
// 3 schedules, 2 templates" with the list and the effect on each. Confirm applies the change and notifies the affected owners; Cancel
// drops it.

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { Effect, ImpactReport } from '../../engine/impact';
import { EFFECT_TEXT, type ImpactSummary } from '../../engine/impact';
import { ScButton } from '../ui/ScUi';
import { ScDrawer } from '../ui/ScDrawer';
import { ScBadge } from '../ui/ScGrid';

interface Props {
  title: string;
  /** What is about to change, in words ("Notes will be Blocked"). */
  change: string;
  summary: ImpactSummary;
  list: ImpactReport[];
  onConfirm: () => Promise<void>;
  onCancel: () => void;
  /** Turns "DE_Vendor.Description" into the friendly name with the raw name in brackets. */
  refLabel?: (raw: string) => string;
}

const TONE: Record<Effect, 'danger' | 'warn' | 'info'> = { Breaks: 'danger', 'Needs attention': 'warn', 'No effect': 'info' };

export function ImpactDrawer({ title, change, summary, list, onConfirm, onCancel, refLabel = (r) => r }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try { await onConfirm(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <ScDrawer
      title={title}
      subtitle="Impact check"
      onClose={onCancel}
      locked={busy}
      width="max-w-[620px]"
      footer={<>
        <ScButton variant="outline" onClick={onCancel} disabled={busy}>Cancel</ScButton>
        <ScButton onClick={() => void confirm()} disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" aria-hidden />} Confirm and notify owners</ScButton>
      </>}
    >
      <p className="text-[15px] text-gray-900">{change}</p>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-[16px] font-semibold text-gray-900">
        {summary.text} <ScBadge tone={TONE[summary.effect]}>{summary.effect === 'Breaks' ? 'Will break' : summary.effect}</ScBadge>
      </p>
      <p className="mt-1 text-[13px] text-gray-600">Confirm applies the change on the next run and tells each owner. Cancel keeps things as they are.</p>
      {error && <p role="alert" className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}
      {list.length === 0 ? (
        <p className="mt-6 text-[14px] text-gray-700">No saved report, schedule or template uses this, so nothing is affected.</p>
      ) : (
        <ul className="mt-5 divide-y divide-gray-200 rounded border border-gray-200">
          {list.map((r) => (
            <li key={r.id} className="px-4 py-3">
              <p className="flex flex-wrap items-center justify-between gap-2 text-[14px] font-semibold text-gray-900">
                <span>{r.name} <span className="font-normal text-gray-600">· {r.kind}</span></span>
                <span className="flex gap-1.5">{r.scheduled && <ScBadge tone="info">Scheduled</ScBadge>}{r.distributed && <ScBadge tone="info">Distributed</ScBadge>}</span>
              </p>
              <p className="text-[13px] text-gray-700">{EFFECT_TEXT[summary.effect](r.uses.map(refLabel).join(', ') || 'what changed')}</p>
              <p className="text-[12px] text-gray-600">Owner: {r.ownerName ?? 'Unknown'}</p>
            </li>
          ))}
        </ul>
      )}
    </ScDrawer>
  );
}
