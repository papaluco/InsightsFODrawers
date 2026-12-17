// FAKE DATA — all values/names invented. No real customer data.
// Imports are relative to the prototype repo's own `src/` (copy of source/src).
export const ACHIEVED = 1;      // favorable
export const NOT_ACHIEVED = 2;  // unfavorable
export const NOT_CONFIGURED = 3;

export type Scenario<T> = {
  favorable: T;
  unfavorable: T;
  notConfigured: T;
  /** The app treats "no data" as undefined / null / an empty payload — never zeros. */
  noData: undefined;
};
