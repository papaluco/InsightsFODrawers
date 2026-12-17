import type { KPI, NormalizedTrendPoint } from '../../../../types';

export interface TableShape {
  headers: string[];
  rows: (string | number)[][];
}

export interface ITrendColumnExtractor {
  extract(data: NormalizedTrendPoint[], kpi?: KPI): TableShape;
}
