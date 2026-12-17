import React from 'react';
import { useStore } from '../../store/useStore';

const SKELETON_ROW_COUNT = 10;

export const BenchmarkHistorySkeleton: React.FC = () => {
  const { darkMode } = useStore();

  const bgColor = darkMode ? 'bg-gray-700' : 'bg-gray-200';
  const rowBgColor = darkMode ? 'bg-gray-800' : 'bg-gray-50';
  const borderColor = darkMode ? 'border-gray-700' : 'border-gray-200';

  return (
    <div className="space-y-4">
      {Array.from({ length: SKELETON_ROW_COUNT }).map((_, rowIdx) => (
        <div key={rowIdx} className={`${rowBgColor} rounded-lg p-1 border ${borderColor}`}>
          {/* History Row Header - matches HistoryRow structure */}
          <div className="flex items-center space-x-2">
            {/* Chevron button skeleton */}
            <div className="p-1">
              <div className={`w-4 h-4 ${bgColor} rounded animate-pulse`} />
            </div>

            {/* User section - matches the flex layout in HistoryRow */}
            <div className="flex items-center space-x-1 pl-1 flex-1">
              {/* User icon skeleton - circular */}
              <div className={`w-3 h-3 rounded-full ${bgColor} animate-pulse flex-shrink-0`} />

              {/* User name and date container */}
              <div className="flex items-center space-x-2 flex-1">
                {/* User name skeleton */}
                <span className={`text-xs ${bgColor} rounded animate-pulse inline-block h-3`} style={{ width: '80px' }} />

                {/* Separator dot skeleton */}
                <span className={`text-gray-400 mx-1 font-bold`}>•</span>

                {/* Date/time skeleton - wider than user name */}
                <span className={`text-xs ${bgColor} rounded animate-pulse inline-block h-3`} style={{ width: '140px' }} />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
