import React from 'react';
import { useStore } from '../../../store/useStore';

interface SchoolPerformanceSkeletonProps {
  columnCount?: number;
  rowCount?: number;
}

export const SchoolPerformanceSkeleton: React.FC<SchoolPerformanceSkeletonProps> = ({
  columnCount = 6,
  rowCount = 8,
}) => {
  const { darkMode } = useStore();

  return (
    <div className={`rounded-lg overflow-hidden shadow-sm border ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}>
      {/* Header */}
      <div className={`${darkMode ? 'bg-gray-700' : 'bg-gray-50'} px-5 py-3 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
        <div className="flex gap-4">
          {Array.from({ length: columnCount }).map((_, idx) => (
            <div
              key={idx}
              className={`h-4 rounded animate-pulse ${
                darkMode ? 'bg-gray-600' : 'bg-gray-300'
              }`}
              style={{ width: idx === 0 ? '120px' : '100px' }}
            />
          ))}
        </div>
      </div>

      {/* Rows */}
      <div className="divide-y" style={{ maxHeight: 'calc(100vh - 400px)', overflowY: 'auto' }}>
        {Array.from({ length: rowCount }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className={`px-5 py-4 flex gap-4 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'}`}
          >
            {Array.from({ length: columnCount }).map((_, colIdx) => (
              <div
                key={colIdx}
                className={`h-4 rounded animate-pulse ${
                  darkMode ? 'bg-gray-600' : 'bg-gray-200'
                }`}
                style={{ width: colIdx === 0 ? '120px' : '100px', flex: colIdx === 0 ? '0 0 auto' : 1 }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};
