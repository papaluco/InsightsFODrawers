import { useLayoutEffect, useRef, useState } from "react";
import { formatLabelIfDashDate } from "../../../../utility/utility";

export const NoDataAvailable = () => {
  return (
    <div className="absolute inset-0 flex items-center justify-center text-gray-500 dark:text-gray-400">
      No data available
    </div>
  );
};

export const CustomTick = ({ x, y, payload, visibleTicksCount }: any) => {
  const formatted = formatLabelIfDashDate(payload.value);
  const isDense = visibleTicksCount > 10;
  const secondLineRef = useRef<SVGTSpanElement>(null);
  const [secondLineWidth, setSecondLineWidth] = useState(0);

  // Measure the end-anchored second line so the first line can sit at its center.
  useLayoutEffect(() => {
    setSecondLineWidth(secondLineRef.current?.getComputedTextLength() ?? 0);
  }, [formatted, isDense]);

  if (formatted.includes(" ")) {
    const [firstPart, ...rest] = formatted.split(" ");
    const secondPart = rest.join(" ");

    return (
      <g transform={`translate(${x},${y})`}>
        {isDense ? (
          <g transform="rotate(-45)" >
            <text textAnchor="end" fill="#666" fontSize={12}>
              <tspan x={-secondLineWidth / 2} dy="0em" textAnchor="middle">
                {firstPart}
              </tspan>
              <tspan ref={secondLineRef} x={0} dy="1.1em">
                {secondPart}
              </tspan>
            </text>
          </g>
        ) : (
          <text textAnchor="middle" fill="#666">
            <tspan x={0} dy="0.8em" fontSize={12}>
              {firstPart}
            </tspan>
            <tspan x={0} dy="1.2em" fontSize={12}>
              {secondPart}
            </tspan>
          </text>
        )}
      </g>
    );
  }

  return (
    <g transform={`translate(${x},${y})`}>
      {isDense ? (
        <text x={0} y={0} textAnchor="end" fill="#666" fontSize={12} transform="rotate(-45)">
          {formatted}
        </text>
      ) : (
        <text x={0} y={0} dy={10} textAnchor="middle" fill="#666" fontSize={12}>
          {formatted}
        </text>
      )}
    </g>
  );
};
