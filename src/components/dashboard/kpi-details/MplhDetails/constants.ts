import { storage } from "../../../../lib/storage";
import { APP_NAMES } from "../../../../constants";

export const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;

export interface MplhColumn {
  label: string;
  key: string;
  align: "left" | "right";
}

export const SITE_TYPE_COLUMNS = [
  { label: "SITE TYPE", key: "siteType", align: "left" as const },
  { label: "BREAKFAST", key: "breakfastMeals", align: "right" as const },
  { label: "LUNCH", key: "lunchMeals", align: "right" as const },
  { label: "SNACK", key: "snackMeals", align: "right" as const },
  { label: "A LA CARTE", key: "alaCarteSaleAmount", align: "right" as const },
  { label: "OTHER", key: "others", align: "right" as const },
  { label: "MEQs", key: "totalMealEquivalent", align: "right" as const },
  { label: "HOURS", key: "actualHour", align: "right" as const },
  { label: "MPLH", key: "mplh", align: "right" as const },
  { label: "BENCHMARK", key: "benchmark", align: "right" as const },
  { label: "DIFFERENCE", key: "difference", align: "right" as const },
] as const;

export const SCHOOL_COLUMNS = [
  { label: "SCHOOL", key: "school", align: "left" as const },
  { label: "BREAKFAST", key: "breakfastMeals", align: "right" as const },
  { label: "LUNCH", key: "lunchMeals", align: "right" as const },
  { label: "SNACK", key: "snackMeals", align: "right" as const },
  { label: "A LA CARTE", key: "alaCarteSaleAmount", align: "right" as const },
  { label: "OTHER", key: "others", align: "right" as const },
  { label: "MEQs", key: "meqs", align: "right" as const },
  { label: "HOURS", key: "hours", align: "right" as const },
  { label: "MPLH", key: "mplh", align: "right" as const },
  { label: "BENCHMARK", key: "benchmark", align: "right" as const },
  { label: "DIFFERENCE", key: "difference", align: "right" as const },
] as const;

/** Supper is a PrimeroEdge-only meal category; SchoolCafe has no supper meals. */
export const includesSupperMeals = (): boolean =>
  storage.get("isSchoolCafe") !== APP_NAMES.SCHOOL_CAFE;

const SUPPER_COLUMN: MplhColumn = { label: "SUPPER", key: "supperMeals", align: "right" };

/** Supper sits after Snack, ahead of A La Carte. */
const withSupper = (columns: readonly MplhColumn[]): readonly MplhColumn[] => {
  const snackIndex = columns.findIndex((col) => col.key === "snackMeals");
  return [...columns.slice(0, snackIndex + 1), SUPPER_COLUMN, ...columns.slice(snackIndex + 1)];
};

export const getSiteTypeColumns = (showSupper: boolean): readonly MplhColumn[] =>
  showSupper ? withSupper(SITE_TYPE_COLUMNS) : SITE_TYPE_COLUMNS;

export const getSchoolColumns = (showSupper: boolean): readonly MplhColumn[] =>
  showSupper ? withSupper(SCHOOL_COLUMNS) : SCHOOL_COLUMNS;


/** Shown under the overview cards when the period returned no meals or hours. */
export const EMPTY_OVERVIEW_TEXT = "No meals or labor hours were recorded for the selected period.";
