type NumericInput = number | null | undefined;

/**
 * Sign for a Difference card, taken from the number itself — never from the
 * benchmark status. A gap that rounds to zero at the displayed precision, or a
 * missing value, gets no sign so the card reads "$0.00" rather than "+$0.00".
 */
export const getDifferenceSign = (
  value: NumericInput,
  fractionDigits: number = 2,
): "+" | "-" | "" => {
  const v = Number(value);
  if (!Number.isFinite(v) || Number(Math.abs(v).toFixed(fractionDigits)) === 0) return "";
  return v > 0 ? "+" : "-";
};

/** `format` prints the magnitude (e.g. formatCurrency, fmtPct); the sign is prepended here. */
export const formatSignedDifference = (
  value: NumericInput,
  format: (magnitude: number) => string,
  fractionDigits: number = 2,
): string => `${getDifferenceSign(value, fractionDigits)}${format(Math.abs(Number(value) || 0))}`;
