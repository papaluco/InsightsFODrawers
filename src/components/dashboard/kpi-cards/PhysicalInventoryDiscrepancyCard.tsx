import React from 'react';
import { useStore } from '../../../store/useStore';
import { useInsightsColors } from '../../../contexts/InsightsDisplayPreferencesContext';
import { BaseKPICard } from './BaseKPICard';
import {
  currencyFormatStrategy,
  percentageFormatStrategy,
} from './formatStrategies';
import { resolvePerformanceStrategy } from './performanceStrategy';
import { KPICardProps } from './types';
import { formatCurrencyWithParentheses } from '../../../utility';

export const PhysicalInventoryDiscrepancyCard: React.FC<KPICardProps> = ({
  kpi,
  onClick,
  kpiError,
}) => {
  const { darkMode, physicalInventoryDiscrepancyInfo } = useStore();
  const userColors = useInsightsColors();

  const totalNetDiscrepancy =
    physicalInventoryDiscrepancyInfo?.totalNetDiscrepancy ?? 0;
  const totalNetDiscrepancyByBenchmark =
    physicalInventoryDiscrepancyInfo?.totalNetDiscrepancyByBenchmark ?? 0;
  const benchMark = physicalInventoryDiscrepancyInfo?.benchmark ?? 0;
  const discrepancyPercentageOfTotalInv =
    physicalInventoryDiscrepancyInfo?.discrepancyPercentageOfTotalInv ?? 0;
  const benchmarkStatusId = physicalInventoryDiscrepancyInfo?.benchmarkStatusId;

  /* ---------------------------------- */
  /* Format Strategies                  */
  /* ---------------------------------- */

  const currencyFormatter = currencyFormatStrategy;
  const percentageFormatter = percentageFormatStrategy;

  const formattedValue = formatCurrencyWithParentheses(totalNetDiscrepancy);
  const formattedTotalNetDiscrepancyByBenchmarkValue =
    formatCurrencyWithParentheses(totalNetDiscrepancyByBenchmark);

  const formattedPercentage = percentageFormatter.format(
    discrepancyPercentageOfTotalInv,
  );
  const formattedBenchmark = percentageFormatter.format(benchMark);

  /* ---------------------------------- */
  /* Footer Content                     */
  /* ---------------------------------- */

  const footerContent = (
    <div className="mt-4 space-y-2">
      <div className="flex justify-between text-sm">
        <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>
          Expected
        </span>
        <span
          className={`font-medium ${
            darkMode ? 'text-gray-300' : 'text-gray-700'
          }`}
        >
          ≤ {formattedTotalNetDiscrepancyByBenchmarkValue}
        </span>
      </div>

      <div className="text-xs text-gray-500 text-right">
        ≤ {formattedBenchmark} of Total Inv. Value
      </div>
    </div>
  );

  /* ---------------------------------- */
  /* Custom Value Block                 */
  /* ---------------------------------- */

  const customValueBlock = (
    <div>
      <div className="text-3xl font-bold">{formattedValue}</div>
      <div className="text-sm text-gray-500 mt-1">
        ({formattedPercentage} of Total Inventory)
      </div>
    </div>
  );

  /* ---------------------------------- */
  /* Render Using BaseKPICard           */
  /* ---------------------------------- */

  return (
    <BaseKPICard
      kpi={kpi}
      value={totalNetDiscrepancy}
      expectedBenchmark={formattedTotalNetDiscrepancyByBenchmarkValue}
      status={benchmarkStatusId}
      formatStrategy={currencyFormatter}
      performanceStrategy={resolvePerformanceStrategy(userColors)}
      footerContent={kpiError ? undefined : footerContent}
      valueContent={customValueBlock}
      onClick={onClick}
      kpiError={kpiError}
    />
  );
};
