import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import type { AlaCarteRegionResponse } from '../../../types/dashboard';
import { getKpiTableStyles, KPI_TABLE_TD, KPI_TABLE_TH } from './shared/utils/tableStyles';
import { formatCurrency, formatDecimal } from './shared/utils/formatting';
import KpiOverviewPanel from './shared/KpiOverviewPanel';
import { formatSignedDifference } from '../../../utility/kpiDifference';

const fmt = (v?: number) =>
  `$${(v ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface AlaCarteDetailsProps {
  alaCarteDetails: AlaCarteRegionResponse;
  dateRange: {
    start: Date;
    end: Date;
  };
}

export const AlaCarteDetails: React.FC<AlaCarteDetailsProps> = ({ alaCarteDetails }) => {
  const darkMode = useStore((state) => state.darkMode);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState(true);

  const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
  const styles = getKpiTableStyles(darkMode);
  const alacarteData = alaCarteDetails.alacarteRegion;

  if (!alacarteData) {
    return <div>No A La Carte data available</div>;
  }

  const statusId = alacarteData.benchmarkStatusId;

  const breakdown = [
    { label: 'Breakfast Items', value: alacarteData.studentBreakfastItemsAlaCarte },
    { label: 'Lunch Items',     value: alacarteData.studentLunchItemsAlaCarte },
    { label: 'Snack Items',     value: alacarteData.studentSnackItemsAlaCarte },
    { label: 'Supper Items',    value: alacarteData.studentSupperItemsAlaCarte },
    { label: 'Second Meal',     value: alacarteData.studentSecondMeal },
    { label: 'Adult Items',     value: alacarteData.adultItems },
  ];

  return (
    <div className="space-y-6">
      {/* A La Carte Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          A La Carte Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isOverviewExpanded && (
          <KpiOverviewPanel
            actualLabel="Actual A La Carte"
            actualValue={formatCurrency(alacarteData?.totalAlaCarte)}
            benchmarkLabel="Expected A La Carte"
            benchmarkValue={formatCurrency(alacarteData?.benchmark)}
            differenceValue={formatSignedDifference(alacarteData?.alaCarteDifference, formatCurrency)}
            differenceSubValue={`(${formatSignedDifference(alacarteData?.alaCarteDifferencePercentage, formatDecimal)}%)`}
            benchmarkStatusId={statusId}
            darkMode={darkMode}
          />
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* A La Carte Breakdown by Meal Type */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsBreakdownExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          A La Carte (ALC)
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isBreakdownExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isBreakdownExpanded && (
          <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
            <table className="min-w-full">
              <thead className={styles.headerBg}>
                <tr>
                  <th className={`${KPI_TABLE_TH} text-left ${styles.textMuted}`}>
                    Meal Type
                  </th>
                  <th className={`${KPI_TABLE_TH} text-right ${styles.textMuted}`}>
                    A La Carte Sales
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${styles.divide}`}>
                {breakdown.map((row) => (
                  <tr key={row.label} className={styles.rowHover}>
                    <td className={`${KPI_TABLE_TD} ${styles.textBody}`}>{row.label}</td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {fmt(row.value)}
                    </td>
                  </tr>
                ))}
                <tr className={`font-bold ${styles.aggregateRow}`}>
                  <td className={`${KPI_TABLE_TD} ${styles.textBody}`}>Total A La Carte</td>
                  <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                    {fmt(alacarteData.totalAlaCarte)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
