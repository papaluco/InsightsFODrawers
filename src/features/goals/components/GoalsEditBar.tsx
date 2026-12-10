// Edit mode bar (NXT-78518 Clone, NXT-78519 Bulk Update; Phase 10 review). Shown inside the page, under the status
// pills, while Edit is on; it sticks to the top as the cards scroll. No footer action bar: the app doesn't use that
// pattern. Selection on the left; actions for the selection on the right; Clone all goals for the year under More.
import React from 'react';
import { ChevronDown, Copy, Layers } from 'lucide-react';
import { btnPrimary, btnSecondary, btnSm } from '../../onboarding/components/ui/styles';
import { InfoTip } from '../../performanceComparison/components/InfoTip';
import { ActionMenu } from './ActionMenu';

interface GoalsEditBarProps {
  selectedCount: number;
  /** Selected goals the current filters hide; they stay selected. */
  hiddenCount: number;
  bulkEligibleCount: number;
  /** Why each ineligible selected goal can't be updated, e.g. "Waste, Middle Sites (Completed goals can't be updated)". */
  ineligibleReasons: string[];
  visibleCount: number;
  /** "SY 2026–27", for "Clone all goals in SY 2026–27". */
  yearLabel: string;
  canCloneAll: boolean;
  onClone: () => void;
  onBulkUpdate: () => void;
  onCloneAll: () => void;
  onSelectAll: () => void;
  onClear: () => void;
}

const LINK =
  'rounded text-sm font-semibold text-indigo-600 hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50';

export const GoalsEditBar: React.FC<GoalsEditBarProps> = ({
  selectedCount,
  hiddenCount,
  bulkEligibleCount,
  ineligibleReasons,
  visibleCount,
  yearLabel,
  canCloneAll,
  onClone,
  onBulkUpdate,
  onCloneAll,
  onSelectAll,
  onClear,
}) => (
  // The outer strip is the page's own gray, so cards scrolling underneath never show around the bar's corners.
  <div className="sticky top-0 z-10 -my-2 bg-gray-50 py-2">
    <div
      role="region"
      aria-label="Edit goals"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 shadow-sm"
    >
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-700" aria-live="polite">
        <span>
          <span className="font-semibold">{selectedCount} selected</span>
          {hiddenCount > 0 && <span className="text-gray-500">, {hiddenCount} hidden by filters</span>}
          {selectedCount === 0 && <span className="text-gray-500"> · choose goals on the cards</span>}
        </span>
        <button type="button" onClick={onSelectAll} disabled={visibleCount === 0} className={LINK}>
          Select all
        </button>
        <button type="button" onClick={onClear} disabled={selectedCount === 0} className={LINK}>
          Clear
        </button>
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={onClone} disabled={selectedCount === 0} className={`${btnSecondary} ${btnSm}`}>
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {selectedCount > 0 ? `Clone ${selectedCount}` : 'Clone'}
        </button>
        <span className="inline-flex items-center gap-1.5">
          {/* Eligible: Draft, Scheduled or Active with a single-value target (§13). */}
          <button type="button" onClick={onBulkUpdate} disabled={bulkEligibleCount === 0} className={`${btnPrimary} ${btnSm}`}>
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Update targets
            {selectedCount > 0 && ` (${bulkEligibleCount} of ${selectedCount})`}
          </button>
          {ineligibleReasons.length > 0 && (
            <InfoTip align="end" label="Why some selected goals can't be updated" text={`Can't be updated: ${ineligibleReasons.join('; ')}.`} />
          )}
        </span>
        {canCloneAll && (
          <ActionMenu
            items={[
              {
                id: 'cloneAll' as const,
                label: `Clone all goals in ${yearLabel}`,
              },
            ]}
            onSelect={onCloneAll}
            label="More edit actions"
            trigger={
              <>
                More
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            }
            triggerClassName={`${btnSecondary} ${btnSm}`}
            menuWidth="w-64"
          />
        )}
      </div>
    </div>
  </div>
);
