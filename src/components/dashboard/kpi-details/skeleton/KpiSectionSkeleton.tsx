import React from 'react';
import { useStore } from '../../../../store/useStore';
import { LoadingSkeleton } from '../../../common/LoadingStates';
import { KpiTableSkeleton } from './KpiTableSkeleton';

interface IKpiSectionSkeletonProps {
  /** Section title text (rendered as real text, not skeleton) */
  title?: string;
  /** Type of content in this section */
  contentType: 'table' | 'text';
  /** Config for table content */
  tableConfig?: {
    rows: number;
    columns: number;
  };
  /** Config for text content */
  textConfig?: {
    lines: number;
  };
}

/**
 * @Component KpiSectionSkeleton
 * Skeleton for a single section with title + content (table or text).
 * Mirrors the structure of a loaded KPI section.
 */
export const KpiSectionSkeleton: React.FC<IKpiSectionSkeletonProps> = ({
  title,
  contentType,
  tableConfig,
  textConfig = { lines: 4 },
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const sectionHeadingColor = darkMode ? 'text-gray-200' : 'text-gray-700';

  return (
    <div className="space-y-3">
      {title && (
        <h3 className={`text-base font-semibold ${sectionHeadingColor}`}>
          {title}
        </h3>
      )}

      {contentType === 'table' && tableConfig && (
        <KpiTableSkeleton rows={tableConfig.rows} columns={tableConfig.columns} />
      )}

      {contentType === 'text' && textConfig && (
        <div className="space-y-2">
          {Array.from({ length: textConfig.lines }).map((_, i) => {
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
      )}
    </div>
  );
};

KpiSectionSkeleton.displayName = 'KpiSectionSkeleton';
