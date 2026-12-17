import React from 'react';
import { LoadingSkeleton } from '../../../common/LoadingStates';

interface IKpiSummaryTextSkeletonProps {
  /** Number of text lines to render (typically 2-3) */
  lines?: number;
}

/**
 * @Component KpiSummaryTextSkeleton
 * Skeleton for the summary text below the overview cards.
 * Renders multiple lines with varied widths to simulate text wrapping.
 */
export const KpiSummaryTextSkeleton: React.FC<IKpiSummaryTextSkeletonProps> = ({
  lines = 2,
}) => {
  const lineWidths = ['w-full', 'w-5/6', 'w-4/5'];

  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <LoadingSkeleton
          key={i}
          className={`h-4 ${lineWidths[i % lineWidths.length]}`}
          count={1}
        />
      ))}
    </div>
  );
};

KpiSummaryTextSkeleton.displayName = 'KpiSummaryTextSkeleton';
