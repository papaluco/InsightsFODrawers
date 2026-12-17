import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { numberFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

export const MealsServedCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={numberFormatStrategy}
    />
  );
};
