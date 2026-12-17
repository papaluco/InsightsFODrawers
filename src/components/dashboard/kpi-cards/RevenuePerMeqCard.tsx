import React from 'react';
import { BaseKPICard } from './BaseKPICard';
import { currencyFormatStrategy } from './formatStrategies';
import { KPICardProps } from './types';

// NXT-80220: "Follows the same rules, logic and user interface as Total Revenue" — so this is
// RevenueCard with a different KPI. Production registers it in kpiCardFactory next to RevenueCard
// ([KPI_TYPES.REVENUE_PER_MEQ]: RevenuePerMeqCard).
export const RevenuePerMeqCard: React.FC<KPICardProps> = (props) => {
  return (
    <BaseKPICard
      {...props}
      formatStrategy={currencyFormatStrategy}
    />
  );
};
