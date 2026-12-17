import React from 'react';

interface KpiCardSkeletonProps {
  title: string;
  darkMode?: boolean;
}

/**
 * Generic KPI card skeleton/placeholder shown while data is loading.
 * Used during selective refresh to indicate a KPI's data is being fetched.
 */
export const KpiCardSkeleton: React.FC<KpiCardSkeletonProps> = ({ title, darkMode = false }) => {
  const bgColor = darkMode ? 'bg-gray-800' : 'bg-gray-200';
  const cardBg = darkMode ? 'bg-gray-900' : 'bg-white';
  const borderColor = darkMode ? 'border-gray-700' : 'border-gray-200';

  return (
    <div className={`${cardBg} rounded-lg border ${borderColor} p-6 shadow-sm`}>
      {/* Title placeholder */}
      <div className={`${bgColor} h-4 w-24 rounded mb-4 animate-pulse`} />

      {/* Large value placeholder */}
      <div className={`${bgColor} h-10 w-20 rounded mb-4 animate-pulse`} />

      {/* Subtitle placeholder */}
      <div className={`${bgColor} h-3 w-32 rounded mb-3 animate-pulse`} />

      {/* Trend/status placeholder */}
      <div className={`${bgColor} h-3 w-16 rounded animate-pulse`} />
    </div>
  );
};
