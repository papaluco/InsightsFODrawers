import React from 'react';
import { useStore } from '../../../../store/useStore';
import { LoadingSkeleton } from '../../../common/LoadingStates';

interface IKpiSummaryCardSkeletonProps {
  /** Extra classes on the card wrapper */
  className?: string;
}

/**
 * @Component KpiSummaryCardSkeleton
 * Skeleton for a single summary card (e.g., Actual, Benchmark, Difference).
 * Matches the height and layout of KpiSummaryCard.
 */
export const KpiSummaryCardSkeleton: React.FC<IKpiSummaryCardSkeletonProps> = ({
  className = '',
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const cardBg = darkMode
    ? 'bg-gray-800 border-gray-700'
    : 'bg-gray-50 border-gray-300';

  return (
    <div
      className={`flex flex-col justify-start border rounded-lg p-3 text-center ${cardBg} ${className}`}
    >
      {/* Title skeleton */}
      <div className="mb-0.5">
        <LoadingSkeleton className="h-3 w-16 mx-auto" count={1} />
      </div>

      {/* Value skeleton (larger) */}
      <div className="my-1">
        <LoadingSkeleton className="h-6 w-24 mx-auto" count={1} />
      </div>

      {/* Optional sub-value skeleton */}
      <div className="mt-0.5">
        <LoadingSkeleton className="h-2 w-16 mx-auto" count={1} />
      </div>
    </div>
  );
};

KpiSummaryCardSkeleton.displayName = 'KpiSummaryCardSkeleton';
