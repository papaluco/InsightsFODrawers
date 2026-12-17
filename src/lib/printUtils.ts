/**
 * Print / PDF export utilities for Schoolie Insights.
 * Uses browser-native window.print() — no third-party rendering libraries.
 */

/** Returns today's date formatted as YYYY-MM-DD. */
export const getPrintDateSuffix = (): string =>
  new Date().toISOString().slice(0, 10);

/** Returns the canonical filename for a saved PDF. */
export const getPrintFilename = (): string =>
  `Schoolie_Insights_${getPrintDateSuffix()}.pdf`;

/**
 * Waits for Recharts SVG charts to settle in their final render state.
 * Recharts performs a two-pass layout; 1 200 ms covers even slow machines.
 */
export const waitForChartsToRender = (delayMs = 1200): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, delayMs));

/**
 * Renames the document title to influence the browser's "Save as PDF"
 * filename prompt, calls window.print(), then restores the original title.
 *
 * @param onBefore  - Called synchronously before the delay / print dialog.
 * @param onAfter   - Called after the print dialog closes (best-effort; ~500 ms).
 * @param chartDelay - How long to wait for charts to render (ms).
 */
export const triggerPrint = async (
  onBefore?: () => void,
  onAfter?: () => void,
  chartDelay = 1200,
): Promise<void> => {
  onBefore?.();
  await waitForChartsToRender(chartDelay);

  const originalTitle = document.title;
  document.title = getPrintFilename();

  window.print();

  // Restore after the dialog is dismissed (timing is best-effort)
  setTimeout(() => {
    document.title = originalTitle;
    onAfter?.();
  }, 500);
};

/**
 * Opens the dedicated print page in a new tab.
 * Auth cookies/localStorage carry over automatically.
 */
export const openPrintWindow = (path: string): void => {
  const url = `${window.location.origin}${path}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};

/** Formats a Date for the PDF header (e.g., "Monday, 13 May 2026"). */
export const formatPrintHeaderDate = (date: Date = new Date()): string =>
  date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

/** Formats a date range for the PDF sub-header. */
export const formatPrintDateRange = (start: Date, end: Date): string => {
  const fmt = (d: Date) =>
    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return `${fmt(start)} – ${fmt(end)}`;
};
