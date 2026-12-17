import React from 'react';
import { BenchmarkItem, TableColumn } from '../../types';
import { TableHeader } from './TableHeader';
import { SchoolRow } from './SchoolRow';

interface DataTableProps {
  schools: BenchmarkItem[];
  columns: TableColumn[];
  onUpdateSchool: (id: string | number, field: keyof BenchmarkItem, value: string) => void;
  previousYearData?: BenchmarkItem[];
  disabled?: boolean;
}

export const DataTable: React.FC<DataTableProps> = ({ schools, columns, onUpdateSchool, previousYearData, disabled = false }) => {
  const handleNavigate = (fromCellId: string, direction: 'up' | 'down' | 'left' | 'right') => {
    const [rowIndex, colIndex] = fromCellId.split('-').map(Number);
    let newRowIndex = rowIndex;
    let newColIndex = colIndex;

    switch (direction) {
      case 'up':
        newRowIndex = Math.max(0, rowIndex - 1);
        break;
      case 'down':
        newRowIndex = Math.min(schools.length - 1, rowIndex + 1);
        break;
      case 'left':
        newColIndex = Math.max(1, colIndex - 1); // Start from 1 to skip school name column
        break;
      case 'right':
        newColIndex = Math.min(columns.length - 1, colIndex + 1);
        break;
    }

    // Focus the target cell
    const targetCellId = `${newRowIndex}-${newColIndex}`;
    const targetInput = document.querySelector(`[data-cell-id="${targetCellId}"]`) as HTMLInputElement;
    if (targetInput) {
      targetInput.focus();
      targetInput.select();
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
      <div className="overflow-auto max-h-[70vh] relative">
        <table className="w-full">
          <TableHeader columns={columns} />
          <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
            {schools.map((school, rowIndex) => {
              const previousSchoolData = previousYearData?.find(prev => prev.siteId === school.siteId);
              return (
                <SchoolRow
                  key={school.siteId}
                  school={school}
                  columns={columns}
                  previousYearData={previousSchoolData}
                  onUpdate={(field, value) => onUpdateSchool(school.siteId, field, value)}
                  onNavigate={handleNavigate}
                  rowIndex={rowIndex}
                  disabled={disabled}
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};