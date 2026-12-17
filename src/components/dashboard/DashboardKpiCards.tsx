import useDashboardData from '../../hooks/useDashboardData';
import { useStore } from '../../store/useStore';
import { InsightsEmptyState } from './InsightsEmptyState';
import { getKPICardComponent } from './kpi-cards';
import { KpiCardSkeleton } from './kpi-cards/KpiCardSkeleton';
import { KPI } from '../../types';
import { KPI_TYPES } from '../../constants';

interface DashboardKpiProps {
  selectedSchool: number;
  isRefreshing?: boolean;
  orderedKPIs: KPI[];
  schoolBenchmarks: Record<string, number>;
  setSchoolPerformanceSiteId: (id: number | undefined) => void;
  setSelectedKPI: (kpi: KPI | null) => void;
  setSchoolPerformanceSiteName: (name: string | undefined) => void;
  dashboardError?: Error | null;
  dashboardLoading?: boolean;
  loadingKpis?: Set<string>;
  onRetryLoadKpis?: () => void;
}
export const DashboardKpiCards: React.FC<DashboardKpiProps> = ({
  selectedSchool,
  isRefreshing,
  orderedKPIs,
  schoolBenchmarks,
  setSchoolPerformanceSiteId,
  setSelectedKPI,
  setSchoolPerformanceSiteName,
  dashboardError,
  dashboardLoading,
  loadingKpis = new Set(),
  onRetryLoadKpis,
}) => {
  const { darkMode, isInventoryValueEnabled } = useStore();

  const {
    getAggregatedKPIValue,
    getExpectedBenchmarkVal,
    getBenchmarkStatus,
    selectedSchoolName,
    kpiErrors,
  } = useDashboardData([selectedSchool]);

  if (dashboardError) {
    return (
      <InsightsEmptyState
        variant="api-error"
        onRetry={onRetryLoadKpis}
      />
    );
  }

  const visibleCards = orderedKPIs?.filter((kpi: KPI) => kpi.isActive) || [];

  if (visibleCards.length === 0) {
    const emptyVariant = orderedKPIs.length === 0 ? 'no-permission' : 'no-data';
    return (
      <InsightsEmptyState variant={emptyVariant} />
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {visibleCards.map((kpi: KPI) => {
            if (kpi.name === KPI_TYPES.INVENTORY && !isInventoryValueEnabled) {
              return null;
            }

            const value = getAggregatedKPIValue(kpi.preferenceId);

            // Show skeleton while KPI data is loading
            // During initial load: show skeleton for all KPIs until they have values
            // During selective refresh: show skeleton for specific KPIs in loadingKpis
            if (loadingKpis.has(kpi.name) || (dashboardLoading && !value)) {
              return (
                <KpiCardSkeleton
                  key={kpi.preferenceId}
                  title={kpi.name}
                  darkMode={darkMode}
                />
              );
            }

            const expectedBenchmark =
              getExpectedBenchmarkVal(kpi.preferenceId) ?? 0;
            const status = getBenchmarkStatus(kpi.preferenceId);
            const processedValue = kpi.name === KPI_TYPES.INVENTORY_TURNOVER_RATE
              ? value
              : value != null ? Number(value) : 0;
            const commonProps: Record<string, unknown> = {
              kpi,
              value: processedValue,
              schoolBenchmark: schoolBenchmarks[kpi.preferenceId],
              expectedBenchmark,
              kpiError: kpiErrors[kpi.name],
              onClick: () => {
                setSchoolPerformanceSiteId(selectedSchool);
                setSelectedKPI(kpi);
                setSchoolPerformanceSiteName(selectedSchoolName);
              },
            };
            if (status != null) {
              commonProps.status = status;
            }
            const CardComponent = getKPICardComponent(kpi.name);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            return <CardComponent key={kpi.preferenceId} {...(commonProps as any)} />;
          })}
      </div>
  );
};
