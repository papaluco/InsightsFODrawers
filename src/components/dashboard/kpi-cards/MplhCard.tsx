import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { mplhFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

export const MplhCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={mplhFormatStrategy}
    />
  );
};
