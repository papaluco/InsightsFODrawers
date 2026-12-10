// NXT-78520 Cancel Goal (BRD §8.4): confirmation naming the goal, what cancelling does, and an optional reason.
// Styled like the shared ConfirmDialog, with a quoted statement and a reason counter it doesn't offer.
import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRestoreFocus } from '../layerFocus';
import { btnDanger, btnSecondary, inputCls } from '../../../onboarding/components/ui/styles';
import { CANCEL_CONSEQUENCES, CANCEL_REASON_MAX } from '../../actions/goalCancel';
import type { Goal } from '../../types';
import { buildGoalStatement } from '../../ui/goalStatement';

interface CancelGoalDialogProps {
  goal: Goal;
  /** Saving: both buttons are disabled so the goal can't be cancelled twice. */
  busy: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}

export const CancelGoalDialog: React.FC<CancelGoalDialogProps> = ({ goal, busy, onConfirm, onClose }) => {
  // First, so it records the element that opened this layer before the layer moves focus (Phase 10).
  useRestoreFocus();
  const [reason, setReason] = useState('');
  const titleId = useId();
  const reasonId = useId();
  const keepRef = useRef<HTMLButtonElement>(null);

  // Focus the safe choice first.
  useEffect(() => keepRef.current?.focus(), []);

  // Escape dismisses only this dialog: caught in the capture phase, before the drawer and the Goals page see it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      e.stopPropagation();
      if (!busy) onClose();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [busy, onClose]);

  return createPortal(
    // Portaled to the body: the Goals overlay (z-50) is its own stacking context, so the dialog must sit outside it
    // to cover the details drawer (z-[55]).
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 bg-gray-500 bg-opacity-75" onClick={() => !busy && onClose()} />
      <div className="relative w-full max-w-md rounded-xl bg-white p-5 shadow-xl">
        <h2 id={titleId} className="text-lg font-bold text-gray-900">
          Cancel this goal?
        </h2>
        <blockquote className="mt-3 rounded-lg border-l-4 border-gray-300 bg-gray-50 px-3 py-2 text-sm text-gray-800">{buildGoalStatement(goal.definition)}</blockquote>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-600">
          {CANCEL_CONSEQUENCES.map(c => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <label htmlFor={reasonId} className="mt-4 block text-sm font-semibold text-gray-700">
          Reason <span className="font-normal text-gray-500">(optional)</span>
        </label>
        <textarea
          id={reasonId}
          value={reason}
          maxLength={CANCEL_REASON_MAX}
          onChange={e => setReason(e.target.value)}
          rows={3}
          disabled={busy}
          className={`${inputCls} mt-1`}
          placeholder="For example: the program was paused at these sites."
        />
        <p className="mt-1 text-right text-xs text-gray-500">
          {reason.length}/{CANCEL_REASON_MAX}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button ref={keepRef} type="button" className={btnSecondary} onClick={onClose} disabled={busy}>
            Keep goal
          </button>
          <button type="button" className={btnDanger} onClick={() => onConfirm(reason)} disabled={busy}>
            {busy ? 'Cancelling…' : 'Cancel goal'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};
