/**
 * @paired extractors/MplhColumnExtractor.ts
 * If you add or remove rows here, update that extractor to match.
 */
// import { currencyFormate } from "../../../../../utility";
import TooltipRow from "./tooltipRow";
import { formatMplhHours, formatMplhTrendTooltipValue } from "../../../../../utility/formatMplh";

export const Mplh = ({
  payload,
}: {
  mplhData?: any[];
  payload?: any;
}) => {
  if (!payload?.length) return null;
  const raw = payload[0]?.payload?.raw;
  if (!raw) return null;

  let overviewStats = [
    {
      label: "Actual:",
      value: formatMplhTrendTooltipValue(raw.value),
    },
    {
      label: "MEQS:",
      value: `${raw.meQs ?? 0}`,
    },
    {
      label: "Hours:",
      value: formatMplhHours(raw.hours),
    },
    {
      label: "Benchmark:",
      value: `${raw.benchmark ?? 0}`,
    },
    {
      label: "Difference:",
      value: `${raw.benchmarkDifference ?? 0}`,
    },
  ];

  if (raw.isServingDaysVisible) {
    overviewStats = [
      ...overviewStats,
      {
        label: "Serving Days:",
        value: `${raw.servingDays ?? 0}`,
      },
    ];
  }

  return (
    <div className="inline-block min-w-[220px] max-w-xs bg-white border border-gray-200 rounded-xl px-4 py-3 text-sm shadow-lg">
      <div className="text-sm font-semibold text-gray-900 mb-3">
        {raw.name}
      </div>

      <div className="space-y-2">
        {overviewStats.map((item) => (
          <TooltipRow key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
    </div>
  );
};

export default Mplh;
