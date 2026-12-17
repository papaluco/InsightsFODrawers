import React from 'react';
import { ExceptionDetails, InventoryValuePayload } from '../../../types';
import { useStore } from '../../../store/useStore';
import { CUSTOM } from '../constants';
import { BaseKPICard } from './BaseKPICard';
import { currencyFormatStrategy } from './formatStrategies';
import { neutralPerformanceStrategy } from './performanceStrategy';
import { KPICardProps } from './types';

const getInventoryMessage = (
  inventoryInfo: InventoryValuePayload | ExceptionDetails | null,
  isCustomTimeframe: boolean
): string => {
  if (!isCustomTimeframe || !inventoryInfo) {
    return '';
  }

  if ('messageText' in inventoryInfo && typeof inventoryInfo.messageText === 'string') {
    return inventoryInfo.messageText;
  }

  if (
    'ExceptionData' in inventoryInfo &&
    inventoryInfo.ExceptionData &&
    typeof inventoryInfo.ExceptionData.EndUserMessage === 'string'
  ) {
    return inventoryInfo.ExceptionData.EndUserMessage;
  }

  return '';
};

export const InventoryKPICard: React.FC<KPICardProps> = (props) => {
  const { darkMode, inventoryInfo, selectedTimeframe } = useStore();
  const isCustomTimeframe = selectedTimeframe === CUSTOM;
  const inventoryMessage = getInventoryMessage(inventoryInfo, isCustomTimeframe);

  const footerContent = (
    <div className="mt-4 space-y-2">
      <div className="flex justify-between text-sm">
        <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>
          {inventoryMessage}
        </span>
      </div>
    </div>
  );

  return (
    <BaseKPICard
      {...props}
      value={inventoryMessage ? '$ -' : props.value}
      formatStrategy={currencyFormatStrategy}
      performanceStrategy={neutralPerformanceStrategy}
      footerContent={footerContent}
    />
  );
};
