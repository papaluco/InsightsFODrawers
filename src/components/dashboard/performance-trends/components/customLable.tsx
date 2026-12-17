import { LabelProps } from "recharts";
import { formatKPIValue } from "../../../../utility";
import { formatMplhTrendBarValue } from "../../../../utility/formatMplh";
import { KPI_TYPES } from "../../../../constants";

type CustomLabelProps = LabelProps & {
  kpi: any;
  darkMode?: boolean;
  visibleTicksCount?: number;
};

const FONT_SIZE = 12;
const GAP = 4; // px between bar top and label anchor
const VERTICAL_CHAR_THRESHOLD = 6; // rotate label only if formatted value exceeds this length
const DENSE_THRESHOLD = 12; // only consider rotation when more than this many records

const CustomBarLabel = (props: CustomLabelProps) => {
  const { x, y, width, height, value, kpi, darkMode, visibleTicksCount = 0 } =
    props;

  if (
    value === undefined ||
    value === null ||
    x === undefined ||
    y === undefined ||
    width === undefined ||
    height === undefined
  ) {
    return null;
  }

  const numericValue = typeof value === "number" ? value : Number(value);
  if (isNaN(numericValue)) return null;

  const safeX = Number(x);
  const safeY = Number(y);
  const safeWidth = Number(width);
  const safeHeight = Number(height);

  const cx = safeX + safeWidth / 2;
  const barTop = Math.min(safeY, safeY + safeHeight);
  const anchorY = barTop - GAP - FONT_SIZE/2;

  const isMplh = kpi?.name === KPI_TYPES.MPLH;
  const raw = String(isMplh ? formatMplhTrendBarValue(numericValue) : formatKPIValue(numericValue, kpi));
  const formattedValue = raw.startsWith("-") ? `(${raw.slice(1)})` : raw;
  const isVertical =
    visibleTicksCount > DENSE_THRESHOLD &&
    formattedValue.length > VERTICAL_CHAR_THRESHOLD;
  
 

  return (
    <text
      x={cx}
      y={anchorY}
      textAnchor={isVertical ? "start" : "middle"}
      dominantBaseline={isVertical ? "middle" : "auto"}
      fontSize={FONT_SIZE}
      fontWeight={500}
      fill={darkMode ? "#e5e7eb" : "#374151"}
      pointerEvents="none"
      {...(isVertical && { transform: `rotate(-90, ${cx}, ${anchorY})` })}
    >
      {formattedValue}
    </text>
  );
};
export default CustomBarLabel;
