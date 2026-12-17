import React from 'react';
import { useStore } from '../../store/useStore';
import { TableColumn } from '../../types';

interface BenchmarkConfigurationSkeletonProps {
  columns: TableColumn[];
}

const SKELETON_ROW_COUNT = 10;

export const BenchmarkConfigurationSkeleton: React.FC<BenchmarkConfigurationSkeletonProps> = ({
  columns,
}) => {
  const { darkMode } = useStore();

  const bgColor = darkMode ? 'bg-gray-700' : 'bg-gray-200';
  const inputBgColor = darkMode ? 'bg-gray-600' : 'bg-gray-100';
  const borderColor = darkMode ? 'border-gray-700' : 'border-gray-200';
  const headerBgColor = darkMode ? 'bg-gray-700' : 'bg-gray-50';
  const tableBodyBgColor = darkMode ? 'bg-gray-800' : 'bg-white';

  return (
    <div className={`${tableBodyBgColor} rounded-lg shadow-sm border ${borderColor} overflow-hidden`}>
      {/* Wrapper with scrolling - matches DataTable structure */}
      <div className="overflow-auto max-h-[70vh] relative">
        <table className="w-full">
          {/* Header - matches TableHeader exactly */}
          <thead className={`${headerBgColor} border-b ${borderColor} sticky top-0 z-10`}>
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column.key}
                  className={`px-6 py-3 whitespace-pre-line ${
                    index === 0
                      ? `text-xs font-semibold text-gray-600 uppercase w-64 sticky left-0 ${headerBgColor} z-20 border-r ${borderColor}`
                      : 'text-base font-bold text-gray-600 min-w-[120px]'
                  }`}
                >
                  {index !== 0 && (
                    <div className="flex flex-col items-center justify-center gap-1">
                      {/* First line - metric name */}
                      <div className={`h-4 ${bgColor} rounded animate-pulse`} style={{ width: '70px' }} />
                      {/* Second line - unit symbol */}
                      <div className={`h-3 ${bgColor} rounded animate-pulse`} style={{ width: '40px' }} />
                    </div>
                  )}
                </th>
              ))}
            </tr>
          </thead>

          {/* Body - matches DataTable structure */}
          <tbody className={`${tableBodyBgColor} divide-y ${borderColor}`}>
            {Array.from({ length: SKELETON_ROW_COUNT }).map((_, rowIdx) => (
              <tr key={rowIdx} className={`hover:${darkMode ? 'bg-gray-700' : 'bg-gray-50'} transition-colors`}>
                {columns.map((column, colIdx) => {
                  if (colIdx === 0) {
                    // School name column - matches SchoolRow exactly
                    return (
                      <td
                        key={column.key}
                        className={`px-6 py-4 sticky left-0 ${tableBodyBgColor} z-10 border-r ${borderColor}`}
                      >
                        <div className="flex items-center space-x-3">
                          {/* Icon placeholder - matches Building2 w-4 h-4 */}
                          <div className={`w-4 h-4 ${bgColor} rounded animate-pulse flex-shrink-0`} />
                          {/* School name placeholder - single line to match display */}
                          <span className={`text-sm font-medium ${bgColor} rounded animate-pulse inline-block`} style={{ width: '100px', height: '16px' }} />
                        </div>
                      </td>
                    );
                  }

                  // Data column - matches EditableCell structure exactly
                  return (
                    <td key={column.key} className="px-4 py-4 text-center min-w-[120px]">
                      <div className="flex items-center justify-center space-x-2">
                        {/* Input field skeleton - w-16 with border */}
                        <div
                          className={`w-16 border ${borderColor} rounded ${inputBgColor} animate-pulse`}
                          style={{
                            height: '32px',
                            minWidth: '64px',
                          }}
                        />
                        {/* Previous year value placeholder */}
                        <span className={`text-xs min-w-[24px] ${bgColor} rounded animate-pulse inline-block`} style={{ height: '14px', width: '24px' }} />
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
