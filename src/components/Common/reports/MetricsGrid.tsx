import React from "react";
import KpiSummaryCard from "../KpiSummaryCard";

interface Metric {
  label: string;
  value: string;
  subValue?: React.ReactNode;
  textColor?: string;
}

interface MetricsGridProps {
  metrics: Metric[];
  darkMode: boolean;
  /** Pin the grid to a fixed column count (e.g. 3 for a 6-metric header that must read
   *  as two rows of three). Omit for the responsive 2-up / 3-up default. */
  columns?: 2 | 3;
  /** Plain-language summary rendered below the cards — mirrors KpiOverviewPanel. */
  description?: React.ReactNode;
}

const FIXED_COLUMNS: Record<number, string> = {
  2: "grid-cols-2",
  3: "grid-cols-3",
};

const MetricsGrid: React.FC<MetricsGridProps> = ({
  metrics,
  darkMode,
  columns,
  description,
}) => {
  const columnClass = columns ? FIXED_COLUMNS[columns] : "grid-cols-2 md:grid-cols-3";

  return (
    <div className="space-y-3">
      {/* Grid items stretch by default; auto-rows-fr keeps a 6-card grid's second row the
          same height as its first, so one card with a sub value levels the whole section. */}
      <div className={`grid ${columnClass} auto-rows-fr gap-3`}>
        {metrics.map((metric) => (
          <KpiSummaryCard
            key={metric.label}
            title={metric.label}
            value={metric.value}
            subValue={metric.subValue}
            valueColor={metric.textColor}
            darkMode={darkMode}
          />
        ))}
      </div>

      {description && (
        <p className={`text-sm ${darkMode ? "text-gray-300" : "text-gray-600"}`}>
          {description}
        </p>
      )}
    </div>
  );
};

export default MetricsGrid;
