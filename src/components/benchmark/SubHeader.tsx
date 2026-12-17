import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Calendar, Info, History } from 'lucide-react';
import { useApiData } from '../../hooks/useApiData';
import { useStore } from '../../store/useStore';


interface SubHeaderProps {
  siteTypeFilter?: React.ReactNode;
  hasChanges?: boolean;
  requestSave?: () => void;
  autofillControls?: React.ReactNode;
  onHistoryClick?: () => void;
  bulkUpdateButton?: React.ReactNode;
  isDisable?: boolean;
}

export const SubHeader: React.FC<SubHeaderProps> = ({
  siteTypeFilter, hasChanges, requestSave,
  autofillControls, onHistoryClick, bulkUpdateButton,
   isDisable
}) => {
  const { academicYears, getKPIsBenchMarks } = useApiData();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const { selectedYear, setSelectedYear, setIsLoadingAcademicYears } = useStore();
  const [showTooltip, setShowTooltip] = useState(false);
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

  const handleYearSelect = (year: number) => {
    if (hasChanges) {
      // Logic to handle unsaved changes can be added here
      requestSave && requestSave();
    } else {
      getKPIsBenchMarks(year);
      setSelectedYear(year);
      setIsDropdownOpen(false);
      setIsLoadingAcademicYears(true);
    }
  };
  const handleHistoryClick = () => {
    onHistoryClick && onHistoryClick();
  }

  const onDropdownToggle = () => {
     if (!isDisable) {
       setIsDropdownOpen(!isDropdownOpen);
     }
    }
  return (
    <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          {siteTypeFilter}
        </div>
        <div className="flex items-center space-x-2">
          <div className="relative">
            <Info
              className="w-4 h-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 cursor-help transition-colors"
              onMouseEnter={() => setShowTooltip(true)}
              onMouseLeave={() => setShowTooltip(false)}
            />
            {showTooltip && (() => {
              const icon = document.querySelector('.cursor-help') as HTMLElement | null;
              const rect = icon?.getBoundingClientRect();
              const left = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
              const top = rect ? rect.top : 0;
              const style: React.CSSProperties = {
                position: 'fixed',
                left,
                top,
                transform: 'translate(-50%, -100%)',
                width: 320,
                zIndex: 9999,
              };

              return (
                <div
                  id="subheader-tooltip"
                  style={style}
                  className="bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs rounded-lg p-3 shadow-xl border border-gray-200 dark:border-gray-700 transition-opacity"
                  onMouseEnter={() => setShowTooltip(true)}
                  onMouseLeave={() => setShowTooltip(false)}
                >
                  <div className="space-y-1">
                    <p>Enter daily values for money ($) and count (#) values.</p>
                    <p>Numbers to the right of benchmarks reflect previous year's actual values.</p>
                  </div>

                  {/* Tooltip arrow */}
                  <div
                    style={{ position: 'absolute', left: '50%', top: '100%', transform: 'translateX(-50%)' }}
                    className="w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-white dark:border-t-gray-800"
                  />
                </div>
              );
            })()}
          </div>
          <div className="relative" ref={dropdownRef} aria-disabled={isDisable}>
            <div
              className={`flex items-center space-x-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded px-3 py-1  hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors ${isDisable ? 'opacity-50 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400' : 'cursor-pointer'}`}
              onClick={onDropdownToggle}
              
            >
              <Calendar className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>{academicYears?.find(y => y.academicYearId === selectedYear)?.academicYearDescription
                ?? selectedYear
                ?? 'Select year'}</span>

              <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
            </div>

            {isDropdownOpen && (
              <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg z-20">

                <div className="py-1 max-h-48 overflow-y-auto">
                  {academicYears?.map((year) => (
                    <button
                      key={year.academicYearId}
                      onClick={() => handleYearSelect(year.academicYearId)}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors ${year.academicYearId === selectedYear ? 'bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 font-medium' : 'text-gray-700 dark:text-gray-300'
                        }`}
                    >
                      {year.academicYearDescription}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {autofillControls}
          {bulkUpdateButton}
          <button
            onClick={handleHistoryClick}
            disabled={isDisable}
            className={`flex items-center space-x-2 px-3 py-1 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${isDisable ? 'opacity-50 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400' : ''}`}
          >
            <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>View History</span>
          </button>
        </div>
      </div>
    </div >
  );
};