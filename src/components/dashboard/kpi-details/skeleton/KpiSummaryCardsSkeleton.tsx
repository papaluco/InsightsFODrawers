import React from 'react';
import { useStore } from '../../../../store/useStore';
import { KpiSummaryCardSkeleton } from './KpiSummaryCardSkeleton';

interface IKpiSummaryCardsSkeletonProps {
  /** Number of cards to render (typically 3) */
  cardCount?: number;
}

/**
 * @Component KpiSummaryCardsSkeleton
 * Skeleton for the overview cards row (Actual vs Benchmark = Difference).
 * Mirrors KpiOverviewPanel's 3-card layout with separators.
 */
export const KpiSummaryCardsSkeleton: React.FC<IKpiSummaryCardsSkeletonProps> = ({
  cardCount = 3,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const separatorColor = darkMode ? 'text-gray-500' : 'text-gray-400';

  return (
    <div className="flex flex-wrap items-stretch gap-x-3 gap-y-3">
      {Array.from({ length: cardCount }).map((_, i) => (
        <React.Fragment key={i}>
          <KpiSummaryCardSkeleton className="flex-1 min-w-[140px]" />
          {i < cardCount - 1 && (
            <span className={`self-center text-sm font-bold ${separatorColor}`}>
              {i === 0 ? 'vs' : '='}
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

KpiSummaryCardsSkeleton.displayName = 'KpiSummaryCardsSkeleton';
