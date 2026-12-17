import React from "react";
import type { MeqBreakdownRow } from "./utils/mealEquivalents";
import type { MplhStyles } from "./types";

interface IMeqBreakdownProps {
  rows: MeqBreakdownRow[];
  totalMeq: number;
  darkMode: boolean;
  styles: MplhStyles;
}

/**
 * @Component MeqBreakdown
 * @parent MplhDetails
 *
 * "Category x factor = MEQ" table for the school drill-down, mirroring the MEQs drawer
 * (MEQDetails) so the MPLH numerator is explained the same way in both places.
 */
const MeqBreakdown: React.FC<IMeqBreakdownProps> = ({ rows, totalMeq, darkMode, styles }) => {
  const headerCell = `px-4 py-2.5 text-xs font-semibold uppercase tracking-wider ${styles.textMuted}`;
  const bodyCell = `px-4 py-3 text-sm ${styles.textBody}`;
  // Brand accent on the computed MEQ figures so they read as the answer to each row
  const meqValueColor = darkMode ? "text-indigo-400" : "text-indigo-600";
  const operatorColor = darkMode ? "text-gray-500" : "text-gray-400";

  return (
    <div className={`rounded-lg overflow-hidden border ${styles.border}`}>
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className={styles.headerBg}>
            <tr>
              <th className={`${headerCell} text-left w-1/2`}>Meal Categories</th>
              {/* Operator columns are label-free — the symbol lives in each row */}
              <th className={`${headerCell} text-center`} aria-hidden="true" />
              <th className={`${headerCell} text-center`}>Conversion Factors</th>
              <th className={`${headerCell} text-center`} aria-hidden="true" />
              <th className={`${headerCell} text-right`}>MEQ</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${styles.divide}`}>
            {rows.map((row, index) => (
              <tr key={index} className={styles.rowHover}>
                <td className={`${bodyCell} font-semibold`}>{row.mealCategory}</td>
                <td className={`px-4 py-3 text-sm text-center ${operatorColor}`}>{row.symbolText}</td>
                <td className={`${bodyCell} text-center`}>{row.factor?.toFixed(2)}</td>
                <td className={`px-4 py-3 text-sm text-center ${operatorColor}`}>=</td>
                <td className={`px-4 py-3 text-sm text-right font-semibold ${meqValueColor}`}>
                  {Math.round(row.meq).toLocaleString()} MEQ
                </td>
              </tr>
            ))}

            <tr className={`${styles.aggregateRow} font-semibold`}>
              <td className={`px-4 py-3 text-sm ${styles.textBody}`}>Total</td>
              <td className="px-4 py-3" />
              <td className="px-4 py-3" />
              <td className="px-4 py-3" />
              <td className={`px-4 py-3 text-sm text-right ${meqValueColor}`}>
                {Math.round(totalMeq).toLocaleString()} MEQ
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

MeqBreakdown.displayName = "MeqBreakdown";

export default React.memo(MeqBreakdown);
