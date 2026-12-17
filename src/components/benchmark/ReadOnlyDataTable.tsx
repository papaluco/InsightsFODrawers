import React from 'react';
import { Building2 } from 'lucide-react';
import { SchoolData, TableColumn } from '../types';
import { TableHeader } from './TableHeader';

interface ReadOnlyDataTableProps {
  schools: SchoolData[];
  columns: TableColumn[];
}

export const ReadOnlyDataTable: React.FC<ReadOnlyDataTableProps> = ({ schools, columns }) => {
  const formatValue = (value: string, type?: string): string => {
    if (!value || value === '') return '';
    
    const numericValue = parseFloat(value.replace(/[^\d.-]/g, ''));
    if (isNaN(numericValue)) return value;
    
    switch (type) {
      case 'number':
        return Math.floor(numericValue).toLocaleString('en-US');
      case 'currency':
        return Math.floor(numericValue).toLocaleString('en-US');
      case 'percentage':
        return value; // Keep as-is for percentages
      default:
        return value;
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="overflow-auto max-h-[70vh] relative">
        <table className="w-full">
          <TableHeader columns={columns} />
          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
            {schools.map((school) => (
              <tr key={school.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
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
                  
                  // Read-only data columns
                  return (
                    <td key={column.key} className="px-4 py-4 text-center min-w-[120px]">
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {formatValue(school[column.key], column.type)}
                      </span>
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