import type { EnpMealTypeRow } from "../../../../types/dashboard";

/** Sort state for the client-side "ENP by Meal Type" table. */
export interface MealTypeSort {
  /** Column header label, or null when the table is in its original API order */
  column: string | null;
  order: "asc" | "desc";
}

/** Maps a column header label to the numeric row value it sorts on. */
const getSortableValue = (row: EnpMealTypeRow, column: string): number => {
  const map: { [key: string]: number } = {
    "FREE ELIGIBLE": row.freeEligibleCount,
    "REDUCED ELIGIBLE": row.reducedEligibleCount,
    "TOTAL ELIGIBLE": row.totalEligibleCount,
    "FREE PART.": row.freeParticipationCount,
    "REDUCED PART.": row.reducedParticipationCount,
    "TOTAL PART.": row.totalParticipationCount,
    "FREE NP": row.freeNonParticipationCount,
    "REDUCED NP": row.reducedNonParticipationCount,
    "TOTAL ENP": row.totalNonParticipationCount,
  };
  return map[column] ?? 0;
};

/**
 * Orders meal-type rows for display. Shared by the UI table and the PDF/CSV export
 * path so a downloaded file matches whatever the user is looking at on screen.
 * Returns the input array unchanged when no sort is applied.
 */
export const sortMealTypeRows = (
  rows: EnpMealTypeRow[],
  sort: MealTypeSort | undefined,
): EnpMealTypeRow[] => {
  if (!sort?.column) return rows;
  const { column, order } = sort;
  return [...rows].sort((a, b) => {
    const aVal = getSortableValue(a, column);
    const bVal = getSortableValue(b, column);
    return order === "asc" ? aVal - bVal : bVal - aVal;
  });
};
