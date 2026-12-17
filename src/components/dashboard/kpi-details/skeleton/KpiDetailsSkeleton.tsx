import React, { useMemo } from 'react';
import { SKELETON_CONFIG, type KpiDetailsSkeletonVariant, type SkeletonTableConfig } from './skeletonConfig';
import { KpiSummaryCardsSkeleton } from './KpiSummaryCardsSkeleton';
import { KpiSummaryTextSkeleton } from './KpiSummaryTextSkeleton';
import { KpiSectionSkeleton } from './KpiSectionSkeleton';
import { KpiAboutMetricSkeleton } from './KpiAboutMetricSkeleton';

interface IKpiDetailsSkeletonProps {
  /** Layout variant (e.g., 'participation', 'multi-table') */
  variant: KpiDetailsSkeletonVariant;
  /** Optional section titles to render above each section */
  sectionTitles?: string[];
}

/**
 * @Component KpiDetailsSkeleton
 * Renders a skeleton loading state for KPI detail pages.
 *
 * Orchestrates all skeleton building blocks based on a layout variant.
 * Geometry is designed to match the loaded component structure exactly,
 * preventing layout shift when data arrives.
 *
 * Usage:
 * ```tsx
 * {isLoading ? (
 *   <KpiDetailsSkeleton variant="participation" sectionTitles={['Participation Overview']} />
 * ) : (
 *   <LunchParticipationDetails data={data} />
 * )}
 * ```
 */
export const KpiDetailsSkeleton: React.FC<IKpiDetailsSkeletonProps> = ({
  variant,
  sectionTitles,
}) => {
  const config = SKELETON_CONFIG[variant];

  const sections = useMemo(() => {
    return config.sections.map((section, i) => ({
      title: sectionTitles?.[i],
      ...section,
    }));
  }, [config.sections, sectionTitles]);

  return (
    <div className="space-y-6">
      {/* Overview Cards Section */}
      {config.cards > 0 && (
        <div className="space-y-3">
          <KpiSummaryCardsSkeleton cardCount={config.cards} />

          {/* Summary Text */}
          {config.summary && <KpiSummaryTextSkeleton lines={2} />}
        </div>
      )}

      {/* Content Sections */}
      {sections.map((section, i) => (
        <KpiSectionSkeleton
          key={i}
          title={section.title}
          contentType={section.type}
          tableConfig={
            section.type === 'table'
              ? {
                  rows: section.rows ?? 4,
                  columns: section.columns ?? 5,
                }
              : undefined
          }
          textConfig={
            section.type === 'text'
              ? { lines: 4 }
              : undefined
          }
        />
      ))}

      {/* About This Metric Section */}
      {config.aboutMetric && <KpiAboutMetricSkeleton lines={3} />}
    </div>
  );
};

KpiDetailsSkeleton.displayName = 'KpiDetailsSkeleton';
