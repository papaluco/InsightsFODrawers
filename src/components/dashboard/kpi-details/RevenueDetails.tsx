import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import { RevenuePayload } from '../../../types';
import { formatCurrency, formatDecimal } from './shared/utils/formatting';
import { buildRevenueSummary } from '../../../utility/kpiSummaries';
import KpiOverviewPanel from './shared/KpiOverviewPanel';
import { formatSignedDifference } from '../../../utility/kpiDifference';

interface RevenueDetailsProps {
  revenueDetails: RevenuePayload;
  dateRange: {
    start: Date;
    end: Date;
  };
}

export const RevenueDetails: React.FC<RevenueDetailsProps> = ({ revenueDetails }) => {
  const darkMode = useStore((state) => state.darkMode);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);
  const [isMealsExpanded, setIsMealsExpanded] = useState(true);
  const [isAlcExpanded, setIsAlcExpanded] = useState(true);
  const [isOtherExpanded, setIsOtherExpanded] = useState(true);

  const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
  const statusId = revenueDetails?.benchmarkStatusId;

  // Row hierarchy: plain rows < subtotals (semibold, gray-50) < grand totals (bold, gray-100)
  const subtotalRowClass = `font-semibold ${darkMode ? 'bg-gray-700/40' : 'bg-gray-50'}`;
  const grandTotalRowClass = `font-bold ${darkMode ? 'bg-gray-700/70' : 'bg-gray-100'}`;

  // Wording is shared with RevenueExportAdapter; the section totals below feed the tail
  // of the sentence, so no extra call is made for it.
  const summaryParts = buildRevenueSummary({
    actual: revenueDetails?.totalRevenue ?? 0,
    benchmark: revenueDetails?.benchmark ?? 0,
    difference: revenueDetails?.revenueDifference ?? 0,
    totalMeals: revenueDetails?.totalMeals,
    totalAlaCarte: revenueDetails?.totalAlaCarte,
    totalOther: revenueDetails?.totalOther,
    format: formatCurrency,
  });

  return (
    <div className="space-y-6">

      {/* Revenue Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Revenue Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isOverviewExpanded && (
          <KpiOverviewPanel
            actualLabel="Actual Revenue"
            actualValue={formatCurrency(revenueDetails?.totalRevenue)}
            benchmarkLabel="Expected Revenue"
            benchmarkValue={formatCurrency(revenueDetails?.benchmark)}
            differenceValue={formatSignedDifference(revenueDetails?.revenueDifference, formatCurrency)}
            differenceSubValue={`(${formatSignedDifference(revenueDetails?.revenueDifferencePercentage, formatDecimal)}%)`}
            benchmarkStatusId={statusId}
            summaryParts={summaryParts}
            darkMode={darkMode}
          />
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* Meals */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsMealsExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Meals
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isMealsExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isMealsExpanded && (
          <div className={`rounded-lg overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <table className="min-w-full">
              <thead className={darkMode ? 'bg-gray-800' : 'bg-gray-100'}>
                <tr>
                  <th className={`px-4 py-3 text-left text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Category
                  </th>
                  <th className={`px-4 py-3 text-right text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Revenue
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Meal Sales (Free)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentFree.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Meal Sales (Reduced)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentReduced.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Meal Sales (Paid)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentPaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={subtotalRowClass}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Total Student Meal Sales</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.totalStudentMealSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Reimbursable (Free)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentReimbursableFree.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Reimbursable (Reduced)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentReimbursableReduced.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Reimbursable (Paid)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentReimbursablePaid.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={subtotalRowClass}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Total Student Meal Reimbursement</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.totalStudentMealReimbursement.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Adult</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.adult.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={grandTotalRowClass}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Total Meals</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.totalMeals.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* A La Carte Sales */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsAlcExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          A la Carte (ALC)
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isAlcExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isAlcExpanded && (
          <div className={`rounded-lg overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <table className="min-w-full">
              <thead className={darkMode ? 'bg-gray-800' : 'bg-gray-100'}>
                <tr>
                  <th className={`px-4 py-3 text-left text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Category
                  </th>
                  <th className={`px-4 py-3 text-right text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Revenue
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Breakfast Items</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentBreakfastItemsAlaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Lunch Items</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentLunchItemsAlaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Snack Items</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentSnackItemsAlaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student Supper Items</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentSupperItemsAlaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Student (Second Meal)</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.studentSecondMeal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Adult Items</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.adultItems.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={grandTotalRowClass}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Total A La Carte</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.totalAlaCarte.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* Other */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOtherExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Other
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOtherExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isOtherExpanded && (
          <div className={`rounded-lg overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
            <table className="min-w-full">
              <thead className={darkMode ? 'bg-gray-800' : 'bg-gray-100'}>
                <tr>
                  <th className={`px-4 py-3 text-left text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Category
                  </th>
                  <th className={`px-4 py-3 text-right text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                    Revenue
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Tax</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.tax.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Additional Income</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.additionalIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
                <tr className={grandTotalRowClass}>
                  <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>Total Other</td>
                  <td className={`px-4 py-3 text-sm text-right ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                    ${revenueDetails?.totalOther.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
