import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useStore } from '../../../store/useStore';
import { MealEquivalentResponse, RevenuePerMeqPayload } from '../../../types';
import AnalyticsTable, { Column } from '../../Common/analytics-table/AnalyticsTable';
import { formatCurrency, formatDecimal, formatInteger } from './shared/utils/formatting';
import { buildRevenuePerMeqSummary } from '../../../utility/kpiSummaries';
import KpiOverviewPanel from './shared/KpiOverviewPanel';
import { MEQDetails } from './MEQDetails';
import { formatSignedDifference } from '../../../utility/kpiDifference';

// NXT-80220. Same structure as RevenueDetails: a collapsible overview (3 summary cards + summary
// sentence), then a collapsible table, with About This Metric rendered by KPIDetailsPanel.

interface RevenuePerMeqDetailsProps {
  details: RevenuePerMeqPayload;
  /** The MEQs response behind Total MEQs; its breakdown is left out when there is none */
  meqsResponse?: MealEquivalentResponse;
}

const EM_DASH = '—';

export const RevenuePerMeqDetails: React.FC<RevenuePerMeqDetailsProps> = ({ details, meqsResponse }) => {
  const darkMode = useStore((state) => state.darkMode);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(true);

  const headingColor = darkMode ? 'text-gray-200' : 'text-gray-700';
  const operatorColor = darkMode ? 'text-gray-500' : 'text-gray-400';

  // Derived on the client from existing Revenue and MEQs data (NXT-80220: "uses existing data only")
  const { totalRevenue, totalMeqs, benchmark, benchmarkStatusId } = details;
  const hasMeqs = totalMeqs > 0;
  const hasData = totalRevenue !== 0 || totalMeqs !== 0;
  const hasBenchmark = benchmark > 0;
  const actual = hasMeqs ? totalRevenue / totalMeqs : null;
  const difference = actual !== null && hasBenchmark ? actual - benchmark : null;
  const differencePercentage = difference !== null ? (difference / benchmark) * 100 : null;

  const summaryParts = buildRevenuePerMeqSummary({
    actual,
    benchmark,
    hasBenchmark,
    totalRevenue,
    studentMealSales: details.totalStudentMealSales,
    studentMealReimbursement: details.totalStudentMealReimbursement,
    totalMeqs,
    formatCurrency,
    formatCount: formatInteger,
  });


  // Each revenue group comes from the Revenue KPI details. Student meal sales and reimbursement are one
  // "Student Meals" row because the same MEQs cover both, so they can't be split between them.
  const groups: { label: string; revenue: number }[] = [
    { label: "Student Meals", revenue: details.totalStudentMealSales + details.totalStudentMealReimbursement },
    { label: "Adult", revenue: details.adult },
    { label: "A la Carte", revenue: details.totalAlaCarte },
    { label: "Other", revenue: details.totalOther },
  ];
  const toRow = (label: string, revenue: number, perMeqValue: number | null, isTotal = false) => ({
    source: label,
    revenue: formatCurrency(revenue),
    meqs: formatInteger(totalMeqs),
    perMeq: perMeqValue !== null ? formatCurrency(perMeqValue) : EM_DASH,
    percent: isTotal
      ? hasData ? "100%" : EM_DASH
      : totalRevenue !== 0 ? `${formatDecimal((revenue / totalRevenue) * 100)}%` : EM_DASH,
    isTotal,
  });
  const rows = [
    ...groups.map((g) => toRow(g.label, g.revenue, hasMeqs ? g.revenue / totalMeqs : null)),
    // Total row matches Total Revenue and the Overview
    toRow("Total", totalRevenue, actual, true),
  ];

  // Operator columns carry no header text; the symbol lives in each row (as in MEQDetails)
  const operator = (symbol: string) => () => <span className={operatorColor}>{symbol}</span>;
  const columns: Column[] = [
    { key: "source", label: "Revenue Source" },
    { key: "revenue", label: "Revenue", align: "right" },
    { key: "div", label: "", align: "center", render: operator("÷") },
    { key: "meqs", label: "Total MEQs", align: "right" },
    { key: "eq", label: "", align: "center", render: operator("=") },
    { key: "perMeq", label: "Per MEQ", align: "right" },
    { key: "percent", label: "% of Total", align: "right" },
  ];

  return (
    <div className="space-y-6">

      {/* Revenue per MEQ Overview */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => setIsOverviewExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          Revenue per MEQ Overview
          <ChevronRight className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOverviewExpanded ? 'rotate-90' : ''}`} />
        </button>
        {isOverviewExpanded && (
          <KpiOverviewPanel
            actualLabel="Actual Revenue per MEQ"
            actualValue={actual !== null ? formatCurrency(actual) : EM_DASH}
            benchmarkValue={formatCurrency(benchmark)}
            differenceValue={difference !== null ? formatSignedDifference(difference, formatCurrency) : EM_DASH}
            differenceSubValue={
              differencePercentage !== null
                ? `(${formatSignedDifference(differencePercentage, formatDecimal)}%)`
                : undefined
            }
            benchmarkStatusId={benchmarkStatusId}
            summaryParts={summaryParts}
            darkMode={darkMode}
          />
        )}
      </div>

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      {/* Revenue per MEQ Breakdown: each revenue group ÷ Total MEQs.
          AnalyticsTable is the shared table the Inventory KPIs use (collapsible heading, header cells,
          row hover, total-row styling); the ÷ and = columns follow MEQDetails (label-free, muted). */}
      <AnalyticsTable
        title="Revenue per MEQ Breakdown"
        columns={columns}
        data={rows}
        darkMode={darkMode}
        isTotalRow={(row) => row.isTotal === true}
      />

      {/* What Total MEQs is made of: the MEQs drawer's own table, closed by default */}
      {meqsResponse && (
        <>
          <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />
          <MEQDetails meqsResponse={meqsResponse} collapsible />
        </>
      )}

    </div>
  );
};
