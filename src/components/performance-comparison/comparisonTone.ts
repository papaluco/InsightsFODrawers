import type { ComparisonTone } from "./comparisonDisplay";

/**
 * Status visuals for Performance Comparison. Colours come from the user's Insights display
 * preferences (--insights-*-light/dark CSS vars, same fallbacks as utility/benchmarkStatusColor);
 * every status also has text and an icon, so colour is never the only signal.
 * Class strings stay literal so Tailwind generates them.
 */
const TONE_TEXT: Record<"light" | "dark", Record<ComparisonTone, string>> = {
  light: {
    favorable: "text-[color:var(--insights-favorable-light,#16a34a)]",
    unfavorable: "text-[color:var(--insights-unfavorable-light,#dc2626)]",
    neutral: "text-[color:var(--insights-neutral-light,#4b5563)]",
  },
  dark: {
    favorable: "text-[color:var(--insights-favorable-dark,#4ade80)]",
    unfavorable: "text-[color:var(--insights-unfavorable-dark,#f87171)]",
    neutral: "text-[color:var(--insights-neutral-dark,#9ca3af)]",
  },
};

const TONE_BORDER: Record<"light" | "dark", Record<ComparisonTone, string>> = {
  light: {
    favorable: "border-[color:var(--insights-favorable-light,#16a34a)]",
    unfavorable: "border-[color:var(--insights-unfavorable-light,#dc2626)]",
    neutral: "border-[color:var(--insights-neutral-light,#4b5563)]",
  },
  dark: {
    favorable: "border-[color:var(--insights-favorable-dark,#4ade80)]",
    unfavorable: "border-[color:var(--insights-unfavorable-dark,#f87171)]",
    neutral: "border-[color:var(--insights-neutral-dark,#9ca3af)]",
  },
};

export const toneText = (tone: ComparisonTone, darkMode: boolean): string => TONE_TEXT[darkMode ? "dark" : "light"][tone];

export const toneBorder = (tone: ComparisonTone, darkMode: boolean): string => TONE_BORDER[darkMode ? "dark" : "light"][tone];
