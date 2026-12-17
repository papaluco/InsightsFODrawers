import React, { useState } from "react";
import { ChevronRight } from "lucide-react";
import TableNoData from "../TableNoData";

export interface Column {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  render?: (row: any) => React.ReactNode;
}

interface AnalyticsTableProps {
  title: string;
  /** Secondary parenthetical shown next to the title, e.g. "(Top 5)". Rendered smaller
   *  and in muted weight so the heading still reads as the primary label. */
  titleNote?: string;
  subtitle?: string;
  columns: Column[];
  data: any[];
  darkMode: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
  isTotalRow?: (row: Record<string, unknown>) => boolean;
}

const AnalyticsTable: React.FC<AnalyticsTableProps> = ({
  title,
  titleNote,
  subtitle,
  columns,
  data,
  darkMode,
  collapsible = true,
  defaultExpanded = true,
  isTotalRow,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const isEmpty = !data || data.length === 0;
  const headingColor = darkMode ? "text-gray-200" : "text-gray-700";
  const noteColor = darkMode ? "text-gray-400" : "text-gray-500";
  const subtitleColor = darkMode ? "text-gray-400" : "text-gray-500";
  const headerTextColor = darkMode ? "text-gray-400" : "text-gray-500";
  const bodyTextColor = darkMode ? "text-gray-200" : "text-gray-800";
  const rowHover = darkMode ? "hover:bg-gray-700/50" : "hover:bg-gray-50";
  const aggregateRow = darkMode ? "bg-gray-700/50" : "bg-gray-50";

  const alignClass = (align?: Column["align"]) =>
    align === "right" ? "text-right" : align === "center" ? "text-center" : "text-left";

  const heading = (
    <>
      {title}
      {titleNote && (
        <span className={`text-xs font-normal ${noteColor}`}>{titleNote}</span>
      )}
    </>
  );

  return (
    <div className="space-y-2">
      {/* Title + subtitle sit tight together, then the table gets its own breathing room */}
      <div className="space-y-1">
        {collapsible ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor} hover:opacity-80 transition-opacity`}
          >
            {heading}
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
            />
          </button>
        ) : (
          <h3 className={`flex items-center gap-2 text-base font-semibold ${headingColor}`}>
            {heading}
          </h3>
        )}

        {expanded && subtitle && (
          <p className={`text-xs leading-snug ${subtitleColor}`}>{subtitle}</p>
        )}
      </div>

      {expanded && (
        <div
          className={`border rounded-lg overflow-hidden ${
            darkMode ? "border-gray-700" : "border-gray-200"
          }`}
        >
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className={darkMode ? "bg-gray-800" : "bg-gray-100"}>
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={`h-14 px-4 py-3 text-xs font-medium uppercase tracking-wider whitespace-nowrap ${alignClass(
                        col.align,
                      )} ${headerTextColor}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={`divide-y ${darkMode ? "divide-gray-700" : "divide-gray-200"}`}>
                {isEmpty ? (
                  <TableNoData darkMode={darkMode} colSpan={columns.length} />
                ) : (
                  data.map((row, index) => (
                    <tr
                      key={index}
                      className={
                        isTotalRow?.(row) ? `font-bold ${aggregateRow}` : rowHover
                      }
                    >
                      {columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3 text-sm ${alignClass(col.align)} ${bodyTextColor}`}
                        >
                          {col.render ? col.render(row) : row[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnalyticsTable;
