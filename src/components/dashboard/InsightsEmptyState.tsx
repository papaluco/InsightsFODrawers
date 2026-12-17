import React from 'react';
import { Lock, AlertCircle, BarChart3, School } from 'lucide-react';
import { useStore } from '../../store/useStore';

export type InsightsEmptyStateVariant = 'no-permission' | 'api-error' | 'no-data' | 'no-sites';

interface InsightsEmptyStateProps {
  variant: InsightsEmptyStateVariant;
  onRetry?: () => void;
}

export const InsightsEmptyState: React.FC<InsightsEmptyStateProps> = ({
  variant,
  onRetry,
}) => {
  const { darkMode } = useStore();

  const config: Record<InsightsEmptyStateVariant, {
    icon: React.ReactNode;
    title: string;
    description: string;
    showRetry: boolean;
  }> = {
    'no-permission': {
      icon: <Lock className={`w-12 h-12 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />,
      title: 'No KPIs available',
      description: 'Your role isn\'t configured to view any Insights KPIs.\nContact your district administrator to request access.',
      showRetry: false,
    },
    'api-error': {
      icon: <AlertCircle className={`w-12 h-12 ${darkMode ? 'text-amber-400' : 'text-amber-600'}`} />,
      title: 'We couldn\'t confirm your access',
      description: 'Try again. If the problem continues, contact your district administrator.',
      showRetry: true,
    },
    'no-data': {
      icon: <BarChart3 className={`w-12 h-12 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`} />,
      title: 'No Insights data available',
      description: 'There isn\'t any data available for the selected filters and timeframe.',
      showRetry: false,
    },
    'no-sites': {
      icon: <School className={`w-12 h-12 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />,
      title: 'No Sites Assigned',
      description: 'You haven’t been granted access to any sites. Please contact your district administrator to request access.',
      showRetry: false,
    },
  };

  const { icon, title, description, showRetry } = config[variant];

  return (
    <div className={`flex items-center justify-center min-h-[400px] px-4`}>
      <div
        className={`w-full max-w-md rounded-lg border ${
          darkMode
            ? 'border-gray-700 bg-gray-800/50'
            : 'border-gray-200 bg-white'
        } p-8 text-center`}
      >
        <div className="flex justify-center mb-4">
          {icon}
        </div>

        <h2
          className={`text-lg font-semibold mb-2 ${
            darkMode ? 'text-white' : 'text-gray-900'
          }`}
        >
          {title}
        </h2>

        <p
          className={`text-sm leading-relaxed mb-6 whitespace-pre-line ${
            darkMode ? 'text-gray-400' : 'text-gray-600'
          }`}
        >
          {description}
        </p>

        {showRetry && onRetry && (
          <button
            onClick={onRetry}
            className={`inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              darkMode
                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            Try again
          </button>
        )}

        
      </div>
    </div>
  );
};
