// NXT-78505 §4.2 filters: school year, Status, KPI and Sites in the collapsible "Filters" card the Onboarding list
// and Reports use (FilterCard: funnel icon, uppercase header, chevron). "Reset filters" never changes the school year.
// All four filters use the same field style (variant="field"). Edit and Add Goal sit in the page header; Clone all
// goals is in the edit bar's More menu (Phase 10 review).
import React, { useId, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { DemoSchoolSelector } from '../../../components/Common/DemoSchoolSelector';
import { MultiSelectDropdown } from '../../../components/Common/MultiSelectDropdown';
import type { SiteSelection } from '../../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import { FilterCard } from '../../onboarding/components/ui/FilterCard';
import { filterFieldCls, filterLabelCls } from '../../onboarding/components/ui/styles';
import { CURRENT_SCHOOL_YEAR, GOALS_SCHOOL_YEARS } from '../data/goalsCalendar';
import type { Goal, SchoolYear } from '../types';
import { GOAL_STATUS_LABELS, GOAL_STATUS_ORDER, getKpiFilterOptions, hasActiveFilters, NO_GOAL_FILTERS, type GoalFilters, type GoalStatus } from '../ui/goalList';

const STATUS_OPTIONS = GOAL_STATUS_ORDER.map(state => ({ value: state, label: GOAL_STATUS_LABELS[state] }));

interface GoalsToolbarProps {
  schoolYear: SchoolYear;
  onSchoolYearChange: (schoolYear: SchoolYear) => void;
  /** All goals loaded for the year (KPI options list the KPIs that have goals first). */
  goals: Goal[];
  filters: GoalFilters;
  onFiltersChange: (filters: GoalFilters) => void;
}

export const GoalsToolbar: React.FC<GoalsToolbarProps> = ({ schoolYear, onSchoolYearChange, goals, filters, onFiltersChange }) => {
  const yearId = useId();
  const sitesLabelId = useId();
  const [isOpen, setIsOpen] = useState(true);
  const kpiOptions = useMemo(() => getKpiFilterOptions(goals), [goals]);

  return (
    <FilterCard
      isOpen={isOpen}
      onToggle={() => setIsOpen(o => !o)}
      canReset={hasActiveFilters(filters)}
      onReset={() => onFiltersChange(NO_GOAL_FILTERS)}
      // Two columns below 1024px so "SY 2026–27 (Current)" and the other values aren't cut off.
      gridClassName="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
    >
      {/* School year: a simple approximation for switching mock years. Production uses its existing school-year picker. */}
      <div>
        <label htmlFor={yearId} className={filterLabelCls}>
          School year
        </label>
        {/* The browser's arrow is replaced by the same chevron the other filters use, so all four match. */}
        <div className="relative">
          <select
            id={yearId}
            value={schoolYear}
            onChange={e => onSchoolYearChange(Number(e.target.value))}
            className={`${filterFieldCls} cursor-pointer appearance-none bg-white pr-9 leading-5 text-gray-900 hover:border-gray-300`}
          >
            {GOALS_SCHOOL_YEARS.map(y => (
              <option key={y.schoolYear} value={y.schoolYear}>
                {y.label}
                {y.schoolYear === CURRENT_SCHOOL_YEAR ? ' (Current)' : ''}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
        </div>
      </div>

      <MultiSelectDropdown
        label="Status"
        options={STATUS_OPTIONS}
        selected={filters.statuses}
        onChange={statuses => onFiltersChange({ ...filters, statuses: statuses as GoalStatus[] })}
        emptyLabel="All statuses"
        placeholder="Search statuses..."
        variant="field"
      />

      <MultiSelectDropdown
        label="KPI"
        options={kpiOptions}
        selected={filters.kpis}
        onChange={kpis => onFiltersChange({ ...filters, kpis: kpis as ComparisonKpiKey[] })}
        emptyLabel="All KPIs"
        placeholder="Search KPIs..."
        variant="field"
      />

      {/* Sites: matches goals containing any selected site (§4.2). */}
      <div role="group" aria-labelledby={sitesLabelId}>
        <span id={sitesLabelId} className={filterLabelCls}>
          Sites
        </span>
        <DemoSchoolSelector value={filters.sites} onChange={(sites: SiteSelection) => onFiltersChange({ ...filters, sites })} placeholder="All Sites" variant="field" />
      </div>
    </FilterCard>
  );
};
