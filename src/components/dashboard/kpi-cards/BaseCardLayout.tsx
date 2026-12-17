import React from "react";
import { useStore } from "../../../store/useStore";

interface BaseCardLayoutProps {
  title: string;
  value: React.ReactNode;
  indicator?: React.ReactNode;
  footer?: React.ReactNode;
  borderColorClass: string;
  borderColor?: string;
  onClick?: () => void;
  valueContent?: React.ReactNode;
  disabled?: boolean;
}

export const BaseCardLayout: React.FC<BaseCardLayoutProps> = ({
  title,
  value,
  valueContent,
  indicator,
  footer,
  borderColorClass,
  borderColor,
  onClick,
  disabled=false,
}) => {
  const { darkMode } = useStore();

  return (
    <div
      className={`${darkMode ? "bg-gray-800 border-l-gray-700 border-r-gray-700 border-b-gray-700" : "bg-white border-l-gray-200 border-r-gray-200 border-b-gray-200"} rounded-lg shadow-sm border-l border-r border-b border-t-4 ${borderColorClass} cursor-pointer transition-colors ${darkMode ? "hover:bg-gray-700" : "hover:bg-gray-50"}`}
      // --kpi-border-top lets the PDF capture CSS (insightsPdfExport) keep the custom color
      style={
        borderColor
          ? ({ borderTopColor: borderColor, "--kpi-border-top": borderColor } as React.CSSProperties)
          : undefined
      }
      onClick={disabled ? undefined : onClick}
      
    >
      <div className="p-6">
        <div className="flex justify-between items-start">
          <h3
            className={`text-lg font-medium ${darkMode ? "text-white" : "text-gray-900"}`}
          >
            {title}
          </h3>
          <div className="flex-shrink-0 ml-2">{indicator}</div>
        </div>
        <div className="mt-2">
          <div
            className={`text-3xl font-bold ${darkMode ? "text-white" : "text-gray-900"}`}
          >
            {valueContent ?? <div className="text-3xl font-bold">{value}</div>}
          </div>
          {footer}
        </div>
      </div>
    </div>
  );
};
