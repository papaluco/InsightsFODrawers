import React from 'react';
import { Building2 } from 'lucide-react';

import { EditableCell } from './EditableCell';
import { BenchmarkItem, TableColumn } from '../../types';

interface SchoolRowProps {
  school: BenchmarkItem;
  columns: TableColumn[];
  onUpdate: (field: keyof BenchmarkItem, value: string) => void;
  previousYearData?: BenchmarkItem;
  onNavigate?: (fromCellId: string, direction: 'up' | 'down' | 'left' | 'right') => void;
  rowIndex: number;
  disabled?: boolean;
}

export const SchoolRow: React.FC<SchoolRowProps> = ({
  school,
  columns,
  onUpdate,
  previousYearData,
  onNavigate,
  rowIndex,
  disabled = false
}) => {
  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
      {columns.map((column, index) => {
        if (index === 0) {
          // School name column
          return (
            <td key={column.key} className="px-6 py-4 sticky left-0 bg-white dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <Building2 className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{school[column.key]}</span>
              </div>
            </td>
          );
        }
        
        // Editable data columns
        return (
          <EditableCell
            key={column.key}
            value={school[column.key]}
            type={column.type}
            allowDecimal={column.allowDecimal}
            validation={column.validation}
            onChange={(value) => onUpdate(column.key, value)}
            previousYearActual={previousYearData?.[column.key]}
            onNavigate={(direction) => onNavigate?.(`${rowIndex}-${index}`, direction)}
            cellId={`${rowIndex}-${index}`}
            disabled={disabled}
          />
        );
      })}
    </tr>
  );
};
