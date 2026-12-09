// Selection bar for Clone (NXT-78518) and Bulk Update (NXT-78519). Shown at the bottom of the page in selection mode.
import React from 'react';
import { btnPrimary, btnSecondary, btnSm } from '../../onboarding/components/ui/styles';
import { InfoTip } from '../../performanceComparison/components/InfoTip';

interface GoalsSelectionBarProps {
  selectedCount: number;
  /** Selected goals the current filters hide; they stay selected. */
  hiddenCount: number;
  bulkEligibleCount: number;
  /** Why each ineligible selected goal can't be bulk updated, e.g. "Waste, Middle Sites: Achieved goals can't be updated". */
  ineligibleReasons: string[];
  visibleCount: number;
  onClone: () => void;
  onBulkUpdate: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onDone: () => void;
}

export const GoalsSelectionBar: React.FC<GoalsSelectionBarProps> = ({
  selectedCount,
  hiddenCount,
  bulkEligibleCount,
  ineligibleReasons,
  visibleCount,
  onClone,
  onBulkUpdate,
  onSelectAll,
  onClear,
  onDone,
}) => (
  <div role="region" aria-label="Selected goals" className="shrink-0 border-t border-gray-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
    <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-gray-700" aria-live="polite">
        <span className="font-semibold">{selectedCount} selected</span>
        {hiddenCount > 0 && <span className="text-gray-500">, {hiddenCount} hidden by filters</span>}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onClone} disabled={selectedCount === 0} className={`${btnSecondary} ${btnSm}`}>
          Clone
        </button>
        <span className="inline-flex items-center gap-1.5">
          {/* Eligible: Draft, Scheduled or Active, and not a range target (§13). */}
          <button type="button" onClick={onBulkUpdate} disabled={bulkEligibleCount === 0} className={`${btnSecondary} ${btnSm}`}>
            Bulk Update{selectedCount > 0 && ` (${bulkEligibleCount} of ${selectedCount} eligible)`}
          </button>
          {ineligibleReasons.length > 0 && (
            <InfoTip placement="above" label="Why some selected goals aren't eligible for Bulk Update" text={`Not eligible: ${ineligibleReasons.join('; ')}.`} />
          )}
        </span>
        <span className="mx-1 h-5 w-px bg-gray-200" aria-hidden="true" />
        <button type="button" onClick={onSelectAll} disabled={visibleCount === 0} className={`${btnSecondary} ${btnSm}`}>
          Select all
        </button>
        <button type="button" onClick={onClear} disabled={selectedCount === 0} className={`${btnSecondary} ${btnSm}`}>
          Clear
        </button>
        <button type="button" onClick={onDone} className={`${btnPrimary} ${btnSm}`}>
          Done
        </button>
      </div>
    </div>
  </div>
);
