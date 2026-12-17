export const formatMplhValue = (value: number | null | undefined): string => {
  if (value == null) {
    return '-';
  }

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const formatMplhDisplay = (value: number | null | undefined): string => {
  if (value === 0) {
    return '-';
  }

  return formatMplhValue(value);
};

export const formatMplhDifference = (value: number | null | undefined): string => {
  if (value == null || value === 0) {
    return '0.00';
  }

  const formatted = Number(Math.abs(value)).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (value > 0) {
    return `+${formatted}`;
  }

  return `-${formatted}`;
};

export const formatMplh = formatMplhDisplay;

export const formatTotalMplh = (value: number | null | undefined): string => {
  if (value == null) {
    return '0.00';
  }

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const formatMplhTrendBarValue = (
  value: number | null | undefined
): string => {
  if (value == null) {
    return '-';
  }

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const formatMplhTrendTooltipValue = (
  value: number | null | undefined
): string => {
  if (value == null || value === 0) {
    return '-';
  }

  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

export const formatSignedMplhDifference = (value: number | null | undefined): string => {
  if (value == null || value === 0) {
    return '0.00';
  }

  const formatted = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (value > 0) {
    return `+${formatted}`;
  }

  return `-${formatted}`;
};

export const formatMplhHours = (value: number | null | undefined): string =>
  Number(value ?? 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
