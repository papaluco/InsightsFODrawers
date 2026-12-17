import React from 'react';
import { useStore } from '../../../../store/useStore';
import { KpiTableRowSkeleton } from './KpiTableRowSkeleton';

interface IKpiTableSkeletonProps {
  rows: number;
  columns: number;
  /** Optional header labels to show real text headers */
  headerLabels?: string[];
}

/**
 * @Component KpiTableSkeleton
 * Renders a skeleton table with the specified number of rows and columns.
 * Matches the loaded table's border, header background, and row heights.
 */
export const KpiTableSkeleton: React.FC<IKpiTableSkeletonProps> = ({
  rows,
  columns,
  headerLabels,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const border = darkMode ? 'border-gray-700' : 'border-gray-200';
  const headerBg = darkMode ? 'bg-gray-800' : 'bg-gray-100';
  const rowHover = darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50';
  const textMuted = darkMode ? 'text-gray-400' : 'text-gray-500';
  const divide = darkMode ? 'divide-gray-700' : 'divide-gray-200';

  return (
    <div className={`rounded-lg overflow-hidden border ${border}`}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-full">
          <thead className={headerBg}>
            <tr>
              {Array.from({ length: columns }).map((_, i) => (
                <th
                  key={i}
                  className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap text-left ${textMuted}`}
                >
                  {headerLabels?.[i] ?? ''}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={`divide-y ${divide}`}>
            {Array.from({ length: rows }).map((_, i) => (
              <KpiTableRowSkeleton
                key={i}
                columns={columns}
                className={rowHover}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

KpiTableSkeleton.displayName = 'KpiTableSkeleton';
