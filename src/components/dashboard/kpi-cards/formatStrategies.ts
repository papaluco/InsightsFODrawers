import { KPI } from '../../../types';

export interface ValueFormatStrategy {
  format: (value: number | string) => string;
}

const parseNumeric = (value: number | string): number | null => {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
};

const fallbackToString = (value: number | string): string => {
  return typeof value === 'string' ? value : value.toString();
};

export const currencyFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return `$${numericValue.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  },
};

export const percentageFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return `${Math.round(numericValue)}%`;
  },
};

export const percentageDecimalFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return `${numericValue.toFixed(2)}%`;
  },
};

export const numberFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return numericValue.toLocaleString();
  },
};

export const meqsFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return numericValue.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  },
};

export const mplhFormatStrategy: ValueFormatStrategy = {
  format: (value) => {
    const numericValue = parseNumeric(value);
    if (numericValue === null) {
      return fallbackToString(value);
    }
    return numericValue.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  },
};

const strategyByUnit: Record<string, ValueFormatStrategy> = {
  Percentage: percentageFormatStrategy,
  Currency: currencyFormatStrategy,
  Number: numberFormatStrategy,
};

export const resolveFormatStrategy = (kpi: KPI): ValueFormatStrategy => {
  return strategyByUnit[kpi.unitText] ?? numberFormatStrategy;
};
