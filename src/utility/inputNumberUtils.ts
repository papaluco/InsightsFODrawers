export const sanitizeIntegerInput = (value: string): string => {
  const cleaned = value.replace(/\D/g, "");

  if (cleaned === "") return "0";

  // remove leading zeros
  return String(Number(cleaned));
};

export const isValidPercentageInteger = (value: string): boolean => {
  if (value === "") return true;
  return /^\d+$/.test(value);
};

export const isWithinPercentageRange = (value: string): boolean => {
  if (value === "") return true;

  const num = Number(value);
  if (Number.isNaN(num)) return false;

  return num <= 100;
};

export const processPercentageInput = (value: string): string | null => {
  const cleaned = value.replace(/\D/g, "");

  if (cleaned === "") return "0";

  if (!isValidPercentageInteger(cleaned)) return null;
  if (!isWithinPercentageRange(cleaned)) return null;

  return String(Number(cleaned));
};

export const sanitizeIntegerPaste = (text: string): string => {
  const cleaned = text.replace(/\D/g, "");
  return cleaned === "" ? "0" : String(Number(cleaned));
};

export const sanitizeDecimalInput = (value: string): string => {
  const cleaned = value.replace(/[^\d.]/g, "");
  const hasTrailingDot = cleaned.endsWith(".");
  const parts = cleaned.split(".");

  if (parts.length === 1) {
    return parts[0] === "" ? "0" : String(Number(parts[0]));
  }

  const integerPart = parts[0] === "" ? "0" : String(Number(parts[0]));
  const decimalPart = parts.slice(1).join("");

  if (hasTrailingDot && decimalPart === "") {
    return `${integerPart}.`;
  }

  return `${integerPart}.${decimalPart}`;
};

export const sanitizeDecimalPaste = (text: string): string => {
  const cleaned = text.replace(/[^\d.]/g, "");
  const parts = cleaned.split(".");

  if (parts.length === 1) {
    return parts[0] === "" ? "0" : String(Number(parts[0]));
  }

  const integerPart = parts[0] === "" ? "0" : String(Number(parts[0]));
  const decimalPart = parts.slice(1).join("");

  return decimalPart === "" ? integerPart : `${integerPart}.${decimalPart}`;
};

export const sanitizeSignedIntegerInput = (value: string): string => {
  const cleaned = value.replace(/[^\d-]/g, "");

  // allow only one leading -
  if (cleaned === "-") return "-";

  const num = Number(cleaned);
  if (Number.isNaN(num)) return "";

  return String(num);
};

export const sanitizeSignedDecimalInput = (value: string): string => {
  const cleaned = value.replace(/[^\d.-]/g, "");
  const hasTrailingDot = cleaned.endsWith(".");

  if (cleaned === "" || cleaned === "-") return cleaned;
  if (cleaned === ".") return "0.";
  if (cleaned === "-.") return "-0.";

  const isNegative = cleaned.startsWith("-");
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;
  const parts = unsigned.split(".");

  const integerPartRaw = parts[0] ?? "";
  const integerPart = integerPartRaw === "" ? "0" : String(Number(integerPartRaw));
  const decimalPart = parts.slice(1).join("");
  const signPrefix = isNegative ? "-" : "";

  if (hasTrailingDot && decimalPart === "") {
    return `${signPrefix}${integerPart}.`;
  }

  if (decimalPart === "") {
    return `${signPrefix}${integerPart}`;
  }

  return `${signPrefix}${integerPart}.${decimalPart}`;
};

// allows -100 to 100 integers only
export const processSignedPercentageInput = (value: string): string | null => {
  const val = value.trim();

  if (val === "" || val === "-") return val;

  // allow optional leading - and digits only
  if (!/^-?\d+$/.test(val)) return null;

  const num = Number(val);
  if (Number.isNaN(num)) return null;

  if (num < -100 || num > 100) return null;

  return String(num);
};

// Validate if pasted value is within allowed length limits
export const isValidPasteLength = (value: string, fieldType: string): boolean => {
  const length = value.toString().length;
  
  if (fieldType === "percentage") {
    return length <= 2; // Max 2 digits for percentage fields
  }
  
  return length <= 6; // Max 6 digits for non-percentage fields
};

const getNormalizedNumber = (value: string): number | null => {
  if (value === "" || value === "-" || value === "." || value === "-.") return null;

  const normalized = value.endsWith(".") ? value.slice(0, -1) : value;
  if (normalized === "" || normalized === "-") return null;

  const num = Number(normalized);
  return Number.isNaN(num) ? null : num;
};

export const isValidNumericPrecision = (
  value: string,
  precision?: number,
): boolean => {
  if (precision === undefined) return true;

  const decimalPart = value.split(".")[1];
  if (!decimalPart) return true;

  return decimalPart.length <= precision;
};

export const isWithinNumericRange = (
  value: string,
  min?: number,
  max?: number,
): boolean => {
  const num = getNormalizedNumber(value);
  if (num === null) return true;

  if (min !== undefined && num < min) return false;
  if (max !== undefined && num > max) return false;

  return true;
};

export const clampNumericValue = (
  value: number,
  options?: { min?: number; max?: number; precision?: number },
): number => {
  let nextValue = value;

  if (options?.min !== undefined) {
    nextValue = Math.max(options.min, nextValue);
  }

  if (options?.max !== undefined) {
    nextValue = Math.min(options.max, nextValue);
  }

  if (options?.precision !== undefined) {
    nextValue = Number(nextValue.toFixed(options.precision));
  }

  return nextValue;
};

