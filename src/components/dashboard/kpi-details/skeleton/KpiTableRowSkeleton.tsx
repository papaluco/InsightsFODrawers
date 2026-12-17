import React from 'react';
import { LoadingSkeleton } from '../../../common/LoadingStates';

interface IKpiTableRowSkeletonProps {
  columns: number;
  /** Additional class for the row */
  className?: string;
}

/**
 * @Component KpiTableRowSkeleton
 * Renders a skeleton row for a table with the specified number of columns.
 * Matches the height and layout of a real table row.
 */
export const KpiTableRowSkeleton: React.FC<IKpiTableRowSkeletonProps> = ({
  columns,
  className = '',
}) => {
  return (
    <tr className={className}>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <LoadingSkeleton className="h-4 w-full" count={1} />
        </td>
      ))}
    </tr>
  );
};

KpiTableRowSkeleton.displayName = 'KpiTableRowSkeleton';
