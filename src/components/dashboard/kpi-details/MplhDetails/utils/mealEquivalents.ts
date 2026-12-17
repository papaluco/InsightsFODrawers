import type {
  MplhDetailSite,
  MplhMealEquivalentFactors,
} from "../../../../../types/dashboard";
import { includesSupperMeals } from "../constants";

export interface MeqBreakdownRow {
  /** Sentence-style category, matching the MEQs drawer ("12,345 breakfasts") */
  mealCategory: string;
  /** Operator between the category and the factor: "x" for counts, "÷" for dollars */
  symbolText: string;
  factor: number;
  meq: number;
}

const count = (v: number) => v.toLocaleString();
const money = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Rebuilds the MPLH meal equivalent math for a single site from the counts the grid
 * already shows and the conversion factors the details API returns, so the school
 * screen can explain its MEQs the way the MEQs drawer does.
 */
export function buildMeqBreakdown(
  site: MplhDetailSite | undefined,
  factors: MplhMealEquivalentFactors | undefined,
): MeqBreakdownRow[] {
  // The factors are what the table explains, so they alone decide whether it renders —
  // a period that served nothing still shows every category at a count of 0.
  if (!factors) return [];

  const includeSupper = includesSupperMeals();

  const mealRows: Array<[string, number, number]> = [
    ["Breakfasts", site?.breakfastMeals ?? 0, factors.breakfastMealEquivalents],
    ["Lunches", site?.lunchMeals ?? 0, factors.lunchMealEquivalents],
    ["Snacks", site?.snackMeals ?? 0, factors.snackMealEquivalents],
    ...(includeSupper
      ? [["Suppers", site?.supperMeals ?? 0, factors.supperMealEquivalents ?? 0] as [string, number, number]]
      : []),
    ["Adult Breakfasts", site?.adultBreakfastMeals ?? 0, factors.adultBreakfastMealEquivalents],
    ["Adult Lunches", site?.adultLunchMeals ?? 0, factors.adultLunchMealEquivalents],
    ["Adult Snacks", site?.adultSnackMeals ?? 0, factors.adultSnackMealEquivalents],
    ...(includeSupper
      ? [["Adult Suppers", site?.adultSupperMeals ?? 0, factors.adultSupperMealEquivalents ?? 0] as [string, number, number]]
      : []),
  ];

  const rows: MeqBreakdownRow[] = mealRows.map(([label, meals, factor]) => ({
    mealCategory: `${count(meals)} ${label}`,
    symbolText: "x",
    factor,
    meq: meals * (factor ?? 0),
  }));

  // A la carte converts dollars to meals, so it divides by its factor.
  const alaCarte = site?.alaCarteSaleAmount ?? 0;
  const alaCarteFactor = factors.alacarteMealEquivalents ?? 0;
  rows.push({
    mealCategory: `$${money(alaCarte)} In A La Carte Sales`,
    symbolText: "÷",
    factor: alaCarteFactor,
    meq: alaCarteFactor > 0 ? alaCarte / alaCarteFactor : 0,
  });

  return rows;
}
