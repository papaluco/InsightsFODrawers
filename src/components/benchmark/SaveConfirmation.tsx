import React from 'react';
import { AlertCircle, CheckCircle } from 'lucide-react';

interface SaveConfirmationProps {
  show: boolean;
  title?: React.ReactNode;
  message: React.ReactNode;
  variant?: 'success' | 'error';
}

export const SaveConfirmation: React.FC<SaveConfirmationProps> = ({
  show,
  title,
  message,
  variant = 'success',
}) => {
  if (!show) return null;

  const isError = variant === 'error';
  
  return (
    <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 animate-in slide-in-from-top-2 duration-300">
      <div className={`${isError ? 'bg-red-50 dark:bg-red-900/40 border-red-200 dark:border-red-800' : 'bg-green-50 dark:bg-green-900/40 border-green-200 dark:border-green-800'} border rounded-lg p-4 shadow-lg`}>
        <div className="flex items-center space-x-3">
          {isError ? (
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
          ) : (
            <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
          )}
          <div>
            {title && (
              <p className={`text-sm font-medium ${isError ? 'text-red-800 dark:text-red-200' : 'text-green-800 dark:text-green-200'}`}>
                {title}
              </p>
            )}
            <p className={`text-xs whitespace-pre-wrap ${isError ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
              {message}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
