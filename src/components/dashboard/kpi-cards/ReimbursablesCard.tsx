import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { currencyFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

export const ReimbursablesCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={currencyFormatStrategy}
    />
  );
};
