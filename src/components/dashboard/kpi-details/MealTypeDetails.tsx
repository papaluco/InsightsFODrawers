import React, { useEffect, useState } from 'react';
import { useStore } from '../../../store/useStore';
import { MealRegion, MealsEligibility } from '../../distribution/order-details/types';
import { BENCHMARKS_STATUS } from '../../../constants';
import { getTextColor, resolveBenchmarkStatusId } from '../../../utility/benchmarkStatusColor';
import {
  getMealServiceBreakdown,
  IMealCounts,
  isSnpOnlyMealService,
  SNP_PROGRAM_CODE,
  toMealCounts,
} from '../../../utility/mealServiceBreakdown';
import MealsOverview from './shared/MealsOverview';

interface MealTypeDetailsProps {
  mealRegionDetails: MealsEligibility;
  dateRange: {
    start: Date;
    end: Date;
  };
  /** Reports the program the grid is filtered to (null for all) so exports can mirror it */
  onProgramChange?: (programName: string | null) => void;
}

const formatCount = (value: number) => (value ?? 0).toLocaleString();
/** Percentages print exactly as the API returns them */
const formatPercent = (value: number) => `${value ?? 0}%`;

interface ISummaryCardProps {
  label: string;
  value: string;
  caption: string;
  title?: string;
  /** The card's program is the one the grid is filtered to */
  isSelected: boolean;
  onClick: () => void;
  darkMode: boolean;
}

