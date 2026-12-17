import React from 'react';
import { useStore } from '../../store/useStore';
import {
  isValidNumericPrecision,
  isWithinNumericRange,
  processPercentageInput,
  sanitizeDecimalInput,
  sanitizeDecimalPaste,
  sanitizeIntegerInput,
  sanitizeIntegerPaste
} from "../../utility";

interface EditableCellProps {
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number' | 'currency' | 'percentage';
  allowDecimal?: boolean;
  validation?: {
    min?: number;
    max?: number;
    precision?: number;
  };
  className?: string;
  previousYearActual?: string;
  onNavigate?: (direction: 'up' | 'down' | 'left' | 'right') => void;
  cellId?: string;
  disabled?: boolean;
}

export const EditableCell: React.FC<EditableCellProps> = ({
  value,
  onChange,
  type = 'text',
  allowDecimal = false,
  validation,
  className = "",
  previousYearActual,
  onNavigate,
  cellId,
  disabled = false
}) => {
  const { benchmarkOriginalData } = useStore();
  const formatValue = (val?: string): string => {
    if (val == null || val === '') return '';

    const numericValue = parseFloat(val.toString().replace(/[^\d.\-]/g, ''));
    if (isNaN(numericValue)) return val;

    switch (type) {
      case 'number':
        return allowDecimal ? val : Math.floor(numericValue).toLocaleString('en-US');
      case 'currency':
        return Math.floor(numericValue).toLocaleString('en-US');
      case 'percentage':
        return val; // Keep as-is for percentages
      default:
        return val;
    }
  };

  const handleChange = (newValue: string) => {
    if (type !== "percentage") {
      const sanitizedValue = allowDecimal ? sanitizeDecimalInput(newValue) : sanitizeIntegerInput(newValue);

      if (!isValidNumericPrecision(sanitizedValue, validation?.precision)) {
        return;
      }

      if (!isWithinNumericRange(sanitizedValue, validation?.min, validation?.max)) {
        return;
      }

      onChange(sanitizedValue);
      return;
    }

    const processed = processPercentageInput(newValue);
    if (processed !== null) {
      onChange(processed);
    }
  };


const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
  e.preventDefault();
  
  const raw = e.clipboardData.getData("text");
  const cleaned = allowDecimal ? sanitizeDecimalPaste(raw) : sanitizeIntegerPaste(raw);
  if(cleaned.toString().length > 8) return; // Prevent pasting more than 8 digits for percentage
  handleChange(cleaned);
};



  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!onNavigate) return;

    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        onNavigate('up');
        break;
      case 'ArrowDown':
      case 'Enter':
        e.preventDefault();
        onNavigate('down');
        break;
      case 'ArrowLeft':
        // Only navigate if cursor is at the beginning
        if ((e.target as HTMLInputElement).selectionStart === 0) {
          e.preventDefault();
          onNavigate('left');
        }
        break;
      case 'ArrowRight':
      case 'Tab':
        // Only navigate if cursor is at the end (for right arrow) or always (for tab)
        const input = e.target as HTMLInputElement;
        if (e.key === 'Tab' || input.selectionStart === input.value.length) {
          e.preventDefault();
          onNavigate('right');
        }
        break;
    }
  };
  const displayValue = formatValue(value);

  // Check if current benchmark is greater than previous year actual
  const isBenchmarkAboveActual = previousYearActual && value &&
    parseFloat(value) > parseFloat(previousYearActual);

  return (
    <td className={`px-4 py-4 text-center min-w-[120px] ${className}`}>
      <div className="flex items-center justify-center space-x-2">
        <input
          type="text"
          value={displayValue}
          maxLength={type === "percentage" ? 3 : 10}
          pattern={allowDecimal ? "[0-9.]*" : "[0-9]*"}
          inputMode={allowDecimal ? "decimal" : "numeric"}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          data-cell-id={cellId}
          onPaste={handlePaste}
          disabled={disabled}
          className="w-16 px-2 py-1 text-sm text-center border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-colors disabled:bg-gray-100 dark:disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed"
        />

        {benchmarkOriginalData?.isPriorYearBenchmarkAvailable && <span className={`text-xs min-w-[24px] ${isBenchmarkAboveActual ? 'text-red-600 dark:text-red-400' : 'text-gray-500 dark:text-gray-400'
          }`}>
          {formatValue(previousYearActual)}
        </span>}

      </div>
    </td>
  );
};
