import React, { useRef, useState } from 'react';
import { useStore } from '../../../store/useStore';
import {
  ChevronRight,
  InfoIcon
} from 'lucide-react';
import { WasteMetrics } from '../../../types';
import { createPortal } from 'react-dom';
import { TooltipContent } from '../../menu-planner/infoCard';
import { formatCurrency, formatDecimal, formatInteger, formatPercentage } from './shared/utils/formatting';
import KpiOverviewPanel from './shared/KpiOverviewPanel';
import { formatSignedDifference } from '../../../utility/kpiDifference';
import { buildWasteSummary } from '../../../utility/kpiSummaries';
import { getWasteActual, isWasteInPercent } from '../../../utility/wasteDisplay';

interface FoodWasteDetailsProps {
  metrics: WasteMetrics;
  dateRange: {
    start: Date;
    end: Date;
  };
}

export const FoodWasteDetails: React.FC<FoodWasteDetailsProps> = ({
  metrics,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const [showInfo, setShowInfo] = useState(false);
  const [isProductionExpanded, setIsProductionExpanded] = useState(true);
  const [isFinancialExpanded, setIsFinancialExpanded] = useState(true);
  const producedRef = useRef<HTMLDivElement | null>(null);
  const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
  // Waste is "lower is better", so the colour stays with the backend's verdict whenever
  // a benchmark is configured; the sign below always reflects the number itself.
  const statusId = metrics?.benchmarkStatusId;
  // Same expression the Produced row renders, so the sentence quotes the displayed figure
  const producedPortions =
    (metrics?.carryOverInPortion || 0) + (metrics?.producedPortion || 0) - (metrics?.carryoverPortion || 0);

  // District setting (DateFilter): % or $ for actual, expected and difference
  const isPercent = isWasteInPercent(metrics);
  const formatWaste = isPercent ? formatPercentage : formatCurrency;

  const summaryParts = buildWasteSummary({
    producedPortions,
    servedPortions: metrics?.servedPortion,
    returnedPortions: metrics?.returnToStockPortion,
    wastePortions: metrics?.totalWastePortion,
    wastePercentage: metrics?.totalWastePercentage,
    actualWaste: metrics?.totalWasteValueDecimal,
    expectedWaste: metrics?.benchmark,
    difference: metrics?.wasteDifference,
    isPercent,
    formatCurrency,
    formatPercent: formatPercentage,
    formatCount: formatInteger,
  });

  return (
    <div className="space-y-6">
      {/* Production Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsProductionExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Production Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isProductionExpanded ? 'rotate-90' : ''}`} />
        </button>

        {isProductionExpanded && (
          <>
            <KpiOverviewPanel
              actualLabel="Actual Waste"
              actualValue={formatWaste(getWasteActual(metrics))}
              benchmarkLabel="Expected Waste"
              benchmarkValue={formatWaste(metrics?.benchmark)}
              differenceValue={formatSignedDifference(metrics?.wasteDifference, formatWaste)}
              differenceSubValue={isPercent ? undefined : `(${formatSignedDifference(metrics?.wasteDifferencePercentage, formatDecimal)}%)`}
              benchmarkStatusId={statusId}
              summaryParts={summaryParts}
              darkMode={darkMode}
            />

            <div className={`rounded-lg overflow-hidden border ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className={darkMode ? 'bg-gray-800' : 'bg-gray-100'}>
                    <tr>
                      <th className={`px-4 py-3 text-left text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                        Category
                      </th>
                      <th className={`px-4 py-3 text-right text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                        Portions
                      </th>
                      <th className={`px-4 py-3 text-right text-xs font-medium ${darkMode ? 'text-gray-400' : 'text-gray-500'} uppercase tracking-wider`}>
                        Percentage
                      </th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                    <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                      <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        Planned
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.plannedPortion?.toLocaleString()}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.plannedPercentage?.toLocaleString()}%
                      </td>
                    </tr>
                    <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                      <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        <div ref={producedRef} className="inline-flex items-center">
                          Produced
                          {(metrics.carryOverInPortion > 0 || metrics.carryoverPortion > 0) &&
                            <div
                              className='cursor-pointer'
                              onClick={() => setShowInfo((prev) => !prev)}
                            >
                              <InfoIcon className={`h-4 w-4 ${darkMode ? 'text-indigo-400' : 'text-indigo-600'} ml-1`} style={{ width: "20px", height: "20px", color: "#4338CA" }} />
                            </div>
                          }
                        </div>
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {((metrics.carryOverInPortion || 0) + (metrics.producedPortion || 0) - (metrics.carryoverPortion || 0)).toLocaleString()}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.producedPercentage?.toLocaleString()}% <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>of Planned</span>
                      </td>
                    </tr>
                    <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                      <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        Served
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.servedPortion?.toLocaleString()}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        <div>{metrics.servedToPlannedPercentage?.toLocaleString()}% <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>of Planned</span></div>
                        <div>{metrics.servedToProducedPercentage?.toLocaleString()}% <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>of Produced</span></div>
                      </td>
                    </tr>
                    <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                      <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        Returned to Stock
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.returnToStockPortion?.toLocaleString()}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.returnToStockPercentage?.toFixed(2)}% <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>of Produced</span>
                      </td>
                    </tr>
                    <tr className={`${darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}`}>
                      <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        Total Waste
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.totalWastePortion?.toLocaleString()}
                      </td>
                      <td className={`px-4 py-3 text-right text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
                        {metrics.totalWastePercentage?.toFixed(2)}% <span className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>of Produced</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* Financial Impact */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsFinancialExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Financial Impact
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isFinancialExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isFinancialExpanded && (
          <div className={`flex items-center justify-between text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
            <span>Total value of wasted food</span>
            <span className={`font-medium ${darkMode ? 'text-gray-200' : 'text-gray-900'}`}>
              ${metrics?.totalWasteValueDecimal.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      

      {showInfo &&
        createPortal(
          <TooltipContent
            anchorRef={producedRef}
            onClose={() => setShowInfo(false)}
            darkMode={darkMode}
            metrics={metrics}
          />,
          document.body
        )}
    </div>
  );
};
