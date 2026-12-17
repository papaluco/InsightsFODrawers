import React, { useState, useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import type { ReimbursablesRegionResponse } from '../../../types/dashboard';
import { getKpiTableStyles, KPI_TABLE_TD, KPI_TABLE_TH } from './shared/utils/tableStyles';
import { formatCurrency, formatDecimal } from './shared/utils/formatting';
import KpiOverviewPanel from './shared/KpiOverviewPanel';
import { formatSignedDifference } from '../../../utility/kpiDifference';

interface ReimbursablesDetailsProps {
  reimbursablesDetails: ReimbursablesRegionResponse;
  dateRange: {
    start: Date;
    end: Date;
  };
}

export const ReimbursablesDetails: React.FC<ReimbursablesDetailsProps> = ({ reimbursablesDetails }) => {
  const darkMode = useStore((state) => state.darkMode);
  const [isTotalExpanded, setIsTotalExpanded] = useState(true);
  const [isBreakdownExpanded, setIsBreakdownExpanded] = useState(true);

  const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
  const styles = getKpiTableStyles(darkMode);
  const reimbursablesData = reimbursablesDetails.reimbursablesRegion;

  const categoryBreakdown = useMemo(() => {
    if (!reimbursablesData) return [];
    const total = reimbursablesData.totalStudentReimbursable;
    return [
      {
        name: 'Free',
        amount: reimbursablesData.studentReimbursableFree,
        percentage: total > 0 ? (reimbursablesData.studentReimbursableFree / total) * 100 : 0,
        color: 'bg-blue-500',
      },
      {
        name: 'Reduced',
        amount: reimbursablesData.studentReimbursableReduced,
        percentage: total > 0 ? (reimbursablesData.studentReimbursableReduced / total) * 100 : 0,
        color: 'bg-purple-500',
      },
      {
        name: 'Paid',
        amount: reimbursablesData.studentReimbursablePaid,
        percentage: total > 0 ? (reimbursablesData.studentReimbursablePaid / total) * 100 : 0,
        color: 'bg-amber-500',
      },
    ];
  }, [reimbursablesData]);

  if (!reimbursablesData) {
    return <div>No Reimbursables data available</div>;
  }

  const statusId = reimbursablesData.benchmarkStatusId;

  return (
    <div className="space-y-6">
      {/* Reimbursables Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsTotalExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Reimbursement Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isTotalExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isTotalExpanded && (
          <KpiOverviewPanel
            actualLabel="Actual Reimbursement"
            actualValue={formatCurrency(reimbursablesData.totalStudentReimbursable)}
            benchmarkLabel="Expected Reimbursement"
            benchmarkValue={formatCurrency(reimbursablesData.benchmark)}
            differenceValue={formatSignedDifference(reimbursablesData.reimbursablesDifference, formatCurrency)}
            differenceSubValue={`(${formatSignedDifference(reimbursablesData.reimbursablesDifferencePercentage, formatDecimal)}%)`}
            benchmarkStatusId={statusId}
            darkMode={darkMode}
          />
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* Reimbursement Breakdown by Category */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsBreakdownExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Reimbursement Breakdown
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isBreakdownExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isBreakdownExpanded && (
          <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
            <table className="min-w-full">
              <thead className={styles.headerBg}>
                <tr>
                  <th className={`${KPI_TABLE_TH} text-left ${styles.textMuted}`}>
                    Category
                  </th>
                  <th className={`${KPI_TABLE_TH} text-right ${styles.textMuted}`}>
                    Reimbursement Amount
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${styles.divide}`}>
                {categoryBreakdown.map((category) => (
                  <tr key={category.name} className={styles.rowHover}>
                    <td className={`${KPI_TABLE_TD} ${styles.textBody}`}>{category.name}</td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      ${category.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
                <tr className={`font-bold ${styles.aggregateRow}`}>
                  <td className={`${KPI_TABLE_TD} ${styles.textBody}`}>Total Reimbursement</td>
                  <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                    ${reimbursablesData.totalStudentReimbursable.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
