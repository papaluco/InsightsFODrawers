import React , { useState, useMemo }  from 'react';
import { useStore } from '../store/useStore';
import { Target } from 'lucide-react';
import { SlideOutPanel } from './common/SlideOutPanel';
import { SaveConfirmationModal } from './benchmark/SaveConfirmationModal';
import { SaveConfirmation } from './benchmark/SaveConfirmation';
import { HistoryDrawer } from './benchmark/HistoryDrawer';
import { BulkUpdateModal } from './benchmark/BulkUpdateModal';
import { TableControls } from './benchmark/TableControls';
import { DataTable } from './benchmark/DataTable';
import { BenchmarkConfigurationSkeleton } from './benchmark/BenchmarkConfigurationSkeleton';
import {
  EXTENDED_BENCHMARK_COLUMNS,
  TABLE_COLUMNS,
} from '../constants/tableColumns';
import { withWasteUnit } from '../constants';
import { BulkUpdateButton } from './benchmark/BulkUpdateButton';
import { SubHeader } from './benchmark/SubHeader';
import { SiteTypeFilter } from './benchmark/SiteTypeFilter';
import { CopyActualsControls } from './benchmark/CopyActualsControls';
import { BenchmarkViewPage } from './benchmark/BenchmarkViewPage';
import { usePagination } from '../hooks/usePagination';
import { useSchoolData } from '../hooks/useSchoolData';
import { AutofillConfirmationModal } from './benchmark/AutofillConfirmationModal';
import { ExtendedKPIColumnKey, BenchmarkItem } from '../types';
import {
  canUpdateBenchmarkConfiguration,
  getInsightsModuleResources,
} from '../lib/kpi/rbacVisibility';

interface KPIBenchmarkConfigProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigurationSaved?: () => void;
  extendedKPIs: ExtendedKPIColumnKey[];
  isHistoryEnabled: boolean;
}

