import React from 'react';
import { KPI_TYPES } from '../../../constants';
import { BaseKPICard } from './BaseKPICard';
import { InventoryKPICard } from './InventoryKPICard';
import { InventoryTurnoverRateCard } from './InventoryTurnoverRateCard';
import { ParticipationRateCard } from './ParticipationRateCard';
import { PhysicalInventoryDiscrepancyCard } from './PhysicalInventoryDiscrepancyCard';
import { RevenueCard } from './RevenueCard';
import { RevenuePerMeqCard } from './RevenuePerMeqCard';
import { FoodWasteCard } from './FoodWasteCard';
import { SupperParticipationCard } from './SupperParticipationCard';
import { PnaCard } from './PnaCard';
import { EnpCard } from './EnpCard';
import { MplhCard } from './MplhCard';
import { AlaCarteCard } from './AlaCarteCard';
import { ReimbursablesCard } from './ReimbursablesCard';
import { KPICardProps } from './types';

type KPICardComponent = React.ComponentType<KPICardProps>;

const KPI_CARD_REGISTRY: Record<string, KPICardComponent> = {
  [KPI_TYPES.REVENUE]: RevenueCard,
  [KPI_TYPES.REVENUE_PER_MEQ]: RevenuePerMeqCard, // NXT-80220
  [KPI_TYPES.WASTE]: FoodWasteCard,
  [KPI_TYPES.INVENTORY]: InventoryKPICard,
  [KPI_TYPES.INVENTORY_TURNOVER_RATE]: InventoryTurnoverRateCard,
  [KPI_TYPES.BREAKFAST]: ParticipationRateCard,
  [KPI_TYPES.LUNCH]: ParticipationRateCard,
  [KPI_TYPES.SNACK]: ParticipationRateCard,
  [KPI_TYPES.ECODIS]: ParticipationRateCard,
  [KPI_TYPES.SUPPER]: SupperParticipationCard,
  [KPI_TYPES.PHYSICAL_INVENTORY_DISCREPANCY]: PhysicalInventoryDiscrepancyCard,
  [KPI_TYPES.MPLH]: MplhCard,
  [KPI_TYPES.PNA]: PnaCard,
  [KPI_TYPES.ENP]: EnpCard,
  [KPI_TYPES.A_LA_CARTE]: AlaCarteCard,
  [KPI_TYPES.REIMBURSABLES]: ReimbursablesCard,
};

export const getKPICardComponent = (kpiName: string): KPICardComponent => {
  return KPI_CARD_REGISTRY[kpiName] ?? BaseKPICard;
};
