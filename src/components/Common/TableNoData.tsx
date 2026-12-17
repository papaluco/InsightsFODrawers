import React from "react";

interface TableNoDataProps {
  darkMode: boolean;
  colSpan: number;
  /** Defaults to "No data available"; pass a fetch error to reuse the same row for errors. */
  message?: string;
  /** "error" switches the text to the red error color used elsewhere in the KPI pages. */
  tone?: "muted" | "error";
}

/** Padding matches a populated body cell in AnalyticsTable (px-4 py-3 text-sm),
 *  so an empty table keeps the same first-row height as one with data. */
const TableNoData: React.FC<TableNoDataProps> = ({
  darkMode,
  colSpan,
  message = "No data available",
  tone = "muted",
}) => (
  <tr>
    <td colSpan={colSpan} className="px-4 py-3">
      <div
        className={`flex flex-col items-center justify-center text-sm ${
          tone === "error"
            ? darkMode
              ? "text-red-400"
              : "text-red-600"
            : "text-customGray dark:text-gray-400"
        }`}
      >
        {message}
      </div>
    </td>
  </tr>
);

export default TableNoData;
