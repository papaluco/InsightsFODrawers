import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useStore } from '../../store/useStore';


interface AcademicYearDropdownProps {
  selectedYear: string;
  onYearChange: (year: string) => void;
}

export const AcademicYearDropdown: React.FC<AcademicYearDropdownProps> = ({
  selectedYear,
  onYearChange
}) => {
  const { academicYears } = useStore();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isDropdownOpen]);

  const handleYearSelect = (yearId: number) => {
    onYearChange(yearId);
    setIsDropdownOpen(false);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        className="flex items-center space-x-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded px-3 py-1 cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
        onClick={() => setIsDropdownOpen(!isDropdownOpen)}
      >
        <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{selectedYear}</span>
        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
      </div>

      {isDropdownOpen && (
        <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg z-20">
          <div className="py-1 max-h-48 overflow-y-auto">
            {academicYears.map((year) => (
              <button
                key={year.academicYearId}
                onClick={() => handleYearSelect(year.academicYearId)}
                className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors ${year.academicYearDescription === selectedYear ? 'bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-medium' : 'text-gray-700 dark:text-gray-300'
                  }`}
              >
                {year.academicYearDescription}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};