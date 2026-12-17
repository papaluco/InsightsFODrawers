import React, { useState } from "react";
import { ChevronRight } from "lucide-react";

interface ReportSectionProps {
  title: string;
  children: React.ReactNode;
  darkMode: boolean;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

const ReportSection: React.FC<ReportSectionProps> = ({
  title,
  children,
  darkMode,
  collapsible = true,
  defaultExpanded = true,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const headingColor = darkMode ? "text-gray-200" : "text-gray-700";

  return (
    <div className="space-y-4">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`flex items-center gap-2 text-base font-semibold text-left ${headingColor}`}
        >
          {title}
          <ChevronRight
            className={`w-4 h-4 shrink-0 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
          />
        </button>
      ) : (
        <h3 className={`text-lg font-semibold ${headingColor}`}>{title}</h3>
      )}

      {expanded && children}
    </div>
  );
};

export default ReportSection;
