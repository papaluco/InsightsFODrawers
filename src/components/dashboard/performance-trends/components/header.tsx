import React from "react";
import { Calendar, CalendarClock, LucideIcon, Sun,CalendarRange } from "lucide-react";
import { KPI, TrendInterval } from "../../../../types";
import { CopyMenu } from "../../../common/CopyMenu";
import { getKpiDisplayLabel } from "../../../../utility/kpiLabelMapper";
import { AskSchoolieButton } from "../../AskSchoolieButton";

// Keyword match so "Day"/"Daily", "Week"/"Weekly", etc. all resolve; week is checked before day for "weekday".
const INTERVAL_ICONS: [keyword: string, icon: LucideIcon][] = [
  ["week", CalendarClock],
  ["month", CalendarRange],
  ["day", Sun],
  ["daily", Sun],
];

const getIntervalIcon = (name: string): LucideIcon => {
  const normalized = name?.trim().toLowerCase() ?? "";
  return INTERVAL_ICONS.find(([keyword]) => normalized.includes(keyword))?.[1] ?? Calendar;
};

const Header = ({
  isDarkMode,
  setSelectedKPI,
  selectedKPI,
  activeKpis = [],
  isLoading,
  onCopyData,
  onCopyImage,
  isCopyDisabled,
  onAskSchoolie,
  askSchoolieDisabledReason,
  intervals = [],
  selectedIntervalId,
  onSelectInterval,
}: {
  isDarkMode: boolean;
  setSelectedKPI: (kpiId: string) => void;
  selectedKPI?: string;
  activeKpis: KPI[];
  isLoading: boolean;
  onCopyData?: () => Promise<void>;
  onCopyImage?: () => Promise<void>;
  isCopyDisabled?: boolean;
  onAskSchoolie?: () => void;
  // When set, Ask Schoolie is disabled and this explains why.
  askSchoolieDisabledReason?: string;
  intervals?: TrendInterval[];
  selectedIntervalId?: number | null;
  onSelectInterval?: (intervalId: number) => void;
}) => {
  const onSelectKPI = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newKPI = e.target.value;
    setSelectedKPI(newKPI);
  };

  return (
    <div className="flex justify-between items-center gap-3 mb-6">
      <h2
        className={`text-lg font-medium ${isDarkMode ? "text-white" : "text-gray-900"}`}
      >
        Performance Trends
      </h2>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {intervals.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Trend interval">
            {intervals.map(({ intervalId, intervalName }) => {
              const Icon = getIntervalIcon(intervalName);
              const isSelected = intervalId === selectedIntervalId;
              return (
                <button
                  key={intervalId}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isLoading}
                  onClick={() => onSelectInterval?.(intervalId)}
                  className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:opacity-60 ${
                    isSelected
                      ? "bg-primary/15 text-primary border-primary"
                      : isDarkMode
                        ? "text-gray-300 border-gray-600 hover:bg-primary/15 hover:text-primary hover:border-primary"
                        : "text-gray-600 border-gray-300 hover:bg-primary/10 hover:text-primary hover:border-primary"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {intervalName}
                </button>
              );
            })}
          </div>
        )}
        <CopyMenu onCopyData={onCopyData} onCopyImage={onCopyImage} disabled={isCopyDisabled} />
        <AskSchoolieButton
          onClick={onAskSchoolie}
          disabled={isLoading || isCopyDisabled || !!askSchoolieDisabledReason}
          tooltip={askSchoolieDisabledReason}
        />
        <select
          value={selectedKPI}
          onChange={onSelectKPI}
          className={`px-3 py-2 border rounded-md text-sm ${isLoading ? "opacity-60" : ""} ${
            isDarkMode
              ? "bg-gray-700 border-gray-600 text-gray-300"
              : "bg-white border-gray-300 text-gray-900"
          }`}
          disabled={isLoading}
        >
          {activeKpis.map((kpi) => (
            <option key={kpi.preferenceId} value={kpi.preferenceId}>
              {getKpiDisplayLabel(kpi.name)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};

export default Header;
