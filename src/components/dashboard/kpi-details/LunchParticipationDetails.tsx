import React from 'react';
import { useStore } from '../../../store/useStore';
import { MealADPDetailData } from '../../../types';
import { getTextColor } from '../../../utility/benchmarkStatusColor';
import {
  getKpiTableStyles,
  KPI_TABLE_TD,
  KPI_TABLE_TH,
} from './shared/utils/tableStyles';


interface LunchParticipationDetailsProps {
  data: MealADPDetailData;
  dateRange: {
    start: Date;
    end: Date;
  };
  /** Participation benchmark for this meal type — drives the Total row's ADP % colour. */
  benchmark?: number;
  /** Three-state status resolved by the drawer, so the table agrees with the summary header. */
  benchmarkStatusId?: number;
}

const COLUMNS: { key: string; label: string; align: 'left' | 'right' }[] = [
  { key: 'eligibilityType',        label: 'Students',        align: 'left'  },
  { key: 'enrolled',               label: 'Enrolled',        align: 'right' },
  { key: 'ada',                    label: 'ADA',             align: 'right' },
  { key: 'meals',                  label: 'Meals',           align: 'right' },
  { key: 'adpCount',               label: 'ADP',             align: 'right' },
  { key: 'adpPercentage',          label: 'ADP %',           align: 'right' },
  { key: 'participationPercentage', label: 'Participation %', align: 'right' },
];

const ALIGN_CLASS: Record<'left' | 'right', string> = {
  left: 'text-left',
  right: 'text-right',
};

export const LunchParticipationDetails: React.FC<LunchParticipationDetailsProps & { data: any }> = ({
  data,
  benchmark,
  benchmarkStatusId,
}) => {
  const darkMode = useStore((state) => state.darkMode);
  const styles = getKpiTableStyles(darkMode);
  // Same helper MPLH / PNA / ENP colour through, so the palette can never drift.
  const totalAdpColor = getTextColor(benchmarkStatusId, darkMode, 'primary');
  const mealMetrics = transformData(data);

  function transformData(data: any) {
    return [
      {
        eligibilityType: "Free",
        enrolled: data.freeEnrolled,
        ada: data.freeADA,
        meals: data.freeMeals,
        adpCount: data.freeADP,
        adpPercentage: data.freeADPPercentage,
        participationPercentage: data.freeParticipationPercentage,
      },
      {
        eligibilityType: "Reduced",
        enrolled: data.reducedEnrolled,
        ada: data.reducedADA,
        meals: data.reducedMeals,
        adpCount: data.reducedADP,
        adpPercentage: data.reducedADPPercentage,
        participationPercentage: data.reducedParticipationPercentage,
      },
      {
        eligibilityType: "Paid",
        enrolled: data.paidEnrolled,
        ada: data.paidADA,
        meals: data.paidMeals,
        adpCount: data.paidADP,
        adpPercentage: data.paidADPPercentage,
        participationPercentage: data.paidParticipationPercentage,
      },
      {
        eligibilityType: "Total",
        enrolled: data.totalEnrolled,
        ada: data.totalADA,
        meals: data.totalMeals,
        adpCount: data.totalADP,
        adpPercentage: data.totalADPPercentage,
        participationPercentage: data.totalParticipationPercentage,
      },
    ];
  }


  return (
    <div className="space-y-3">
      <h3 className={`text-base font-semibold ${styles.sectionHeading}`}>
        Participation Overview
      </h3>

      {/* Metrics Table */}
      <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead className={styles.headerBg}>
              <tr>
                {COLUMNS.map((col) => (
                  <th
                    key={col.key}
                    className={`${KPI_TABLE_TH} ${ALIGN_CLASS[col.align]} ${styles.textMuted}`}
                  >
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={`divide-y ${styles.divide}`}>
              {mealMetrics?.map((metric) => {
                const isTotal = metric.eligibilityType === 'Total';
                return (
                  <tr
                    key={metric.eligibilityType}
                    className={isTotal ? `font-bold ${styles.aggregateRow}` : styles.rowHover}
                  >
                    <td className={`${KPI_TABLE_TD} ${styles.textBody}`}>
                      {metric.eligibilityType}
                    </td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {metric.enrolled.toLocaleString()}
                    </td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {metric.ada.toLocaleString()}
                    </td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {metric.meals.toLocaleString()}
                    </td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {metric.adpCount.toLocaleString()}
                    </td>
                    <td
                      className={`${KPI_TABLE_TD} text-right ${
                        isTotal ? `font-medium ${totalAdpColor}` : styles.textBody
                      }`}
                      title={
                        isTotal && benchmark != null && benchmark > 0
                          ? `Benchmark ${benchmark}%`
                          : undefined
                      }
                    >
                      {metric.adpPercentage}%
                    </td>
                    <td className={`${KPI_TABLE_TD} text-right ${styles.textBody}`}>
                      {metric.participationPercentage}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
