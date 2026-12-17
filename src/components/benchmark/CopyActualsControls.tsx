import React, { useState, useRef, useEffect } from 'react';
import { Copy, ChevronDown } from 'lucide-react';

import { useStore } from '../../store/useStore';


interface CopyActualsControlsProps {
  onCopyActuals: (sourceType: 'previous' | 'current') => void;
  onReset: () => void;
  isDisable?: boolean;
}

export const CopyActualsControls: React.FC<CopyActualsControlsProps> = ({
  onCopyActuals,
  onReset,
  isDisable = false 
}) => {
  const { academicYears, selectedYear } = useStore();
  
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const yearNames = academicYears.map(year => year.academicYearDescription);
  const yearIds = academicYears.map(year => year.academicYearId);
  const currentIndex = yearIds.indexOf(selectedYear || 0);
  
  const previousYear = currentIndex < yearNames.length - 1 ? yearNames[currentIndex + 1] : null;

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

  const handleCopyPrevious = () => {
    onCopyActuals('previous');
    setIsDropdownOpen(false);
  };

  const handleCopyCurrent = () => {
    onCopyActuals('current');
    setIsDropdownOpen(false);
  };

  const handleReset = () => {
    onReset();
    setIsDropdownOpen(false);
  };

  const onDropdownToggle = () => {
    if (!isDisable) {
      setIsDropdownOpen(!isDropdownOpen);
    }
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <div
        className={`flex items-center space-x-1 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors   ${
          isDisable
            ? "opacity-50 bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
            : "cursor-pointer"
        }`}
        onClick={onDropdownToggle}
      >
        <Copy className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        <span className="text-sm">Autofill</span>
        <ChevronDown
          className={`w-4 h-4 text-gray-400 transition-transform ${isDropdownOpen ? "rotate-180" : ""}`}
        />
      </div>

      {isDropdownOpen && (
        <div className="absolute top-full left-0 mt-1 w-64 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg z-20">
          <div className="py-1">
            {previousYear && (
              <button
                onClick={handleCopyPrevious}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
              >
                {previousYear} Averages
              </button>
            )}
            <button
              onClick={handleCopyCurrent}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
            >
              {yearNames[currentIndex]} Averages
            </button>
            <button
              onClick={handleReset}
              className="w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors border-t border-gray-200 dark:border-gray-700"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
};