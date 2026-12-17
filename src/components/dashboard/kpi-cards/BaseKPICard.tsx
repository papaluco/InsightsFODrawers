import React from "react";
import { AlertCircle } from "lucide-react";
import { useStore } from "../../../store/useStore";
import { useInsightsColors, useInsightsTrendSize } from "../../../contexts/InsightsDisplayPreferencesContext";
import { BaseCardLayout } from "./BaseCardLayout";
import { KPICardProps } from "./types";
import { resolveFormatStrategy, ValueFormatStrategy } from "./formatStrategies";
import {
  PerformanceStrategy,
  resolvePerformanceStrategy,
  kpiColors,
} from "./performanceStrategy";
import { getKpiDisplayLabel } from "../../../utility/kpiLabelMapper";

export const BaseKPICard: React.FC<KPICardProps> = ({
  kpi,
  value,
  valueContent,
  expectedBenchmark,
  formatStrategy: customFormatStrategy,
  performanceStrategy: customPerformanceStrategy,
  footerContent,
  onClick,
  status,
  kpiError,
}) => {
  const { darkMode } = useStore();
  const userColors = useInsightsColors();
  const trendSize = useInsightsTrendSize();
  const themeColors = kpiColors(darkMode);
  const formatStrategy: ValueFormatStrategy =
    customFormatStrategy ?? resolveFormatStrategy(kpi);
  const formatValue = (val: number | string) => formatStrategy.format(val);
  const performanceStrategy: PerformanceStrategy =
    customPerformanceStrategy ?? resolvePerformanceStrategy(userColors);
  const performance = performanceStrategy.resolve({
    status,
    darkMode,
    colors: userColors,
    trendSize,
  });

  const defaultFooter = (
    <div className="mt-4 space-y-2">
      <div className="flex justify-between text-sm">
       <span className={darkMode ? "text-gray-400" : "text-gray-500"}>
          {kpiError ? kpiError : "Expected"}
        </span>
        <span
          className={`font-medium ${kpiError ? (darkMode ? "text-gray-600 text-2xl -mt-2" : "text-gray-300 text-2xl -mt-2") : darkMode ? "text-gray-300" : "text-gray-700"}`}
        >
          {kpiError ? "—" : formatValue(expectedBenchmark)}
        </span>
      </div>
    </div>
  );

  const errorIndicator = (
    <AlertCircle
      className={`h-5 w-5 ${themeColors.red.text}`}
      aria-label={kpiError}
    />
  );

  const errorValueContent = (
    <span className={`text-3xl font-bold ${darkMode ? "text-gray-600" : "text-gray-300"}`}>
      —
    </span>
  );

  return (
    <BaseCardLayout
      title={getKpiDisplayLabel(kpi.name)}
      value={formatValue(value)}
      valueContent={kpiError ? errorValueContent : valueContent}
      indicator={kpiError ? errorIndicator : performance.indicatorContent}
      footer={footerContent ?? defaultFooter}
      borderColorClass={kpiError ? themeColors.gray.border : performance.borderColorClass}
      borderColor={kpiError ? undefined : performance.borderColor}
      onClick={onClick}
      disabled={!!kpiError}
    />
  );
};
