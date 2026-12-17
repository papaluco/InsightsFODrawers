import { useState, useEffect, useRef } from "react";

interface UseDebounceSearchOptions {
  /** Debounce delay in milliseconds (default: 300) */
  delay?: number;
}

/**
 * Custom hook for debouncing search input with immediate UI responsiveness.
 *
 * Returns both the immediate and debounced values:
 * - `value`: updated instantly as the user types (for input feedback)
 * - `debouncedValue`: updated after the user stops typing (for API/filter operations)
 *
 * @param initialValue - Starting search value
 * @param options - Configuration options
 * @returns Object with `value`, `setValue`, `debouncedValue`, and `setDebouncedValue`
 *
 * @example
 * const { value, setValue, debouncedValue } = useDebounceSearch("", { delay: 300 });
 *
 * return (
 *   <input value={value} onChange={(e) => setValue(e.target.value)} />
 * );
 */
export function useDebounceSearch(
  initialValue: string = "",
  options: UseDebounceSearchOptions = {}
) {
  const { delay = 300 } = options;

  const [value, setValue] = useState(initialValue);
  const [debouncedValue, setDebouncedValue] = useState(initialValue);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [value, delay]);

  return { value, setValue, debouncedValue, setDebouncedValue };
}
