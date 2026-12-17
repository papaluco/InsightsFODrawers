import { BENCHMARKS_STATUS } from "../constants";
import type { ExportStatus } from "../components/export/contracts/ExportContracts";

type StatusId = number | null | undefined;
type Variant = "subtle" | "primary";

type ColorConfig = {
  achieved: { subtle: string; primary: string };
  notAchieved: { subtle: string; primary: string };
  default: { subtle: string; primary: string };
};

// Semantic text classes read CSS variables set by InsightsDisplayPreferencesProvider
// (see buildSemanticTextVars). Fallbacks are the production Tailwind shades, so
// defaults render exactly as before. Class strings must stay literal for Tailwind.
const FAVORABLE_LIGHT = "text-[color:var(--insights-favorable-light,#16a34a)]";
const FAVORABLE_DARK = "text-[color:var(--insights-favorable-dark,#4ade80)]";
const UNFAVORABLE_LIGHT = "text-[color:var(--insights-unfavorable-light,#dc2626)]";
const UNFAVORABLE_DARK = "text-[color:var(--insights-unfavorable-dark,#f87171)]";
const NEUTRAL_LIGHT = "text-[color:var(--insights-neutral-light,#4b5563)]";
const NEUTRAL_DARK = "text-[color:var(--insights-neutral-dark,#9ca3af)]";

// Active "NEEDS ATTENTION" filter chip in KPI drawers: solid Unfavorable fill in both
// themes (default = the previous bg-red-600 / border-red-600).
export const NEEDS_ATTENTION_ACTIVE =
  "bg-[color:var(--insights-unfavorable-light,#dc2626)] border-[color:var(--insights-unfavorable-light,#dc2626)] text-white";

const COLOR_MAP: Record<"light" | "dark", ColorConfig> = {
  light: {
    achieved: {
      subtle: FAVORABLE_LIGHT,
      primary: FAVORABLE_LIGHT,
    },
    notAchieved: {
      subtle: UNFAVORABLE_LIGHT,
      primary: UNFAVORABLE_LIGHT,
    },
    default: {
      subtle: NEUTRAL_LIGHT,
      // Unconfigured benchmark in a headline value: normal body text, not a status color
      primary: "text-gray-900",
    },
  },
  dark: {
    achieved: {
      subtle: FAVORABLE_DARK,
      primary: FAVORABLE_DARK,
    },
    notAchieved: {
      subtle: UNFAVORABLE_DARK,
      primary: UNFAVORABLE_DARK,
    },
    default: {
      subtle: NEUTRAL_DARK,
      primary: "text-white",
    },
  },
};

export const getTextColor = (
  statusId: StatusId,
  darkMode: boolean,
  variant: Variant = "subtle",
): string => {
  const theme = darkMode ? "dark" : "light";
  const colors = COLOR_MAP[theme];
  switch (statusId) {
    case BENCHMARKS_STATUS.ACHIEVED:
      return colors.achieved[variant];
    case BENCHMARKS_STATUS.NOT_ACHIEVED:
      return colors.notAchieved[variant];
    default:
      return colors.default[variant];
  }
};

/**
 * The single benchmark verdict every view colours from: the status id the API sent
 * (3 = NOT_CONFIGURED stays neutral); a missing one is not configured. The benchmark
 * value is deliberately not an input: a zero benchmark is a real benchmark.
 */
export const resolveBenchmarkStatusId = (statusId: StatusId): number =>
  statusId ?? BENCHMARKS_STATUS.NOT_CONFIGURED;

/** Reads a status field off a KPI payload; ExceptionDetails payloads carry none, so null. */
export const readBenchmarkStatusId = (
  source: object | null | undefined,
  key: string,
): number | null =>
  source && key in source ? (source as Record<string, number>)[key] ?? null : null;

/**
 * PDF/CSV counterpart of getTextColor — same three-way switch on the status id,
 * but returns the renderer-agnostic ExportStatus instead of a Tailwind class.
 * Keeps exports and UI in step: an unassigned benchmark stays neutral, not green.
 */
export const getExportStatus = (statusId: StatusId): ExportStatus => {
  switch (statusId) {
    case BENCHMARKS_STATUS.ACHIEVED:
      return "good";
    case BENCHMARKS_STATUS.NOT_ACHIEVED:
      return "bad";
    default:
      return "neutral";
  }
};
export interface IMealParticipationStatusArgs {
  /** benchmarkStatusId from a site-scoped detail response */
  siteStatusId?: number | null;
  /** The dashboard card's status — only valid at the card's own scope */
  cardStatusId?: number | null;
  isSiteScopedView: boolean;
  actual: number;
  benchmark: number;
}

/**
 * Breakfast / Lunch / Snack / Supper drawer verdict. Site detail status first; at the
 * card's scope, the card's verdict (so a zero benchmark colours like the card);
 * otherwise compare ourselves — participation is "higher is better".
 */
export const resolveMealParticipationStatusId = ({
  siteStatusId,
  cardStatusId,
  isSiteScopedView,
  actual,
  benchmark,
}: IMealParticipationStatusArgs): number => {
  if (siteStatusId != null) return siteStatusId;
  if (!isSiteScopedView && cardStatusId != null) return cardStatusId;
  if (!(benchmark > 0)) return BENCHMARKS_STATUS.NOT_CONFIGURED;
  return actual >= benchmark ? BENCHMARKS_STATUS.ACHIEVED : BENCHMARKS_STATUS.NOT_ACHIEVED;
};
