import { AlertCircle, RefreshCw } from 'lucide-react';

interface ApiErrorMessageProps {
  onRetry: () => void;
  message?: string;
}

export const ApiErrorMessage = ({ onRetry, message }: ApiErrorMessageProps) => (
  <div className="flex flex-col items-center justify-center gap-3 text-center">
    <AlertCircle className="h-8 w-8 text-red-400" />
    <div>
      <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
        Something went wrong
      </p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
        {message ?? 'Unable to load data. Please try again.'}
      </p>
    </div>
    <button
      onClick={onRetry}
      className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-medium rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
    >
      <RefreshCw className="h-3.5 w-3.5" />
      Retry
    </button>
  </div>
);
