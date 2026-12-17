import React from 'react';
import { useStore } from '../../../store/useStore';
import { KpiCardSkeleton } from '../kpi-cards/KpiCardSkeleton';

/**
 * Skeleton grid for DashboardKpiCards during lazy component load.
 * Displays a grid of KPI card skeletons matching the expected layout (4 columns on large screens).
 * This ensures users see KPI skeletons immediately while the DashboardKpiCards chunk is loading,
 * rather than a circular spinner.
 */
export const DashboardKpiCardsSkeleton: React.FC = () => {
  const { darkMode } = useStore();

  // Show 4 skeleton cards by default (matching lg:grid-cols-4 layout)
  // Represents a reasonable default number of KPIs expected on the dashboard
  
  const skeletonTitles = [
    'KPI 1', 'KPI 2', 'KPI 3', 'KPI 4',
    'KPI 5', 'KPI 6', 'KPI 7', 'KPI 8',
    'KPI 9', 'KPI 10', 'KPI 11', 'KPI 12'
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {skeletonTitles.map((title, index) => (
        <KpiCardSkeleton
          key={`kpi-skeleton-${index}`}
          title={title}
          darkMode={darkMode}
        />
      ))}
    </div>
  );
};
