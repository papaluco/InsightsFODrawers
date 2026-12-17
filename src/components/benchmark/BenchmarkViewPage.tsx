import React, { useState, useCallback } from 'react';
import { ArrowLeft } from 'lucide-react';

/* import { SchoolSelectorDropdown } from './SchoolSelectorDropdown'; */
import { AcademicYearDropdown } from './AcademicYearDropdown';
import { ReadOnlyDataTable } from './ReadOnlyDataTable';
import { ACADEMIC_YEAR_DATA } from '../../data/academicYearData';
import { SchoolData } from '../../types';
import { TABLE_COLUMNS } from '../../constants/tableColumns';
import { withWasteUnit } from '../../constants';
import { useStore } from '../../store/useStore';

interface BenchmarkViewPageProps {
  onBack: () => void;
}

export const BenchmarkViewPage: React.FC<BenchmarkViewPageProps> = ({ onBack }) => {
  const [currentAcademicYear, setCurrentAcademicYear] = useState<number>();
  const [selectedFilters, setSelectedFilters] = useState<string[]>(['all']);
  const isWastePercent = useStore((state) => state.wasteDisplayUnit) === 'percent';

  const schoolData = ACADEMIC_YEAR_DATA[currentAcademicYear] || ACADEMIC_YEAR_DATA["2025 - 2026"];

  const filteredData = useCallback(() => {
    if (selectedFilters.length === 0 || selectedFilters.includes('all')) {
      return schoolData;
    }

    let filtered: SchoolData[] = [];
    const siteTypes = ['Elementary', 'Middle School', 'High School', 'Central Office'];

    selectedFilters.forEach(filter => {
      if (siteTypes.includes(filter)) {
        // Add schools of this site type
        filtered = [...filtered, ...schoolData.filter(school => school.siteType === filter)];
      } else {
        // Add specific school
        const school = schoolData.find(school => school.id === filter);
        if (school) {
          filtered.push(school);
        }
      }
    });

    // Remove duplicates (in case a school matches multiple criteria)
    const uniqueFiltered = filtered.filter((school, index, self) =>
      index === self.findIndex(s => s.id === school.id)
    );

    return uniqueFiltered;
  }, [schoolData, selectedFilters]);

  const handleAcademicYearChange = (year: number) => {
    setCurrentAcademicYear(year);
  };

  const handleFilterChange = (filters: string[]) => {
    setSelectedFilters(filters);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={onBack}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-6 h-6 bg-indigo-600 rounded-full flex items-center justify-center">
              <div className="w-2 h-2 bg-white rounded-full"></div>
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Benchmark View</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400">View benchmark configurations by academic year and site type</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sub Header with Filters */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
        <div className="flex items-center justify-between">
          <div></div>
          <div className="flex items-center space-x-3">
            {/* <SchoolSelectorDropdown
              schools={schoolData}
              selectedValues={selectedFilters}
              onSelectionChange={handleFilterChange}
            /> */}
            <AcademicYearDropdown
              selectedYear={currentAcademicYear}
              onYearChange={handleAcademicYearChange}
            />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6">
        <ReadOnlyDataTable
          schools={filteredData()}
          columns={TABLE_COLUMNS.map(column => withWasteUnit(column.key, column, isWastePercent))}
        />
      </div>
    </div>
  );
};