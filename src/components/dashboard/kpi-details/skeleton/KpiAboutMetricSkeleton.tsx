import React from 'react';
import { useStore } from '../../../../store/useStore';
import { LoadingSkeleton } from '../../../common/LoadingStates';

interface IKpiAboutMetricSkeletonProps {
  /** Number of text lines in the about section (typically 3-4) */
  lines?: number;
}

/**
 * @Component KpiAboutMetricSkeleton
 * Skeleton for the "About This Metric" informational section.
 * Renders as a bordered box with description text skeleton inside.
 */
export const KpiAboutMetricSkeleton: React.FC<IKpiAboutMetricSkeletonProps> = ({
  lines = 3,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const sectionHeadingColor = darkMode ? 'text-gray-200' : 'text-gray-700';

  return (
    <div className="space-y-3">
      <h3 className={`text-base font-semibold ${sectionHeadingColor}`}>
        About This Metric
      </h3>

      <div className={`rounded-lg overflow-hidden border p-4 ${border}`}>
        <div className="space-y-2">
          {Array.from({ length: lines }).map((_, i) => {
            const widths = ['w-full', 'w-5/6', 'w-4/5'];
            return (
              <LoadingSkeleton
                key={i}
                className={`h-4 ${widths[i % widths.length]}`}
                count={1}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

KpiAboutMetricSkeleton.displayName = 'KpiAboutMetricSkeleton';
