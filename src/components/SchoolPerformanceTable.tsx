import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '../store/useStore';
import { ExtendedKPIColumnKey, KPI, SchoolPerformance } from '../types';
import { BENCHMARKS_STATUS, KPI_TYPES } from '../constants';
import { getTextColor } from '../utility/benchmarkStatusColor';
import { getKpiDisplayLabel } from '../utility/kpiLabelMapper';
import { formatMplh } from '../utility/formatMplh';
import {
  DEFAULT_SCHOOL_PERFORMANCE_SORT,
  getColumnHoverClass,
  PerformanceTableColumn,
  sortSchoolPerformanceMetrics,
  SortConfig
} from './SchoolPerformanceTable.helpers';


interface Props {
  metrics: SchoolPerformance[];
  onSchoolClick: (schoolId: number, kpiName: string, siteName: string) => void;
  kpis: KPI[];
  extendedColumns?: ExtendedKPIColumnKey[];
  isSortingEnabled?: boolean;
  onSortChange?: (sortConfig: SortConfig) => void;
  sortConfig?: SortConfig;
  disableMaxHeight?: boolean;
}

type KPIKey = keyof typeof KPI_TYPES;

type TableColumn = PerformanceTableColumn & {
  key: KPIKey | 'SCHOOL';
};

const SchoolPerformanceTable: React.FC<Props> = ({ metrics, onSchoolClick, kpis,extendedColumns, isSortingEnabled = true, onSortChange, sortConfig: controlledSortConfig, disableMaxHeight = false }) => {
  const { darkMode, isInventoryValueEnabled } = useStore();
  const [internalSortConfig, setInternalSortConfig] = useState<SortConfig>(DEFAULT_SCHOOL_PERFORMANCE_SORT);
  const [hoveredColumn, setHoveredColumn] = useState<TableColumn['key'] | null>(null);
  const sortConfig = controlledSortConfig ?? internalSortConfig;

  const isKpiActive = (kpiName: string) => Array.isArray(kpis) && kpis.some(kpi => kpi.name === kpiName && kpi.isActive);

  const isEcoDisActive = isKpiActive(KPI_TYPES.ECODIS);
  const isMealsActive = isKpiActive(KPI_TYPES.MEALS);
  const isMEQsActive = isKpiActive(KPI_TYPES.MEQS);
  const isBreakfastActive = isKpiActive(KPI_TYPES.BREAKFAST);
  const isLunchActive = isKpiActive(KPI_TYPES.LUNCH);
  const isSnackActive = isKpiActive(KPI_TYPES.SNACK);
  const isSupperActive = isKpiActive(KPI_TYPES.SUPPER);
  const isRevenueActive = isKpiActive(KPI_TYPES.REVENUE);
  const isWasteActive = isKpiActive(KPI_TYPES.WASTE);
  const isWastePercent = useStore((state) => state.wasteDisplayUnit) === 'percent';
  const isInventoryActive = isKpiActive(KPI_TYPES.INVENTORY) && isInventoryValueEnabled;


  const columns: TableColumn[] = useMemo(() => [
    {
      key: 'SCHOOL',
      align: 'left',
      visible: true,
      sortAccessor: 'schoolName',
    },
    {
      key: 'ECODIS',
      align: 'right',
      visible: isEcoDisActive,
      noWrap: true,
      sortAccessor: 'ecoDis',
    },
    { key: 'MEALS', align: 'right', visible: isMealsActive, sortAccessor: 'meals' },
    { key: 'MEQS', align: 'right', visible: isMEQsActive, sortAccessor: 'meQs' },
    { key: 'BREAKFAST', align: 'right', visible: isBreakfastActive, sortAccessor: 'breakfast' },
    { key: 'LUNCH', align: 'right', visible: isLunchActive, sortAccessor: 'lunch' },
    { key: 'SNACK', align: 'right', visible: isSnackActive, sortAccessor: 'snack' },
    { key: 'SUPPER', align: 'right', visible: isSupperActive, sortAccessor: 'supper' },
    { key: 'REVENUE', align: 'right', visible: isRevenueActive, sortAccessor: 'revenue' },
    { key: 'WASTE', align: 'right', visible: isWasteActive, sortAccessor: 'waste' },
    { key: 'INVENTORY', align: 'right', visible: isInventoryActive, sortAccessor: 'inventoryValue' },
  ], [isBreakfastActive, isEcoDisActive, isInventoryActive, isLunchActive, isMEQsActive, isMealsActive, isRevenueActive, isSnackActive, isSupperActive, isWasteActive, isWastePercent]);


  const EXTEND_COLUMNS:TableColumn[]= useMemo(() => [
    {
      key: "INVENTORY_TURNOVER_RATE",
      align: 'right',
      visible: extendedColumns?.includes('inventoryTurnoverRate'),
      sortAccessor: 'inventoryTurnoverRate',
    },
    {
      key: "PHYSICAL_INVENTORY_DISCREPANCY",
      align: 'right',
      visible: extendedColumns?.includes('physicalInventoryDiscrepancy'),
      sortAccessor: 'physicalInvDiscrepancy',
    },
    {
      key:"MPLH",
      align:'center',
      visible: extendedColumns?.includes('mplh'),
      sortAccessor: 'mplh',
    },
    {
      key: "PNA",
      align: 'right',
      visible: extendedColumns?.includes('pna'),
      sortAccessor: 'pna',
    },
    {
      key: "ENP",
      align: 'right',
      visible: extendedColumns?.includes('enp'),
      sortAccessor: 'enp',
    },
    {
      key: "A_LA_CARTE",
      align: 'right',
      visible: extendedColumns?.includes('aLaCarte'),
      sortAccessor: 'alaCarte',
    },
    {
      key: "REIMBURSABLES",
      align: 'right',
      visible: extendedColumns?.includes('reimbursables'),
      sortAccessor: 'reimbursables',
    },
  ], [extendedColumns]);

  const filteredColumns = useMemo(
    () => [...columns.filter(col => col.visible), ...EXTEND_COLUMNS.filter(col => col.visible)],
    [columns, EXTEND_COLUMNS],
  );

  // Calculate responsive column widths based on visible KPI count
  const visibleKpiCount = filteredColumns.length - 1; // Exclude SCHOOL column
  const schoolWidth = useMemo(() => {
    if (visibleKpiCount === 1) return '40%';
    if (visibleKpiCount === 2) return '30%';
    return '25%';
  }, [visibleKpiCount]);

  const kpiWidth = useMemo(() => {
    if (visibleKpiCount === 1) return '60%';
    if (visibleKpiCount === 2) return '35%';
    return `${75 / visibleKpiCount}%`;
  }, [visibleKpiCount]);

  const getColumnLabel = (key: TableColumn['key']) => {
    if (key === 'SCHOOL') return 'School';
    return getKpiDisplayLabel(KPI_TYPES[key]);
  };

  const getRenderValue = (school: SchoolPerformance, key: TableColumn['key']) => {
    switch (key) {
      case 'SCHOOL':
        return school.schoolName || 'Unknown School';
      case 'ECODIS':
        return {
          value: `${(school.ecoDis || 0)}%`,
          color: getTextColor(school.ecoDisBenchmarkStatusId, darkMode),
        };
      case 'MEALS':
        return {
          value: (school.meals ?? 0).toLocaleString(),
          color: getTextColor(school.mealsBenchmarkStatusId, darkMode),
        };
      case 'MEQS':
        return {
          value: (school.meQs ?? 0).toLocaleString(),
          color: getTextColor(school.meqBenchmarkStatusId, darkMode),
        };
      case 'BREAKFAST':
        return {
          value: `${(school.breakfast || 0)}%`,
          color: getTextColor(school.breakfastBenchmarkStatusId, darkMode),
        };
      case 'LUNCH':
        return {
          value: `${(school.lunch || 0)}%`,
          color: getTextColor(school.lunchBenchmarkStatusId, darkMode),
        };
      case 'SNACK':
        return {
          value: `${(school.snack || 0)}%`,
          color: getTextColor(school.snackBenchmarkStatusId, darkMode),
        };
      case 'SUPPER':
        return {
          value: `${(school.supper || 0)}%`,
          color: getTextColor(school.supperBenchmarkStatusId, darkMode),
        };
      case 'REVENUE':
        return {
          value: `$${(school.revenue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          color: getTextColor(school.revenueBenchmarkStatusId, darkMode),
        };
      case 'WASTE':
        return {
          // API returns the percentage in `waste` when isWasteBenchmarkPercentage is set
          value: isWastePercent
            ? `${(school.waste ?? 0).toFixed(2)}%`
            : `$${(school.waste ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          color: getTextColor(school.wasteBenchmarkStatusId, darkMode),
        };
      case 'INVENTORY':
        return {
          value: `$${(school?.inventoryValue ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          // No benchmark: the Neutral preference colour (gray-600 / gray-400 by default)
          color: getTextColor(BENCHMARKS_STATUS.NOT_CONFIGURED, darkMode),
        };
      case 'INVENTORY_TURNOVER_RATE':
        return {
          value: school?.inventoryTurnoverRate || '0',
          color: getTextColor(school.inventoryTurnoverRateBenchmarkStatusId, darkMode),
        };
      case 'PHYSICAL_INVENTORY_DISCREPANCY':
        return {
          value: school?.physicalInvDiscrepancy ? `${school.physicalInvDiscrepancy < 0 ? '-' : ''}$${Math.abs(school.physicalInvDiscrepancy).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00',
          color: getTextColor(school.physicalInvDiscrepancyBenchmarkStatusId, darkMode),
        };
      case 'MPLH':
        return {
          value: formatMplh(school.mplh),
          color: getTextColor(school.mplhBenchmarkStatusId, darkMode),
        };
      case 'PNA':
        return {
          value: school?.pna != null ? `${school.pna.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : '0%',
          color: getTextColor(school.pnaBenchmarkStatusId, darkMode),
        };
      case 'ENP':
        return {
          value: school?.enp != null ? `${school.enp.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : '0%',
          color: getTextColor(school.enpBenchmarkStatusId, darkMode),
        };
      case 'A_LA_CARTE':
        return {
          value: school?.alaCarte != null ? `$${school.alaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00',
          color: getTextColor(school.alaCarteBenchmarkStatusId, darkMode),
        };
      case 'REIMBURSABLES':
        return {
          value: school?.reimbursables != null ? `$${school.reimbursables.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00',
          color: getTextColor(school.reimbursablesBenchmarkStatusId, darkMode),
        };
      default:
        return { value: '', color: '' };
    }
  };

  const sortedMetrics = useMemo(() => {
    if (!isSortingEnabled) {
      return metrics;
    }

    return sortSchoolPerformanceMetrics(metrics, filteredColumns, sortConfig);
  }, [filteredColumns, isSortingEnabled, metrics, sortConfig]);

  const handleSort = (key: TableColumn['key']) => {
    if (!isSortingEnabled) {
      return;
    }

    const nextSortConfig: SortConfig = {
      key,
      direction:
        sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc',
    };

    if (onSortChange) {
      onSortChange(nextSortConfig);
      return;
    }

    setInternalSortConfig(nextSortConfig);
  };

  const renderSortIcon = (key: TableColumn['key']) => {
    if (!isSortingEnabled) return null;
    if (sortConfig.key !== key) return null;

    return sortConfig.direction === 'asc' ? (
      <ChevronUp className="w-4 h-4" />
    ) : (
      <ChevronDown className="w-4 h-4" />
    );
  };

  return (
    <div className="overflow-x-auto overflow-y-auto" style={{ maxHeight: disableMaxHeight ? 'none' : 'calc(100vh - 400px)' }}>
      <table className={`min-w-full divide-y border-collapse ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`} style={{ borderCollapse: 'separate', borderSpacing: 0 }}>
        <thead className={darkMode ? 'bg-gray-700' : 'bg-gray-50'} style={{ position: 'sticky', top: 0, zIndex: 20 }}>
          <tr>
            {filteredColumns
              .map(({ key, align, noWrap }) => {
                const isFirstColumn = key === 'SCHOOL';
                return (
                  <th
                    key={key}
                    scope="col"
                    onClick={isSortingEnabled ? () => handleSort(key) : undefined}
                    onMouseEnter={isSortingEnabled ? () => setHoveredColumn(key) : undefined}
                    onMouseLeave={isSortingEnabled ? () => setHoveredColumn(null) : undefined}
                    className={`
            text-xs font-medium uppercase tracking-wider
            ${darkMode ? 'text-gray-300' : 'text-gray-500'}
            ${noWrap ? 'whitespace-nowrap' : ''}
            ${isSortingEnabled ? 'cursor-pointer select-none' : ''}
            ${isSortingEnabled ? getColumnHoverClass(hoveredColumn, key, darkMode) : ''}
            ${isFirstColumn ? 'sticky left-0' : ''}
            ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'}
          `}
                    style={isFirstColumn ? {
                      zIndex: 30,
                      position: 'sticky',
                      top: 0,
                      left: 0,
                      backgroundColor: darkMode ? '#374151' : '#f9fafb',
                      width: schoolWidth,
                      paddingLeft: '16px',
                      paddingRight: '16px',
                      paddingTop: '12px',
                      paddingBottom: '12px',
                      borderBottom: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                      borderRight: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                    } : {
                      width: kpiWidth,
                      paddingLeft: '20px',
                      paddingRight: '20px',
                      paddingTop: '12px',
                      paddingBottom: '12px',
                    }}
                  >
                    <div className="inline-flex items-center transition-colors gap-2">
                      {getColumnLabel(key)}
                      {renderSortIcon(key)}
                    </div>
                  </th>
                );
              })}
          </tr>

        </thead>
        <tbody className={`${darkMode ? 'bg-gray-800 divide-gray-700' : 'bg-white divide-gray-200'} divide-y`}>
          {metrics.length === 0
            ? Array.from({ length: 10 }).map((_, idx) => (
              <tr key={`dummy-${idx}`} className={`${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'} cursor-pointer animate-pulse ${darkMode ? 'border-b border-gray-600' : 'border-b border-gray-200'}`}>
                {filteredColumns.map(({ key, align }) => {
                  const isFirstColumn = key === 'SCHOOL';
                  return (
                    <td
                      key={key}
                      className={`whitespace-nowrap ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} border-b ${darkMode ? 'border-gray-600' : 'border-gray-200'}`}
                      style={isFirstColumn
                        ? {
                          width: schoolWidth,
                          zIndex: 1,
                          backgroundColor: darkMode ? '#1f2937' : '#ffffff',
                          position: 'sticky',
                          left: 0,
                          paddingLeft: '4px',
                          paddingRight: '4px',
                          paddingTop: '12px',
                          paddingBottom: '12px',
                          borderBottom: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                          borderRight: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                        }
                        : {
                          width: kpiWidth,
                          paddingLeft: '20px',
                          paddingRight: '20px',
                          paddingTop: '12px',
                          paddingBottom: '12px',
                        }
                      }
                    >
                      <div className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-300'}`}>
                        &nbsp;
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))
            : sortedMetrics.map((school) => (
              <tr
                key={school.siteId}
                className={`${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-50'} cursor-pointer ${darkMode ? 'border-b border-gray-600' : 'border-b border-gray-200'}`}
              >
                {filteredColumns.map(({ key, align }) => {
                  const isFirstColumn = key === 'SCHOOL';
                  const renderData = getRenderValue(school, key);
                  const isClickable = key !== 'SCHOOL';

                  return (
                    <td
                      key={`${school.siteId}-${key}`}
                      className={`whitespace-nowrap ${align === 'right' ? 'text-right' : align === 'center' ? 'text-center' : 'text-left'} border-b ${darkMode ? 'border-gray-600' : 'border-gray-200'} ${isClickable ? 'cursor-pointer' : ''}`}
                      style={isFirstColumn
                        ? {
                          width: schoolWidth,
                          zIndex: 1,
                          backgroundColor: darkMode ? '#1f2937' : '#ffffff',
                          position: 'sticky',
                          left: 0,
                          paddingLeft: '16px',
                          paddingRight: '16px',
                          paddingTop: '12px',
                          paddingBottom: '12px',
                          borderBottom: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                          borderRight: `1px solid ${darkMode ? '#4b5563' : '#e5e7eb'}`,
                        }
                        : {
                          width: kpiWidth,
                          paddingLeft: '20px',
                          paddingRight: '20px',
                          paddingTop: '12px',
                          paddingBottom: '12px',
                        }
                      }
                      onClick={
                        isFirstColumn
                          ? undefined
                          : () => onSchoolClick(school.siteId, (KPI_TYPES as any)[key], school.schoolName)
                      }
                    >
                      {isFirstColumn ? (
                        <div className="flex items-center">
                          <div className={`text-sm font-medium ${darkMode ? 'text-gray-200' : 'text-gray-900'}`}>
                            {typeof renderData === 'string' ? renderData : renderData.value}
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`text-sm ${typeof renderData === 'string' ? '' : renderData.color}`}
                        >
                          {typeof renderData === 'string' ? renderData : renderData.value}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
};

export default SchoolPerformanceTable;
