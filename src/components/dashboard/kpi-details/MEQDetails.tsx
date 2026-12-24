import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import { MealEquivalentResponse } from '../../../types';

interface MEQDetailsProps {
    meqsResponse: MealEquivalentResponse;
    dateRange?: {
        start: Date;
        end: Date;
    };
    /** Makes the heading open and close the table, starting closed (Revenue per MEQ drawer, NXT-80220) */
    collapsible?: boolean;
}

export const MEQDetails: React.FC<MEQDetailsProps> = ({ meqsResponse, collapsible = false }) => {
    const [isExpanded, setIsExpanded] = useState(!collapsible);
    const darkMode = useStore((state) => state.darkMode);

    const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
    const headerCell = `px-4 py-2.5 text-xs font-semibold uppercase tracking-wider ${darkMode ? 'text-gray-300' : 'text-gray-600'}`;
    const bodyCell = `px-4 py-3 text-sm ${darkMode ? 'text-gray-300' : 'text-gray-900'}`;
    // Brand accent on the computed MEQ figures so they read as the answer to each row
    const meqValueColor = darkMode ? 'text-indigo-400' : 'text-indigo-600';
    const operatorColor = darkMode ? 'text-gray-500' : 'text-gray-400';

    return (
        <div className="space-y-3">
            {collapsible ? (
                <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setIsExpanded((prev) => !prev)}
                    className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
                >
                    Meal Equivalents (MEQ)
                    <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`} />
                </button>
            ) : (
                <h3 className={`text-base font-semibold ${headingColor}`}>
                    Meal Equivalents (MEQ)
                </h3>
            )}

            {isExpanded && <div className={`border rounded-lg overflow-hidden ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                <div className="overflow-x-auto">
                    <table className="min-w-full">
                        <thead className={darkMode ? 'bg-gray-800' : 'bg-gray-100'}>
                            <tr>
                                <th className={`${headerCell} text-left w-1/2`}>
                                    Meal Categories
                                </th>
                                {/* Operator columns are label-free — the symbol lives in each row */}
                                <th className={`${headerCell} text-center`} aria-hidden="true" />
                                <th className={`${headerCell} text-center`}>
                                    Conversion Factors
                                </th>
                                <th className={`${headerCell} text-center`} aria-hidden="true" />
                                <th className={`${headerCell} text-right`}>
                                    MEQ
                                </th>
                            </tr>
                        </thead>
                        <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
                            {meqsResponse?.mealEquivalentList?.map((meal, index) => (
                                <tr
                                    key={index}
                                    // Matches AnalyticsTable (Inv. Value): untinted rows, hover only
                                    className={darkMode ? 'hover:bg-gray-700/50' : 'hover:bg-gray-50'}
                                >
                                    <td className={`${bodyCell} font-semibold`}>
                                        {meal.mealCategory}
                                    </td>
                                    <td className={`px-4 py-3 text-sm text-center ${operatorColor}`}>
                                        {meal.symbolText}
                                    </td>
                                    <td className={`${bodyCell} text-center`}>
                                        {meal?.mealEquivalentFactor}
                                    </td>
                                    <td className={`px-4 py-3 text-sm text-center ${operatorColor}`}>=</td>
                                    <td className={`px-4 py-3 text-sm text-right font-semibold ${meqValueColor}`}>
                                        {Math.round(meal.meq ?? 0).toLocaleString()} MEQ
                                    </td>
                                </tr>
                            ))}

                            {/* Total row tint matches AnalyticsTable's aggregateRow */}
                            <tr className={`${darkMode ? 'bg-gray-700/50' : 'bg-gray-50'} font-semibold`}>
                                <td className={`px-4 py-3 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-900'}`}>
                                    Total
                                </td>
                                <td className="px-4 py-3" />
                                <td className="px-4 py-3" />
                                <td className="px-4 py-3" />
                                <td className={`px-4 py-3 text-sm text-right ${meqValueColor}`}>
                                    {(meqsResponse?.totalMEQ ?? 0).toLocaleString()} MEQ
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>}
        </div>
    );
};
