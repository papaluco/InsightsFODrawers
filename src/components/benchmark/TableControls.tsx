import React from 'react';

interface TableControlsProps {
  pageSize: string;
  onPageSizeChange: (size: string) => void;
  currentPage: number;
  totalPages: number;
  onNextPage: () => void;
  onPreviousPage: () => void;
  onSave: () => void;
  hasChanges: boolean;
  showSaveConfirmation: boolean;
  onConfirmSave: () => void;
  onCancelSave: () => void;
  isDisable?: boolean;
}

export const TableControls: React.FC<TableControlsProps> = ({
  pageSize,
  onPageSizeChange,
  currentPage,
  totalPages,
  onNextPage,
  onPreviousPage,
  onSave,
  hasChanges,
  showSaveConfirmation,
  onConfirmSave,
  onCancelSave,
  isDisable = false
}) => {
  return (
    <div className="mt-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-sm text-gray-700 dark:text-gray-300">Page Size:</span>
          <select 
            value={pageSize}
            onChange={(e) => onPageSizeChange(e.target.value)}
            disabled={isDisable}
            className={`border border-gray-300 dark:border-gray-600 rounded px-3 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors ${isDisable ? 'opacity-50 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400' : 'cursor-pointer'}`}
          >
            <option value="10">10</option>
            <option value="25">25</option>
            <option value="50">50</option>
            <option value="all">All</option>
          </select>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <button 
              onClick={onPreviousPage}
              disabled={currentPage === 1 || pageSize === 'all'}
              className={`px-3 py-1 text-sm transition-colors ${
                currentPage === 1 || pageSize === 'all'
                  ? 'text-gray-300 dark:text-gray-600'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              Previous
            </button>
            <span className="px-3 py-1 text-sm bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded min-w-[80px] text-center">
              {pageSize === 'all' ? 'All' : `Page ${currentPage}`}
            </span>
            <button 
              onClick={onNextPage}
              disabled={currentPage === totalPages || pageSize === 'all'}
              className={`px-3 py-1 text-sm transition-colors ${
                currentPage === totalPages || pageSize === 'all'
                  ? 'text-gray-300 dark:text-gray-600'
                  : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200'
              }`}
            >
              Next
            </button>
          </div>
          
          <button 
            onClick={onSave}
            disabled={!hasChanges}
            className={`px-6 py-2 rounded-lg text-sm font-medium transition-colors focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${
              hasChanges
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
            }`}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};