const KPIBenchmarkConfig: React.FC<KPIBenchmarkConfigProps> = ({
  isOpen,
  onClose,
  onConfigurationSaved,
  extendedKPIs,
  isHistoryEnabled,
}) => {
  const [showBenchmarkView, setShowBenchmarkView] = useState(false);

  const {
    darkMode,
    isLoadingAcademicYears,
    setBenchmarks,
    setIsLoadingAcademicYears,
    insightsUserProfile,
  } = useStore();
  const isWastePercent = useStore((state) => state.wasteDisplayUnit) === 'percent';

  const {
    hasChangesUpdated,
    setHasChangesUpdated,
    schoolData,
    previousYearActualData,
    selectedSiteType,
    changeSiteTypeFilter,
    updateSchoolData,
    copyActualValues,
    resetToOriginal,
    requestSave,
    confirmSave,
    cancelSave,
    cancelWithoutSave,
    toggleHistoryDrawer,
    hasChanges,
    showSaveConfirmation,
    showSuccessMessage,
    showHistoryDrawer,
    closeHistoryDrawer,
    showBulkUpdateModal,
    openBulkUpdateModal,
    closeBulkUpdateModal,
    applyBulkUpdate,
    requestCopyActualValues,
    cancelCopyActualValues,
    showAutofillConfirmation,
    autofillYear,
    toast,
    isSaving,
  } = useSchoolData();

  const {
    pageSize,
    currentPage,
    totalPages,
    paginatedData,
    setPageSize,
    goToNextPage,
    goToPreviousPage,
  } = usePagination(schoolData);

  const handleBackToBenchmarkConfig = () => {
    setShowBenchmarkView(false);
  };

  // Derived from the profile so it can't go stale; fails closed until the profile loads
  const benchmarkResources = useMemo(
    () => getInsightsModuleResources(insightsUserProfile?.RolesPermissions),
    [insightsUserProfile]
  );
  const canUpdate = Boolean(
    insightsUserProfile && canUpdateBenchmarkConfiguration(benchmarkResources)
  );

  // Wrap the update handler to enforce permission check
  const handleUpdateSchoolData = React.useCallback(
    (id: string | number, field: keyof BenchmarkItem, value: string) => {
      if (!canUpdate) {
        return; // Prevent updates if user doesn't have permission
      }
      updateSchoolData(id, field, value);
    },
    [canUpdate, updateSchoolData]
  );

  if (showBenchmarkView) {
    return <BenchmarkViewPage onBack={handleBackToBenchmarkConfig} />;
  }
  const onCloseMain = () => {
    if (hasChanges) {
      requestSave();
    } else {
      // Capture whether we need to refresh BEFORE any state changes
      const shouldRefresh = hasChangesUpdated;

      try {
        // Close the modal first
        if (hasChangesUpdated) {
          setHasChangesUpdated(false);
        }

        onClose();

        // Clean up state
        setBenchmarks({} as any);
        setIsLoadingAcademicYears(true);

        // Only trigger refresh AFTER modal is closed
        if (shouldRefresh) {
          onConfigurationSaved?.();
        }
      } catch {
        // Error handling for close flow
      }
    }
  };

  const TABLE_COLUMNS_FINAL = (
    extendedKPIs.length > 0
      ? [
          ...TABLE_COLUMNS,
          ...(Object.keys(EXTENDED_BENCHMARK_COLUMNS) as ExtendedKPIColumnKey[])
            .filter(k => extendedKPIs.includes(k))
            .map(k => EXTENDED_BENCHMARK_COLUMNS[k]),
        ]
      : TABLE_COLUMNS
  ).map(column => withWasteUnit(column.key, column, isWastePercent));

  return (
    <SlideOutPanel
      isOpen={isOpen}
      onClose={onCloseMain}
      title="Benchmark Configuration"
      icon={
        <Target
          className={`h-6 w-6 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'} mr-2`}
        />
      }
      subtitle="Configure school-specific benchmark targets"
      width="8xl"
    >
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* <Header onClose={handleShowBenchmarkView} /> */}
        <SubHeader
          hasChanges={hasChanges}
          requestSave={requestSave}
          onHistoryClick={toggleHistoryDrawer}
          siteTypeFilter={
            <SiteTypeFilter
              selectedSiteType={selectedSiteType}
              onSiteTypeChange={changeSiteTypeFilter}
              onPageSizeChange={setPageSize}
              isDisable={isLoadingAcademicYears}
            />
          }
          autofillControls={
            <CopyActualsControls
              onCopyActuals={requestCopyActualValues}
              onReset={resetToOriginal}
              isDisable={isLoadingAcademicYears || !canUpdate}
            />
          }
          bulkUpdateButton={
            <BulkUpdateButton
              onClick={openBulkUpdateModal}
              isDisable={isLoadingAcademicYears || !canUpdate}
            />
          }
          isDisable={isLoadingAcademicYears}
        />

        <div className="p-6">
          {isLoadingAcademicYears ? (
            <BenchmarkConfigurationSkeleton columns={TABLE_COLUMNS_FINAL} />
          ) : (
            <DataTable
              schools={paginatedData}
              columns={TABLE_COLUMNS_FINAL}
              onUpdateSchool={handleUpdateSchoolData}
              previousYearData={previousYearActualData}
              disabled={!canUpdate}
            />
          )}

          <TableControls
            pageSize={pageSize}
            onPageSizeChange={setPageSize}
            currentPage={currentPage}
            totalPages={totalPages}
            onNextPage={goToNextPage}
            onPreviousPage={goToPreviousPage}
            onSave={requestSave}
            hasChanges={hasChanges}
            showSaveConfirmation={showSaveConfirmation}
            onConfirmSave={confirmSave}
            onCancelSave={cancelSave}
            isDisable={isLoadingAcademicYears || !canUpdate}
          />
        </div>

        <SaveConfirmationModal
          show={showSaveConfirmation}
          onConfirm={confirmSave}
          isSaving={isSaving}
          onCancel={cancelSave}
          cancelWithoutSave={cancelWithoutSave}
        />
        {toast && (
          <SaveConfirmation
            show={showSuccessMessage}
            title={toast.title}
            message={toast.message}
            variant={toast.variant}
          />
        )}
        {showHistoryDrawer && (
          <HistoryDrawer
            isOpen={showHistoryDrawer}
            onClose={closeHistoryDrawer}
            isHistoryEnabled={isHistoryEnabled}
          />
        )}
        <AutofillConfirmationModal
          show={showAutofillConfirmation}
          year={autofillYear}
          onConfirm={copyActualValues}
          onCancel={cancelCopyActualValues}
        />
        <BulkUpdateModal
          show={showBulkUpdateModal}
          onClose={closeBulkUpdateModal}
          onApply={applyBulkUpdate}
          extendedKPIs={extendedKPIs}
        />
      </div>
    </SlideOutPanel>
  );
};
export default KPIBenchmarkConfig;
