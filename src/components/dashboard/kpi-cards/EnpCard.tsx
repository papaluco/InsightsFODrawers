import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { percentageDecimalFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

export const EnpCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={percentageDecimalFormatStrategy}
    />
  );
};
