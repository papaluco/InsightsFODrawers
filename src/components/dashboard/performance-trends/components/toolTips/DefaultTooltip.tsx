/**
 * @paired extractors/DefaultColumnExtractor.ts
 * If you add or remove rows here, update that extractor to match.
 */
import { TooltipProps } from "recharts";
import { formatKPIValue } from "../../../../../utility";
import { KPI } from "../../../../../types";

export const TooltipRow = ({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) => (
  <div className="grid grid-cols-[130px_1fr] gap-2">
    <span className="text-gray-600">{label}</span>
    <span className="text-right tabular-nums">{value}</span>
  </div>
);

export const DefaultTooltip = ({
  active,
  payload,
  label,
  kpi = {
    preferenceId: "",
    name: "",
    unitText: "",
    benchmarkId: 0,
    goal: 0,
    displayOrder: 0,
    userId: 0
  },
}: TooltipProps<any, any> & { kpi: KPI | undefined }) => {
  if (!active || !payload?.length) return null;

  const data = payload[0].payload?.raw; 

  return (
    <div className="bg-white border rounded-lg p-3 text-sm shadow-md min-w-[240px]">
      <div className="font-semibold mb-2">{label}</div>

      <div className="space-y-1">
        {data.value !== undefined && (
          <TooltipRow label="Actual:" value={formatKPIValue(data.value, kpi)} />
        )}

        {data.isServingDaysVisible && data.dailyAverage !== undefined && (
          <TooltipRow
            label="Daily Avg:"
            value={formatKPIValue(data.dailyAverage, kpi)}
          />
        )}

        {data.benchmark !== undefined && (
          <TooltipRow
            label="Benchmark:"
            value={formatKPIValue(data.benchmark, kpi)}
          />
        )}

        {data.benchmarkDifference !== undefined && (
          <TooltipRow
            label="Difference:"
            value={formatKPIValue(data.benchmarkDifference, kpi)}
          />
        )}

        {data.isServingDaysVisible && data.servingDays !== undefined && (
          <TooltipRow label="Serving Days:" value={data.servingDays} />
        )}
      </div>
    </div>
  );
};
