import React from 'react';
import { TrendingUp } from 'lucide-react';

interface BulkUpdateButtonProps {
  onClick: () => void;
  isDisable?: boolean;
}

export const BulkUpdateButton: React.FC<BulkUpdateButtonProps> = ({ onClick, isDisable = false }) => {
  return (
    <button
      onClick={onClick}
      disabled={isDisable}
      className={`flex items-center space-x-2 px-3 py-1 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${isDisable ? 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 opacity-50' : ''}`}
    >
      <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
      <span>Bulk Update</span>
    </button>
  );
};