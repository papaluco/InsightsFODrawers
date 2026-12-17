import { currencyFormate } from '../utility';

type Formatter = (value: number | string) => string;

export const KPI_FORMATTERS: Record<number, Formatter> = {
  // Currency KPIs
  13: value => currencyFormate(typeof value === 'string' ? parseFloat(value) : value),

  // PNA — preserve two decimal places (benchmarkId 14)
  14: value => {
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    if (!Number.isFinite(numValue)) return '—';
    return `${numValue.toFixed(2)}%`;
  },

  // ENP — preserve two decimal places (benchmarkId 15)
  15: value => {
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    if (!Number.isFinite(numValue)) return '—';
    return `${numValue.toFixed(2)}%`;
  },
};
