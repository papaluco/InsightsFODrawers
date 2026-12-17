import React from 'react';
import { Bot, Loader2 } from 'lucide-react';
import { useStore } from '../../store/useStore';

interface SchoolieAnalyzingLoaderProps {
  className?: string;
}

/** Centered "Schoolie is analyzing your data..." state shown while an AI analysis loads. */
export const SchoolieAnalyzingLoader: React.FC<SchoolieAnalyzingLoaderProps> = ({ className = '' }) => {
  const darkMode = useStore((state) => state.darkMode);

  return (
    <div role="status" aria-live="polite" className={`flex flex-col items-center justify-center px-4 text-center ${className}`}>
      <div className="relative mb-4">
        <div className={`flex h-16 w-16 items-center justify-center rounded-full ${darkMode ? 'bg-indigo-900/40' : 'bg-indigo-50'}`}>
          <Bot className={`h-7 w-7 ${darkMode ? 'text-indigo-300' : 'text-indigo-500'}`} />
        </div>
        <Loader2 className={`absolute -bottom-1 -right-1 h-5 w-5 animate-spin ${darkMode ? 'text-indigo-300' : 'text-indigo-500'}`} />
      </div>
      <p className={`text-base font-medium ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
        Schoolie is analyzing your data...
      </p>
      <p className={`mt-1 text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
        This usually takes just a moment.
      </p>
    </div>
  );
};
