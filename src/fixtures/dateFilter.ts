import type { DateFilterData } from "../types";

// Option ids are the constants in src/components/dashboard/constants.tsx
// (TODAY=1 … LASTYEAR=8, PRIORYEAR2..5=9..12, LASTQUARTER=14; PRIOR_YTD=98 and CUSTOM=99 are client-side).
// Labels/icons/descriptions here are INVENTED — see HANDOVER.md "not found" for the production strings.
export const dateFilterData: DateFilterData = {
  startDateValidation: "07/01/2020",
  endDateValidation: "12/17/2026",
  currentAcademicYearStartDate: "07/01/2026",
  currentAcademicYearEndDate: "06/30/2027",
  priorAcademicYearStartDate: "07/01/2025",
  priorAcademicYearEndDate: "06/30/2026",
  apiVersion: "1.0",
  dateFilters: [
    { id: 1, label: "Today", icon: "calendar", description: "Today", startDate: "2026-12-17T00:00:00", endDate: "2026-12-17T00:00:00" },
    { id: 2, label: "Yesterday", icon: "calendar", description: "Yesterday", startDate: "2026-12-16T00:00:00", endDate: "2026-12-16T00:00:00" },
    { id: 3, label: "This Week", icon: "calendar", description: "This week", startDate: "2026-12-13T00:00:00", endDate: "2026-12-17T00:00:00" },
    { id: 4, label: "Last Week", icon: "calendar", description: "Last week", startDate: "2026-12-06T00:00:00", endDate: "2026-12-12T00:00:00" },
    { id: 5, label: "This Month", icon: "calendar", description: "This month", startDate: "2026-12-01T00:00:00", endDate: "2026-12-17T00:00:00" },
    { id: 6, label: "Last Month", icon: "calendar", description: "Last month", startDate: "2026-11-01T00:00:00", endDate: "2026-11-30T00:00:00" },
    { id: 7, label: "This Year", icon: "calendar", description: "Current academic year", startDate: "2026-07-01T00:00:00", endDate: "2026-12-17T00:00:00" },
    { id: 8, label: "Last Year", icon: "calendar", description: "Prior academic year", startDate: "2025-07-01T00:00:00", endDate: "2026-06-30T00:00:00" },
  ],
  featureReleaseVersionList: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17].map((id) => ({
    benchmarkId: id, featureName: `Feature ${id}`, releaseVersion: "1.0.0", isActive: true, isBenchmarkConfigRequired: true,
  })),
  insightsPreference: {
    displaySetting: { darkMode: 0 },
    performanceColorScheme: { type: "default", favorable: "#16A34A", unfavorable: "#DC2626", neutral: "#6B7280" },
    trendIndicatorSize: "medium",
  },
  insightsSettings: { isWasteBenchmarkInPercentage: false },
};
