import {
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  Cell,
  LabelList,
} from "recharts";
import CustomBarLabel from "./components/customLable";

interface PerformanceTrendPdfChartProps {
  data: Array<{
    name: string;
    value: number;
    trendValue?: number;
    benchmark?: number;
    [key: string]: any;
  }>;
  chartMeta?: {
    xAxisLabel?: string;
    yAxisLabel?: string;
  } | null;
  kpi?: {
    benchmarkId?: string | number;
    [key: string]: any;
  } | null;
  isBenchmarkDisabled?: boolean;
  getBarColor?: (entry: any) => string;
  darkMode?: boolean;
}

export const PerformanceTrendPdfChart = ({
  data,
  chartMeta,
  kpi,
  isBenchmarkDisabled = false,
  getBarColor = () => "#22C55E",
  darkMode = false,
}: PerformanceTrendPdfChartProps) => {
  if (!data || data.length === 0) return null;

  // Calculate Y-axis domain with minimal padding
  const values = data.map(d => d.value || 0).filter(v => v > 0);
  const maxValue = Math.max(...values);
  const labelThreshold = maxValue * 0.25; // Only label top 25% of values

  return (
    <div
      className="pdf-export-chart"
      style={{
        width: "1160px",
        minWidth: "1160px",
        maxWidth: "1160px",
        height: "640px",
        position: "relative",
        display: "block",
        overflow: "visible",
        marginLeft: "0",
        paddingLeft: "0",
      }}
    >
      <BarChart
        width={1160}
        height={620}
        data={data}
        margin={{
          top: 0,
          right: 10,
          left: 0,
          bottom: 50,
        }}
        style={{
          marginLeft: "auto",
          marginRight: "auto",
          display: "block",
        }}
      >
        <CartesianGrid
          strokeDasharray="2 2"
          stroke="#D0D5DD"
          vertical={true}
          horizontal={true}
        />

        <XAxis
          type="category"
          dataKey="name"
          scale="band"
          padding="gap"
          interval={0}
          tickMargin={10}
          height={40}
          angle={0}
          tick={{
            fontSize: 11,
            fill: "#475467",
          }}
          label={{
            value: chartMeta?.xAxisLabel,
            fill: "#413ea0",
            fontSize: 13,
            position: "insideBottom",
            offset: -12,
          }}
        />

        <YAxis
          width={60}
          tick={{
            fontSize: 11,
            fill: "#475467",
          }}
          domain={[0, (dataMax: number) => dataMax]}
          label={{
            value: chartMeta?.yAxisLabel,
            fontSize: 13,
            angle: -90,
            fill: "#413ea0",
            position: "insideLeft",
            offset: -5,
          }}
        />

        {/* Benchmark & trend lines */}
        {!isBenchmarkDisabled && (
          <>
            <Line
              name="Trend"
              type="monotone"
              dataKey="trendValue"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Line
              name="Benchmark"
              type="monotone"
              dataKey="benchmark"
              stroke="#6366f1"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
            <Legend
              verticalAlign="bottom"
              align="center"
              wrapperStyle={{
                paddingTop: 12,
                fontSize: 12,
              }}
              payload={[
                {
                  value: "Benchmark",
                  type: "line",
                  id: "benchmark",
                  color: "#6366f1",
                },
              ]}
            />
          </>
        )}

        {/* Bars for actual values */}
        <Bar
          dataKey="value"
          barCategoryGap="0%"
          barGap={0}
          barSize={52}
          maxBarSize={58}
          minPointSize={6}
          isAnimationActive={false}
        >
          {data.map((entry, index) => {
            const barColor = getBarColor({
              ...entry,
              benchmarkId: kpi?.benchmarkId,
            });
            return <Cell key={`cell-pdf-${index}`} fill={barColor} />;
          })}

          <LabelList
            dataKey="value"
            content={(props) => {
              // Only label top 25% of values - reduce visual noise
              if ((props.value as number) >= labelThreshold) {
                return (
                  <CustomBarLabel
                    {...props}
                    kpi={kpi}
                    darkMode={darkMode}
                    visibleTicksCount={data.length}
                  />
                );
              }
              return null;
            }}
          />
        </Bar>
      </BarChart>
    </div>
  );
};

PerformanceTrendPdfChart.displayName = "PerformanceTrendPdfChart";
