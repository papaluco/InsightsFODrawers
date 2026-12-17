import type { MplhMealEquivalentFactors } from "../../../../types/dashboard";
import { APP_NAMES } from "../../../../constants";
import { storage } from "../../../../lib/storage";

const BASE_FIELDS = [
  { key: "breakfastMealEquivalents", label: "Breakfast" },
  { key: "lunchMealEquivalents", label: "Lunch" },
  { key: "snackMealEquivalents", label: "Snack" },
  { key: "adultBreakfastMealEquivalents", label: "Adult Breakfast" },
  { key: "adultLunchMealEquivalents", label: "Adult Lunch" },
  { key: "adultSnackMealEquivalents", label: "Adult Snack" },
  { key: "alacarteMealEquivalents", label: "A La Carte" },
] as const satisfies ReadonlyArray<{
  key: keyof MplhMealEquivalentFactors;
  label: string;
}>;

const PE_ONLY_FIELDS = [
  { key: "supperMealEquivalents", label: "Supper" },
  { key: "adultSupperMealEquivalents", label: "Adult Supper" },
] as const satisfies ReadonlyArray<{
  key: keyof MplhMealEquivalentFactors;
  label: string;
}>;

/**
 * Get MPLH meal equivalent fields based on the application type.
 * PE includes Supper and Adult Supper factors; SC does not.
 */
export function getMplhMealEquivalentFields() {
  const isSchoolCafe = storage.get("isSchoolCafe") === APP_NAMES.SCHOOL_CAFE;

  if (isSchoolCafe) {
    return BASE_FIELDS;
  }

  // PE: insert Supper and Adult Supper after their respective base meals
  return [
    BASE_FIELDS[0], // Breakfast
    BASE_FIELDS[1], // Lunch
    BASE_FIELDS[2], // Snack
    PE_ONLY_FIELDS[0], // Supper (new for PE)
    BASE_FIELDS[3], // Adult Breakfast
    BASE_FIELDS[4], // Adult Lunch
    BASE_FIELDS[5], // Adult Snack
    PE_ONLY_FIELDS[1], // Adult Supper (new for PE)
    BASE_FIELDS[6], // A La Carte
  ];
}

// Keep the base export for backward compatibility (SC behavior)
export const MPLH_MEAL_EQUIVALENT_FIELDS = BASE_FIELDS;