/** Summary card that doubles as the grid's program filter */
const SummaryCard: React.FC<ISummaryCardProps> = ({
  label,
  value,
  caption,
  title,
  isSelected,
  onClick,
  darkMode,
}) => (
  <button
    type="button"
    title={title}
    aria-pressed={isSelected}
    onClick={onClick}
    className={`w-full rounded-lg border px-4 py-3 text-left shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
      isSelected
        ? darkMode
          ? 'border-indigo-400 bg-indigo-900/30 ring-1 ring-indigo-400'
          : 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
        : darkMode
          ? 'border-gray-700 bg-gray-800 hover:border-gray-500'
          : 'border-gray-200 bg-white hover:border-gray-400'
    }`}
  >
    <div
      className={`text-[11px] font-semibold uppercase tracking-wider ${
        isSelected
          ? darkMode ? 'text-indigo-300' : 'text-indigo-700'
          : darkMode ? 'text-gray-400' : 'text-gray-600'
      }`}
    >
      {label}
    </div>
    <div className={`mt-0.5 text-xl font-bold leading-tight ${darkMode ? 'text-gray-100' : 'text-gray-900'}`}>
      {value}
    </div>
    <div className={`mt-0.5 text-[11px] ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{caption}</div>
  </button>
);

interface ICountCellsProps {
  counts: IMealCounts;
  darkMode: boolean;
  /** Overrides the Total cell's text colour (the grand total follows the benchmark verdict) */
  totalClassName?: string;
  /** Bolds the Total cell (program heading and grand total rows) */
  boldTotal?: boolean;
}

/** Free / Reduced / Paid (count over percentage) and Total cells of one grid row */
const CountCells: React.FC<ICountCellsProps> = ({ counts, darkMode, totalClassName, boldTotal }) => {
  const cell = `px-4 py-2.5 text-right text-sm tabular-nums ${darkMode ? 'text-gray-200' : 'text-gray-800'}`;
  const pct = `text-[11px] font-normal ${darkMode ? 'text-gray-400' : 'text-gray-500'}`;
  const totalCell = `px-4 py-2.5 text-right text-sm tabular-nums ${boldTotal ? 'font-bold' : 'font-normal'} ${
    totalClassName ?? (darkMode ? 'text-gray-100' : 'text-gray-900')
  }`;
  const shares: [number, number][] = [
    [counts.free, counts.freePercentage],
    [counts.reduced, counts.reducedPercentage],
    [counts.paid, counts.paidPercentage],
  ];

  return (
    <>
      {shares.map(([count, percentage], index) => (
        <td key={index} className={cell}>
          <div>{formatCount(count)}</div>
          <div className={pct}>{formatPercent(percentage)}</div>
        </td>
      ))}
      <td className={totalCell}>{formatCount(counts.total)}</td>
    </>
  );
};

export const MealTypeDetails: React.FC<MealTypeDetailsProps> = ({
  mealRegionDetails,
  onProgramChange,
}) => {
  const darkMode = useStore((state) => state.darkMode);

  // SchoolCafé shows the SNP program alone; other platforms keep every program.
  const { isGroupedByProgram, isSnpOnly, programs, totals } = getMealServiceBreakdown(
    mealRegionDetails,
    { snpOnly: isSnpOnlyMealService() },
  );

  // Program the grid is filtered to (by its short name); null shows all programs.
  const [selectedProgram, setSelectedProgram] = useState<string | null>(null);

  // A new response (date / school change) starts from all programs again.
  useEffect(() => {
    setSelectedProgram(null);
  }, [mealRegionDetails]);

  // SNP-only: the grid is pinned to SNP, so its heading row carries the total and the
  // all-programs grand total row (and its benchmark verdict) is not shown.
  const activeProgram = isSnpOnly
    ? programs[0] ?? null
    : programs.find((program) => program.name === selectedProgram) ?? null;
  const visiblePrograms = activeProgram ? [activeProgram] : programs;

  // Keep the export path in sync — the selection is local, so the parent has no other way
  // to know which program is on screen. SNP-only is pinned by the export itself.
  const activeProgramName = isSnpOnly ? null : activeProgram?.name ?? null;
  useEffect(() => {
    onProgramChange?.(activeProgramName);
  }, [activeProgramName, onProgramChange]);

  const toggleProgram = (name: string) =>
    setSelectedProgram((current) => (current === name ? null : name));

  // The grand total keeps the dashboard card's verdict colour: the backend owns the
  // status; a zero benchmark is real, only a missing one is neutral.
  const benchmarkStatusId = mealRegionDetails?.benchmark != null
    ? resolveBenchmarkStatusId(mealRegionDetails?.benchmarkStatusId)
    : BENCHMARKS_STATUS.NOT_CONFIGURED;

  const headerCell = `px-4 py-3 text-[11px] font-semibold uppercase tracking-wider ${
    darkMode ? 'text-gray-400' : 'text-gray-500'
  }`;
  const labelCell = `px-4 py-2.5 text-sm ${darkMode ? 'text-gray-200' : 'text-gray-800'}`;
  const rowHover = darkMode ? 'hover:bg-gray-700/40' : 'hover:bg-gray-50/70';

  return (
    <div className="space-y-4">
      <MealsOverview mealRegionDetails={mealRegionDetails} darkMode={darkMode} />

      <hr className={darkMode ? 'border-gray-700' : 'border-gray-200'} />

      <div className="space-y-3">
        <h3 className={`text-sm font-semibold ${darkMode ? 'text-gray-200' : 'text-gray-800'}`}>
          Meal Service Overview
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {isSnpOnly ? (
            <SummaryCard
              label={SNP_PROGRAM_CODE}
              value={formatCount(totals.total)}
              caption="meals served"
              title={activeProgram?.description}
              isSelected
              onClick={() => undefined}
              darkMode={darkMode}
            />
          ) : (
            <>
              <SummaryCard
                label="All Programs"
                value={formatCount(totals.total)}
                caption="meals served"
                isSelected={isGroupedByProgram && !activeProgram}
                onClick={() => setSelectedProgram(null)}
                darkMode={darkMode}
              />
              {isGroupedByProgram &&
                programs.map((program) => (
                  <SummaryCard
                    key={program.name}
                    label={program.name}
                    value={formatCount(program.counts.total)}
                    caption={`${formatPercent(program.sharePercentage)} of meals`}
                    title={program.description}
                    isSelected={activeProgram?.name === program.name}
                    onClick={() => toggleProgram(program.name)}
                    darkMode={darkMode}
                  />
                ))}
            </>
          )}
        </div>
      </div>

      <div className={`rounded-lg overflow-x-auto border shadow-sm ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
        <table className="min-w-full">
          <thead className={`border-b ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-gray-100 border-gray-200'}`}>
            <tr>
              <th className={`${headerCell} text-left`}>
                {isGroupedByProgram ? 'Program / Meal Type' : 'Meal Type'}
              </th>
              <th className={`${headerCell} text-right`}>Free</th>
              <th className={`${headerCell} text-right`}>Reduced</th>
              <th className={`${headerCell} text-right`}>Paid</th>
              <th className={`${headerCell} text-right`}>Total</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${darkMode ? 'divide-gray-700' : 'divide-gray-200'}`}>
            {visiblePrograms.map((program) => (
              <React.Fragment key={program.name || 'meal-types'}>
                {isGroupedByProgram && (
                  <tr className={`font-semibold ${darkMode ? 'bg-gray-800/60' : 'bg-gray-50'}`}>
                    <td className={`${labelCell} font-bold`} title={program.description || undefined}>
                      {program.name}
                    </td>
                    <CountCells counts={program.counts} darkMode={darkMode} boldTotal />
                  </tr>
                )}
                {program.mealTypes.map((mealType: MealRegion) => (
                  <tr key={`${program.name}-${mealType.mealType}`} className={rowHover}>
                    <td className={`${labelCell} ${isGroupedByProgram ? '!pl-10' : ''}`}>
                      {mealType.mealType}
                    </td>
                    <CountCells counts={toMealCounts(mealType)} darkMode={darkMode} />
                  </tr>
                ))}
              </React.Fragment>
            ))}
            {isSnpOnly && !activeProgram && (
              <tr>
                <td
                  colSpan={5}
                  className={`px-4 py-6 text-center text-sm ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}
                >
                  No SNP meals for the selected period.
                </td>
              </tr>
            )}
            {/* Grand Total Row — the program heading row already carries a filtered program's
                total, and the benchmark verdict only applies to all programs together. */}
            {!activeProgram && !isSnpOnly && (
              <tr className={`font-bold ${darkMode ? 'bg-gray-700/50' : 'bg-gray-100'}`}>
                <td className={labelCell}>Total</td>
                <CountCells
                  counts={totals}
                  darkMode={darkMode}
                  boldTotal
                  totalClassName={getTextColor(benchmarkStatusId, darkMode)}
                />
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
