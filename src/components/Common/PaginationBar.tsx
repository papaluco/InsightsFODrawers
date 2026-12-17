import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../../store/useStore';

export const PAGE_SIZE_OPTIONS = [10, 20, 30, 50] as const;
export const PAGE_SIZE_ALL = 0;

interface PaginationBarProps {
  pageSize: number;
  pageNumber: number;
  totalRecords: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

export const PaginationBar: React.FC<PaginationBarProps> = ({
  pageSize,
  pageNumber,
  totalRecords,
  onPageChange,
  onPageSizeChange,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  const isAll = pageSize === PAGE_SIZE_ALL;
  const displaySize = isAll ? totalRecords : pageSize;
  const start = totalRecords === 0 ? 0 : (pageNumber - 1) * displaySize + 1;
  const end = Math.min(pageNumber * displaySize, totalRecords);
  const totalPages = isAll || displaySize === 0 ? 1 : Math.ceil(totalRecords / displaySize);

  const selectClass = `px-2 py-1 text-sm rounded-md border focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
    darkMode
      ? 'bg-gray-700 text-gray-300 border-gray-600'
      : 'bg-white text-gray-900 border-gray-300'
  }`;

  const btnClass = `p-1 rounded border disabled:opacity-40 ${
    darkMode
      ? 'bg-gray-700 text-gray-300 border-gray-600 hover:bg-gray-600'
      : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
  }`;

  return (
    <div className={`flex justify-between items-center px-1 py-1 text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
      <div className="flex items-center gap-2">
        <span>Showing {start}-{end} of {totalRecords}</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className={selectClass}
        >
          {PAGE_SIZE_OPTIONS.map((size) => (
            <option key={size} value={size}>{size}</option>
          ))}
          <option value={PAGE_SIZE_ALL}>All</option>
        </select>
      </div>

      {!isAll && (
        <div className="flex items-center gap-2">
          <span>Page {pageNumber} of {totalPages}</span>
          <button
            onClick={() => onPageChange(pageNumber - 1)}
            disabled={pageNumber === 1}
            className={btnClass}
            aria-label="Previous page"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => onPageChange(pageNumber + 1)}
            disabled={pageNumber >= totalPages}
            className={btnClass}
            aria-label="Next page"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
