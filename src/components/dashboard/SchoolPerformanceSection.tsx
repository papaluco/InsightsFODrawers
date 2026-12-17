import React, { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStore } from '../../store/useStore';
import { ApiErrorMessage } from '../common/ApiErrorMessage';
import { Card, CardHeader } from '../common/Card';
import SchoolPerformanceTable from '../SchoolPerformanceTable';
import { Calendar } from 'lucide-react';
import { PaginationBar } from '../common/PaginationBar';
import { format } from 'date-fns';
import { CUSTOM, LASTMONTH, LASTQUARTER,LASTWEEK, LASTYEAR, MONTH, PRIORYEAR2, PRIORYEAR3, PRIORYEAR4, PRIORYEAR5, TODAY, WEEK, YEAR, YESTERDAY } from './constants';
import { useSchoolMetrics } from '../../hooks/useSchoolMetrics';
import { useSchoolPerformanceCopy } from '../../hooks/useSchoolPerformanceCopy';
import { ExtendedKPIColumnKey, KPI, SchoolPerformance } from '../../types';
import { CopyMenu } from '../common/CopyMenu';
import { copySchoolPerformanceImage } from '../../utility/copyChartImage';
import { SchoolPerformanceSkeleton } from './skeletons/SchoolPerformanceSkeleton';
import toast from 'react-hot-toast';
import { AskSchoolieButton } from './AskSchoolieButton';
import { SchoolieCompareConfirmModal } from './SchoolieCompareConfirmModal';

interface SchoolPerformanceProps {
  selectedSchool: number;
  dateRange: {
    start: Date;
    end: Date;
    description: string;
  };
  kpis: KPI[];
  onSchoolClickByKPI?: (schoolId: number, name: string, siteName: string) => void;
  extendedColumns?: ExtendedKPIColumnKey[]; // Add this prop to receive the extended columns
  orchestrationId?: number; // Prevents stale callbacks from old renders
  onCompleted?: (orchestrationId?: number) => void; // Called when metrics finish loading
  // Ask Schoolie: receives a loader for every school row (all pages), not just the visible page.
  onAskSchoolie?: (loadMetrics: () => Promise<SchoolPerformance[]>) => void;
}

