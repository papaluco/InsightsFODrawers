export const THEME_COLORS = {
  LIGHT_BG: '#ffffff',
  DARK_BG: '#1f2937',   // Tailwind gray-800 — matches bg-gray-800 used across dark-mode surfaces
} as const;

// Padding (px) added around chart when copying as image.
// Extra left/bottom for Y-axis and X-axis labels.
export const CHART_CAPTURE_PADDING = {
  top: 12,
  right: 16,
  bottom: 28,
  left: 28,
} as const;
