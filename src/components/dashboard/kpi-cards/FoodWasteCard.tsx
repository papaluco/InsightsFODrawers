import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { currencyFormatStrategy, percentageDecimalFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';
import { useStore } from '../../../store/useStore';
import { isWasteInPercent } from '../../../utility/wasteDisplay';

export const FoodWasteCard: React.FC<KPICardProps> = (props) => {
  // % or $ per the district setting the Waste API echoes back
  const isPercent = useStore((state) => isWasteInPercent(state.wasteInfo));
  return (
    <BaseKPICard
      {...props}
      formatStrategy={isPercent ? percentageDecimalFormatStrategy : currencyFormatStrategy}
    />
  );
};
