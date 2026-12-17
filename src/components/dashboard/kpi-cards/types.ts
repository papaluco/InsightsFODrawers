import type { ReactNode } from 'react';
import { KPI } from '../../../types';
import { ValueFormatStrategy } from './formatStrategies';
import { PerformanceStrategy } from './performanceStrategy';

export interface KPICardProps {
  kpi: KPI;
  value: number | string;
  valueContent?: React.ReactNode;
  schoolBenchmark?: number;
  expectedBenchmark: number | string;
  status?: number;
  onClick?: () => void;
  formatStrategy?: ValueFormatStrategy;
  performanceStrategy?: PerformanceStrategy;
  footerContent?: ReactNode;
  kpiError?: string;
}
