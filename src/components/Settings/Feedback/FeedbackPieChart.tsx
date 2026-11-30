import React, { useState } from 'react';
import { PieChart, Pie, Cell, Tooltip, Label, ResponsiveContainer } from 'recharts';
import { PIE_COLORS, pct } from './feedbackHelpers';

export interface PieDataItem {
  name: string;
  value: number;
  helpful: number;
  notHelpful: number;
  pctLabel?: string;
  /** Items rolled into this slice (e.g. "Other"); the expanded legend lists them individually */
  children?: PieDataItem[];
}

/** Legend rows shown before "Show more" */
const LEGEND_LIMIT = 5;

interface Props {
  data: PieDataItem[];
  title: string;
  colors?: string[];
  onSegmentClick?: (name: string) => void;
  emptyMessage?: string;
}

function CollapseChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg
      className={`h-5 w-5 text-gray-500 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`}
      viewBox="0 0 20 20"
      fill="currentColor"
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.51a.75.75 0 01-1.08 0l-4.25-4.51a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: PieDataItem }[] }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  const pctH = d.value > 0 ? Math.round((d.helpful / d.value) * 100) : 0;
  return (
    <div className="bg-white border border-gray-200 shadow-lg rounded-lg p-3 text-sm">
      <p className="font-bold text-gray-800 mb-1">{d.name}</p>
      <p className="text-gray-500">Count: {d.value}</p>
      <p className="text-green-600">👍 {d.helpful} ({pctH}% helpful)</p>
      <p className="text-red-500">👎 {d.notHelpful}</p>
    </div>
  );
};

const FeedbackPieChart: React.FC<Props> = ({
  data,
  title,
  colors = PIE_COLORS,
  onSegmentClick,
  emptyMessage = 'No data available',
}) => {
  const [expanded, setExpanded] = useState(true);
  const [showAllLegend, setShowAllLegend] = useState(false);
  const total = data.reduce((sum, d) => sum + d.value, 0);

  // Legend rows: rolled-up slices are expanded into their children, which keep the slice's color
  const legendRows = data.flatMap((item, i) =>
    item.children?.length
      ? item.children.map(child => ({ item: child, colorIndex: i }))
      : [{ item, colorIndex: i }]
  );
  const visibleLegendRows = showAllLegend ? legendRows : legendRows.slice(0, LEGEND_LIMIT);
  const hiddenCount = legendRows.length - LEGEND_LIMIT;

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
      <div className="flex w-full items-center justify-between px-5 py-4 hover:bg-gray-50 rounded-xl">
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-expanded={expanded}
        >
          <h4 className="text-sm font-semibold text-gray-900">{title}</h4>
        </button>
        <button
          type="button"
          onClick={() => setExpanded(prev => !prev)}
          className="ml-4 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          aria-label={expanded ? 'Collapse' : 'Expand'}
        >
          <CollapseChevron expanded={expanded} />
        </button>
      </div>

      {expanded && (
        <div className="border-t border-gray-100 px-5 pb-5 pt-4">
          {!data.length ? (
            <div className="flex items-center justify-center h-36 text-sm text-gray-400 italic">
              {emptyMessage}
            </div>
          ) : (
            <div className="flex items-center gap-5">
              {/* Donut */}
              <div style={{ width: 148, height: 148, flexShrink: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      cx="50%"
                      cy="50%"
                      innerRadius={40}
                      outerRadius={64}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      onClick={onSegmentClick ? (entry) => onSegmentClick(entry.name) : undefined}
                      className={onSegmentClick ? 'cursor-pointer' : ''}
                      strokeWidth={2}
                      stroke="#fff"
                    >
                      <Label
                        content={(props) => {
                          const vb = props.viewBox as { cx: number; cy: number };
                          return (
                            <g>
                              <text x={vb.cx} y={vb.cy - 7} textAnchor="middle" fill="#111827" fontSize="20" fontWeight="700">
                                {total}
                              </text>
                              <text x={vb.cx} y={vb.cy + 10} textAnchor="middle" fill="#9ca3af" fontSize="10">
                                Total
                              </text>
                            </g>
                          );
                        }}
                        position="center"
                      />
                      {data.map((_, i) => (
                        <Cell key={i} fill={colors[i % colors.length]} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Side legend */}
              <div className="flex-1 min-w-0 space-y-1">
                {visibleLegendRows.map(({ item, colorIndex }) => (
                  <button
                    key={item.name}
                    onClick={() => onSegmentClick?.(item.name)}
                    className={`w-full flex items-center gap-2 py-1.5 px-2 rounded-lg transition-colors text-left ${onSegmentClick ? 'hover:bg-gray-50 cursor-pointer' : ''}`}
                  >
                    <div
                      className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                      style={{ backgroundColor: colors[colorIndex % colors.length] }}
                    />
                    <span className="text-xs text-gray-600 truncate flex-1 min-w-0">{item.name}</span>
                    <span className="text-sm font-semibold text-gray-800 tabular-nums text-right w-8 flex-shrink-0">{item.value}</span>
                    <span className="text-xs text-gray-400 text-right w-12 flex-shrink-0">{item.pctLabel ?? pct(item.helpful, item.value)}</span>
                  </button>
                ))}
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllLegend(prev => !prev)}
                    className="w-full text-left px-2 py-1 text-xs font-medium text-indigo-600 hover:text-indigo-800"
                  >
                    {showAllLegend ? 'Show less' : `Show ${hiddenCount} more`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default FeedbackPieChart;