export const SchoolPerformanceSection: React.FC<SchoolPerformanceProps> = ({
  dateRange,
  selectedSchool,
  onSchoolClickByKPI,
  extendedColumns,
  kpis,
  orchestrationId,
  onCompleted,
  onAskSchoolie,
}) => {
  const { darkMode, selectedTimeframe, user, isInventoryValueEnabled } = useStore();
  const captureRef = useRef<HTMLDivElement>(null);
  const [captureMetrics, setCaptureMetrics] = useState<SchoolPerformance[] | null>(null);
  // Ask Schoolie asks for confirmation (with site-selection guidance) before running the comparison.
  const [isCompareConfirmOpen, setIsCompareConfirmOpen] = useState(false);
  const closeCompareConfirm = useCallback(() => setIsCompareConfirmOpen(false), []);


  const {
    metrics: schoolMetrics,
    loading: metricsLoading,
    error: metricsError,
    refetch: refetchMetrics,
    fetchAllForCapture,
    handlePageChange,
    handlePageSizeChange,
    handleSortChange,
    isSortingEnabled,
    pagination,
    sortConfig,
    shouldShowPerformanceTable,
  } = useSchoolMetrics({
    districtId: user?.district_id || '',
    selectedSchool,
    dateRange,
  });

  const { copyGridToClipboard } = useSchoolPerformanceCopy({
    metrics: schoolMetrics,
    kpis,
    extendedColumns,
    isInventoryValueEnabled,
  });

  // Notify parent when loading completes
  const completedRef = useRef(false);

  React.useEffect(() => {
    // Reset guard when metricsLoading starts (new fetch begins)
    if (metricsLoading) {
      completedRef.current = false;
    }
  }, [metricsLoading]);

  React.useEffect(() => {
    if (!metricsLoading && onCompleted && !completedRef.current) {
      completedRef.current = true;
      onCompleted(orchestrationId);
    }
  }, [metricsLoading, onCompleted, orchestrationId]);

  const copyTableImage = useCallback(async () => {
    try {
      const allMetrics = await fetchAllForCapture();
      flushSync(() => setCaptureMetrics(allMetrics));
      await new Promise(r => requestAnimationFrame(r));
      if (!captureRef.current) return;
      const success = await copySchoolPerformanceImage({
        el: captureRef.current,
        darkMode,
      });
      if (!success) throw new Error('copy failed');
    } catch {
      toast.error('Failed to copy — please try again');
    } finally {
      setCaptureMetrics(null);
    }
  }, [darkMode, fetchAllForCapture]);

  const copyAllDataToClipboard = useCallback(async () => {
    try {
      const allMetrics = await fetchAllForCapture();
      await copyGridToClipboard(allMetrics);
    } catch {
      toast.error('Failed to copy — please try again');
    }
  }, [fetchAllForCapture, copyGridToClipboard]);

  const getTimeframeLabel = () => {
    switch (selectedTimeframe) {
      case YESTERDAY:
        return format(dateRange.start, 'MMMM d, yyyy');
      case TODAY:
        return 'Today';
      case WEEK:
      case LASTWEEK:
        return `${dateRange.description}`;
      case MONTH:
      case LASTMONTH:
        return format(dateRange.start, 'MMMM yyyy');
      case YEAR:
      case PRIORYEAR2:
      case PRIORYEAR3:
      case PRIORYEAR4:
      case PRIORYEAR5:
        return `Academic Year ${dateRange.description}`;
      case LASTYEAR: {
        return `Academic Year ${dateRange.description}`;
      }
      case LASTQUARTER:
        return dateRange.description;
      case CUSTOM:
        return ` ${format(dateRange.start, 'MMMM d yyyy')} - ${format(dateRange.end, 'MMMM d yyyy')}`;
      default:
        return '';
    }
  };



  /*if (!schoolMetrics?.length) {
    return (
      <Card>
        <EmptyState
          icon={School}
          title="No Performance Data"
          message={`No school performance data is available for ${getTimeframeLabel()}.`}
        />
      </Card>
    );
  }
   if (metricsError) {
    return (
      <div className="h-[calc(100vh-8rem)]">
        <EmptyState
          icon={AlertCircle}
          title="Error Loading Dashboard"
          message="There was a problem loading the dashboard data. Please try again later."
        />
      </div>
    );
  } */
  if (!shouldShowPerformanceTable) {
    return null;
  }

  if (metricsLoading) {
    return <SchoolPerformanceSkeleton />;
  }

  return (
    <>
      {/* Visible card */}
      <Card className="relative">
        {metricsError && (
          <div className="absolute left-0 top-0 w-full h-full flex flex-col items-center justify-center bg-white/95 dark:bg-gray-900/95 z-10 rounded-lg">
            <ApiErrorMessage onRetry={refetchMetrics} message="Failed to load school performance data." />
          </div>
        )}

        {/* Capture layer: opacity-0 keeps it invisible but the browser fully paints it. */}
        {captureMetrics && (
          <div
            ref={captureRef}
            aria-hidden="true"
            style={{ opacity: 0, pointerEvents: 'none', position: 'absolute', top: 0, left: 0, zIndex: 1 }}
            className={`${darkMode ? 'bg-gray-800' : 'bg-white'} rounded-lg`}
          >
            <div className="flex justify-between items-center mb-2">
              <h2 className={`text-lg font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                School Performance
              </h2>
              <div className={`flex items-center text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                <Calendar className="w-4 h-4 mr-2" />
                {getTimeframeLabel()}
              </div>
            </div>
            <SchoolPerformanceTable
              metrics={captureMetrics}
              onSchoolClick={() => {}}
              kpis={kpis}
              extendedColumns={extendedColumns}
              isSortingEnabled={false}
              sortConfig={sortConfig}
              disableMaxHeight={true}
            />
          </div>
        )}

        <CardHeader
          title="School Performance"
          action={
            <div className="flex items-center gap-3">
              <CopyMenu onCopyData={copyAllDataToClipboard} onCopyImage={copyTableImage} disabled={!schoolMetrics?.length} />
              <AskSchoolieButton
                onClick={onAskSchoolie && (() => setIsCompareConfirmOpen(true))}
                disabled={metricsLoading || !schoolMetrics?.length}
              />
              <div className={`flex items-center text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                <Calendar className="w-4 h-4 mr-2" />
                {getTimeframeLabel()}
              </div>
            </div>
          }
        />

        <div className="space-y-4">
          <SchoolPerformanceTable
            metrics={schoolMetrics}
            onSchoolClick={onSchoolClickByKPI || (() => { })}
            kpis={kpis}
            extendedColumns={extendedColumns}
            isSortingEnabled={isSortingEnabled}
            onSortChange={handleSortChange}
            sortConfig={sortConfig}
          />
          <PaginationBar
            pageSize={pagination.pageSize}
            pageNumber={pagination.pageNumber}
            totalRecords={pagination.totalRecords}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        </div>
      </Card>

      <SchoolieCompareConfirmModal
        show={isCompareConfirmOpen}
        onCancel={closeCompareConfirm}
        onConfirm={() => {
          setIsCompareConfirmOpen(false);
          onAskSchoolie?.(fetchAllForCapture);
        }}
      />
    </>
  );
};
