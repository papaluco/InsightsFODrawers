import React, { ComponentProps } from 'react';
import { useStore } from '../../store/useStore';
import { Bot } from 'lucide-react';
import { SlideOutPanel } from '../common/SlideOutPanel';
import LoadAIData from './LoadAIData';
import { ApiErrorMessage } from '../common/ApiErrorMessage';
import { formatDateRange, toCapitalCase } from '../../utility/utility';
import styles from './LoadAiData.module.css';
import { SchoolieAnalyzingLoader } from './SchoolieAnalyzingLoader';
import { SchoolieInsightsSkeleton } from './SchoolieInsightsSkeleton';
import { SchoolieKpiAnalysis } from './SchoolieKpiAnalysis';

interface SchoolieInsightsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedSchoolName: string;
  kpiAiReport: { isLoading: boolean; data: string | undefined; error: boolean };
  onRetry: () => void;
  dateRange: {
    start: Date;
    end: Date;
  };
  // Set when opened from a KPI card drawer: the panel then stacks over that drawer
  // at the same width, and titles/describes the analysis for that KPI.
  kpiName?: string;
  width?: ComponentProps<typeof SlideOutPanel>['width'];
}

export const SchoolieInsightsPanel: React.FC<SchoolieInsightsPanelProps> = ({
  isOpen,
  onClose,
  selectedSchoolName,
  kpiAiReport,
  onRetry,
  dateRange,
  kpiName,
  width,
}) => {
  const { user, darkMode } = useStore();
  const firstName = toCapitalCase(user?.firstName ?? '') || toCapitalCase(user?.name?.split(' ')[0] ?? '') || 'there';
  const schoolLabel = selectedSchoolName || 'all schools';

  return (
    <SlideOutPanel
      customWidth={kpiName ? '' : 'w-[75vw] max-w-[800px]'}
      width={width}
      isOpen={isOpen}
      onClose={onClose}
      onBack={kpiName ? onClose : undefined}
      inlineSubtitle={!!kpiName}
      title={kpiName ? 'Schoolie AI Analysis' : 'Schoolie Insights'}
      icon={
        kpiName ? (
          <span className={`mr-2 flex h-10 w-10 items-center justify-center rounded-full ${darkMode ? 'bg-indigo-900/40' : 'bg-indigo-50'}`}>
            <Bot className={`h-5 w-5 ${darkMode ? 'text-indigo-300' : 'text-indigo-600'}`} />
          </span>
        ) : (
          <Bot className={`h-6 w-6 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'} mr-2`} />
        )
      }
      subtitle={kpiName ?? `Analysis for ${formatDateRange(dateRange.start, dateRange.end)}`}
    >
      {!kpiAiReport.isLoading && kpiAiReport.data && (
        <div className="px-4 py-6 sm:px-6 space-y-6">
          {kpiName ? (
            <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
              This analysis was generated for {schoolLabel} for {formatDateRange(dateRange.start, dateRange.end)} regarding {kpiName}.
            </p>
          ) : (
            /* Welcome */
            <div className={`flex items-start space-x-3 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
              <Bot className={`w-5 h-5 mt-0.5 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'}`} />
              <p>Hi {firstName}! I've analyzed the KPIs for {schoolLabel}.</p>
            </div>
          )}

          {kpiName ? (
            <SchoolieKpiAnalysis kpiName={kpiName} html={kpiAiReport.data} />
          ) : (
            <div className={styles.panelCard}>
              <LoadAIData useFullText text={kpiAiReport.data} withAccordion={false} />
            </div>
          )}
        </div>
      )}
      {kpiAiReport.isLoading && (kpiName ? <SchoolieAnalyzingLoader className="h-full" /> : <SchoolieInsightsSkeleton />)}
      {!kpiAiReport.isLoading && kpiAiReport.error && (
        <div className="px-4 py-6 sm:px-6">
          <ApiErrorMessage onRetry={onRetry} message="Failed to generate AI insights. Please try again." />
        </div>
      )}
    </SlideOutPanel>
  );
};
