import React from 'react';
import { useStore } from '../../store/useStore';
import { Bot } from 'lucide-react';

export const SchoolieInsightsSkeleton: React.FC = () => {
  const { darkMode } = useStore();

  const bgColor = darkMode ? 'bg-gray-700' : 'bg-gray-200';
  const cardBgColor = darkMode ? 'bg-gray-800' : 'bg-white';
  const borderColor = darkMode ? 'border-gray-700' : 'border-indigo-100';

  // Varied skeleton widths for natural-looking lines
  const widths = ['w-full', 'w-11/12', 'w-10/12', 'w-9/12'];

  return (
    <div className="px-4 py-6 sm:px-6 space-y-6">
      {/* Welcome message skeleton */}
      <div className="flex items-start space-x-3">
        <Bot className={`w-5 h-5 mt-0.5 flex-shrink-0 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
        <div className="flex-1 space-y-2">
          <div className={`h-4 ${bgColor} rounded animate-pulse w-3/4`} />
        </div>
      </div>

      {/* Assessment card skeleton */}
      <div className={`${cardBgColor} rounded-lg border ${borderColor} p-6 space-y-4`}>
        {/* Assessment heading */}
        <div className={`h-6 ${bgColor} rounded animate-pulse w-32`} />

        {/* Description paragraph - 4 lines with varied widths */}
        <div className="space-y-2">
          {widths.map((width, idx) => (
            <div
              key={`desc-${idx}`}
              className={`h-4 ${bgColor} rounded animate-pulse ${width}`}
            />
          ))}
        </div>

        {/* Spacing between sections */}
        <div className="pt-2" />

        {/* What Went Well heading */}
        <div className={`h-6 ${bgColor} rounded animate-pulse w-40`} />

        {/* KPI list - 12 skeleton items with varied widths */}
        <div className="space-y-3 pt-2">
          {Array.from({ length: 12 }).map((_, idx) => {
            // Vary bullet and text widths across rows for natural appearance
            const bulletWidth = idx % 3 === 0 ? 'w-2/3' : idx % 3 === 1 ? 'w-3/4' : 'w-5/6';
            const nameWidth = idx % 4 === 0 ? 'w-32' : idx % 4 === 1 ? 'w-40' : idx % 4 === 2 ? 'w-36' : 'w-44';

            return (
              <div key={`kpi-${idx}`} className="flex items-start space-x-3">
                {/* Bullet */}
                <div className={`w-1.5 h-1.5 ${bgColor} rounded-full flex-shrink-0 mt-2`} />

                {/* KPI name and description */}
                <div className="flex-1 space-y-1">
                  <div className={`h-4 ${bgColor} rounded animate-pulse ${nameWidth}`} />
                  <div className={`h-3.5 ${bgColor} rounded animate-pulse ${bulletWidth}`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
