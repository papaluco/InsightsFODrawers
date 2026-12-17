import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { percentageFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

export const SupperParticipationCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={percentageFormatStrategy}
    />
  );
};
