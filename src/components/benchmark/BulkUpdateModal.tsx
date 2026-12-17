import React, { useMemo, useState } from 'react';
import { X, TrendingUp, AlertTriangle } from 'lucide-react';
import { BulkUpdateModalProps, BulkUpdateValues, ExtendedKPIColumnKey } from '../../types';
import {
  isValidNumericPrecision,
  isWithinNumericRange,
  processSignedPercentageInput,
  sanitizeSignedIntegerInput,
  sanitizeSignedDecimalInput,
  isValidPasteLength
} from '../../utility';
import { ALL_KPI_CONFIG, EXTENDED_KPI_CONFIG, KPI_LABELS, withWasteUnit } from '../../constants';
import { useStore } from '../../store/useStore';
import { EXTENDED_BENCHMARK_COLUMNS } from '../../constants/tableColumns';

const buildInitialValues = (
  extendedKPIs: ExtendedKPIColumnKey[]
): BulkUpdateValues => {
  const core = Object.fromEntries(
    Object.keys(KPI_LABELS).map(k => [k, ""])
  );

  const extended = Object.fromEntries(
    extendedKPIs.map(k => [k, ""])
  );

  return { ...core, ...extended } as BulkUpdateValues;
};

const getConfigAllowDecimal = (config: unknown): boolean => {
  return typeof config === 'object' && config !== null && 'allowDecimal' in config
    ? (config as Record<string, unknown>).allowDecimal === true
    : false;
};

export const BulkUpdateModal: React.FC<BulkUpdateModalProps> = ({
  show,
  onClose,
  onApply,
  extendedKPIs=[]
}) => {

   const initialValues = useMemo(
    () => buildInitialValues(extendedKPIs),
    [extendedKPIs]
  );
  const [updates, setUpdates] =
    useState<BulkUpdateValues>(initialValues);
  const isWastePercent = useStore((state) => state.wasteDisplayUnit) === 'percent';
  const getConfig = (field: string) => withWasteUnit(field, ALL_KPI_CONFIG[field], isWastePercent);

  const isWithinBulkInputRange = (
    value: string,
    config: (typeof ALL_KPI_CONFIG)[string],
  ) => {
    if (!config.validation) return true;

    const maxMagnitude = Math.max(
      Math.abs(config.validation.min ?? 0),
      Math.abs(config.validation.max ?? 0),
    );

    return isWithinNumericRange(value, -maxMagnitude, maxMagnitude);
  };

  const handleInputChange = (
    field: keyof BulkUpdateValues,
    rawValue: string,
  ) => {
    
    const config = getConfig(field);
    const noComma = rawValue.replace(/,/g, "");

    if (config.type === "percentage") {
      const processed = processSignedPercentageInput(noComma);
      if (processed !== null) {
        setUpdates((prev) => ({ ...prev, [field]: processed }));
      }
      return;
    }

    const cleaned = config.allowDecimal
      ? sanitizeSignedDecimalInput(noComma)
      : sanitizeSignedIntegerInput(noComma);

    if (!isValidNumericPrecision(cleaned, config.validation?.precision)) {
      return;
    }

    if (!isWithinBulkInputRange(cleaned, config)) {
      return;
    }

    setUpdates((prev) => ({
      ...prev,
      [field]: cleaned,
    }));
  };

  const handlePaste = (
    e: React.ClipboardEvent<HTMLInputElement>,
    field: keyof BulkUpdateValues,
  ) => {
    e.preventDefault();

    const raw = e.clipboardData.getData("text");
    const config = getConfig(field);

    const cleaned =
      config.type === "percentage"
        ? (processSignedPercentageInput(raw.replace(/[^\d-]/g, "")) ?? "")
        : config.allowDecimal
          ? sanitizeSignedDecimalInput(raw)
          : sanitizeSignedIntegerInput(raw);

    if (!isValidPasteLength(cleaned, config.type)) return;
    
    handleInputChange(field, cleaned);
  };


  const formatValue = (
    val?: string,
    type?: string,
    allowDecimal?: boolean
  ): string => {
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

   const mergedKPIConfig = useMemo(() => {
    const extendedSet = new Set(extendedKPIs);
    // Maintain fixed order of extended KPIs based on EXTENDED_KPI_CONFIG definition
    const orderedExtendedKeys = Object.keys(EXTENDED_KPI_CONFIG) as ExtendedKPIColumnKey[];
    const extendedEntries = orderedExtendedKeys
      .filter(k => extendedSet.has(k))
      .map(k => [k, EXTENDED_BENCHMARK_COLUMNS[k]] as const)
      .filter(([, v]) => !!v);

    return [
      ...Object.entries(KPI_LABELS).map(([key, config]) => [key, withWasteUnit(key, config, isWastePercent)] as const),
      ...extendedEntries
    ];
  }, [extendedKPIs, isWastePercent]);

  const reset = () => setUpdates(initialValues);

  const handleApply = () => {
    onApply(updates);
    reset();
    onClose();
  };

  const handleCancel = () => {
    reset();
    onClose();
  };
  if (!show) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-50 transition-opacity"
        onClick={handleCancel}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-2xl w-full mx-auto transform transition-all max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/40 rounded-full flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Bulk Update KPIs</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Apply changes to all sites at once</p>
              </div>
            </div>
            <button
              onClick={handleCancel}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6">
            <div className="mb-4 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <div className="flex items-start space-x-2">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div className="text-sm text-amber-800">
                  <p className="font-medium mb-1">Important Notes:</p>
                  <ul className="list-disc list-inside space-y-1 text-xs">
                    <li>Enter positive values to increase values, negative to decrease</li>
                    <li>Grid values cannot go below zero - decreases will be capped at zero</li>
                    <li>Leave fields blank to skip updating that KPI</li>
                    <li>Changes apply to all sites currently visible in the table</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 ">
              {mergedKPIConfig.map(([key, config]) => (
                <div key={key} className="space-y-2 flex flex-col justify-between">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    {config.label} ({config.symbol})
                  </label>
                  <input
                    type="text"
                    inputMode={getConfigAllowDecimal(config) ? "decimal" : "numeric"}
                    maxLength={config.type === "percentage" ? 4 : 7}
                    value={formatValue(
                      updates[key as keyof BulkUpdateValues],
                      config.type,
                      getConfigAllowDecimal(config)
                    )}
                    onChange={(e) => handleInputChange(key as keyof BulkUpdateValues, e.target.value)}
                    onPaste={(e) =>handlePaste(e, key as keyof BulkUpdateValues)}
                    placeholder="0"
                    className="w-16 px-2 py-1 text-sm text-center border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200 dark:border-gray-700">
            <button
              onClick={handleCancel}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 transition-colors"
            >
              Apply Changes
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
