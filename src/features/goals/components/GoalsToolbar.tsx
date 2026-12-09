// NXT-78505 §4.2 toolbar: school year, filters (Status, KPI, Sites), Clear filters, Clone All Goals, Select.
import React, { useId, useMemo } from 'react';
import { CheckSquare, Copy } from 'lucide-react';
import { DemoSchoolSelector } from '../../../components/Common/DemoSchoolSelector';
import { MultiSelectDropdown } from '../../../components/Common/MultiSelectDropdown';
import type { SiteSelection } from '../../../data/siteRegistry';
import type { ComparisonKpiKey } from '../../../types/kpiTypes';
import { btnPrimary, btnSecondary, inputCls } from '../../onboarding/components/ui/styles';
import { CURRENT_SCHOOL_YEAR, GOALS_SCHOOL_YEARS } from '../data/goalsCalendar';
import type { Goal, GoalState, SchoolYear } from '../types';
import { GOAL_STATE_LABELS, GOAL_STATE_ORDER, getKpiFilterOptions, hasActiveFilters, type GoalFilters } from '../ui/goalList';

/** Same label style as MultiSelectDropdown's, so the toolbar fields line up. */
const FIELD_LABEL = 'text-[10px] font-bold text-gray-400 uppercase tracking-widest';

const STATUS_OPTIONS = GOAL_STATE_ORDER.map(state => ({ value: state, label: GOAL_STATE_LABELS[state] }));

interface GoalsToolbarProps {
  schoolYear: SchoolYear;
  onSchoolYearChange: (schoolYear: SchoolYear) => void;
  /** All goals loaded for the year (KPI options list the KPIs that have goals first). */
  goals: Goal[];
  filters: GoalFilters;
  onFiltersChange: (filters: GoalFilters) => void;
  selectionMode: boolean;
  onToggleSelectionMode: () => void;
  onCloneAll: () => void;
}

export const GoalsToolbar: React.FC<GoalsToolbarProps> = ({
  schoolYear,
  onSchoolYearChange,
  goals,
  filters,
  onFiltersChange,
  selectionMode,
  onToggleSelectionMode,
  onCloneAll,
}) => {
  const yearId = useId();
  const sitesLabelId = useId();
  const kpiOptions = useMemo(() => getKpiFilterOptions(goals), [goals]);

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-wrap items-end gap-3">
        {/* School year: a simple approximation for switching mock years. Production uses its existing school-year picker. */}
        <div className="flex flex-col gap-1">
          <label htmlFor={yearId} className={FIELD_LABEL}>
            School year
          </label>
          <select
            id={yearId}
            value={schoolYear}
            onChange={e => onSchoolYearChange(Number(e.target.value))}
            className={`${inputCls} !w-44 !py-1.5`}
          >
            {GOALS_SCHOOL_YEARS.map(y => (
              <option key={y.schoolYear} value={y.schoolYear}>
                {y.label}
                {y.schoolYear === CURRENT_SCHOOL_YEAR ? ' (Current)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="w-44">
          <MultiSelectDropdown
            label="Status"
            options={STATUS_OPTIONS}
            selected={filters.statuses}
            onChange={statuses => onFiltersChange({ ...filters, statuses: statuses as GoalState[] })}
            emptyLabel="All statuses"
            placeholder="Search statuses..."
          />
        </div>

        <div className="w-56">
          <MultiSelectDropdown
            label="KPI"
            options={kpiOptions}
            selected={filters.kpis}
            onChange={kpis => onFiltersChange({ ...filters, kpis: kpis as ComparisonKpiKey[] })}
            emptyLabel="All KPIs"
            placeholder="Search KPIs..."
          />
        </div>

        {/* Sites: matches goals containing any selected site (§4.2). */}
        <div role="group" aria-labelledby={sitesLabelId} className="flex flex-col gap-1">
          <span id={sitesLabelId} className={FIELD_LABEL}>
            Sites
          </span>
          <DemoSchoolSelector
            value={filters.sites}
            onChange={(sites: SiteSelection) => onFiltersChange({ ...filters, sites })}
            placeholder="All Sites"
          />
        </div>

        {/* Clear filters never changes the school year (§4.2). */}
        {hasActiveFilters(filters) && (
          <button
            type="button"
            onClick={() => onFiltersChange({ statuses: [], kpis: [], sites: [] })}
            className="mb-2 text-sm font-semibold text-indigo-600 hover:underline rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={onCloneAll} disabled={goals.length === 0} className={btnSecondary}>
          <Copy className="w-4 h-4" aria-hidden="true" />
          Clone All Goals
        </button>
        <button type="button" onClick={onToggleSelectionMode} aria-pressed={selectionMode} className={selectionMode ? btnPrimary : btnSecondary}>
          <CheckSquare className="w-4 h-4" aria-hidden="true" />
          Select
        </button>
      </div>
    </div>
  );
};
