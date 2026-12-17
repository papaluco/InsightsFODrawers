import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { KPICardProps } from './types';

export const InventoryTurnoverRateCard: React.FC<KPICardProps> = (props) => {
  const valueContent = typeof props.value === 'string' ? (
    <span className="text-3xl font-bold">
      {props.value}
    </span>
  ) : undefined;

  return (
    <BaseKPICard
      {...props}
      valueContent={valueContent}
    />
  );
};
