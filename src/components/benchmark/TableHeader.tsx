import React from 'react';
import { TableColumn } from '../../types';

interface TableHeaderProps {
  columns: TableColumn[];
}

export const TableHeader: React.FC<TableHeaderProps> = ({ columns }) => {
  return (
    <thead className="bg-gray-50 dark:bg-gray-700 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10">
      <tr>
        {columns.map((column, index) => (
          <th
            key={column.key}
            className={`px-6 whitespace-pre-line ${
              index === 0
                ? 'text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase w-64 sticky left-0 bg-gray-50 dark:bg-gray-700 z-20 border-r border-gray-200 dark:border-gray-700'
                : 'text-base font-bold text-gray-600 dark:text-gray-400 text-center'
            }`}
          >
            {index === 0 ? '' : column.label}
            {column.symbol && ` (${column.symbol})`}
          </th>
        ))}
      </tr>
    </thead>
  );
};