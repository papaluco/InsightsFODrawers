import type {
  MealRegion,
  MealsEligibility,
} from '../components/distribution/order-details/types';
import { APP_NAMES } from '../constants';
import { storage } from '../lib/storage';

export interface IMealCounts {
  free: number;
  reduced: number;
  paid: number;
  total: number;
  freePercentage: number;
  reducedPercentage: number;
  paidPercentage: number;
}

export interface IMealProgramGroup {
  /** Short name shown on the card and group row, e.g. "SNP" */
  name: string;
  /** Full program name, e.g. "School Nutrition Programs" */
  description: string;
  /** Share of this program in all meals (as returned by the API) */
  sharePercentage: number;
  counts: IMealCounts;
  mealTypes: MealRegion[];
}

export interface IMealServiceBreakdown {
  /** False for responses without programMealsList — meal types are listed flat */
  isGroupedByProgram: boolean;
  /**
   * True when the breakdown was narrowed to the SNP program (SchoolCafé). `programs`
   * then holds only SNP and `totals` are SNP's own counts.
   */
  isSnpOnly: boolean;
  /**
   * True when the breakdown was narrowed to a single program (SNP-only, or the program the
   * user picked). The all-programs grand total and its benchmark verdict then don't apply.
   */
  isFiltered: boolean;
  programs: IMealProgramGroup[];
  totals: IMealCounts;
}

export interface IMealServiceBreakdownOptions {
  /** Keep only the SNP program (SchoolCafé shows SNP alone in Meal Service Overview) */
  snpOnly?: boolean;
  /** Keep only the program with this short name — the card selected in the drawer */
  programName?: string | null;
}

/** Short code of the School Nutrition Programs group in programMealsList */
export const SNP_PROGRAM_CODE = 'SNP';

const EMPTY_COUNTS: IMealCounts = {
  free: 0,
  reduced: 0,
  paid: 0,
  total: 0,
  freePercentage: 0,
  reducedPercentage: 0,
  paidPercentage: 0,
};

/** SchoolCafé limits Meal Service Overview (drawer and exports) to the SNP program */
export const isSnpOnlyMealService = (): boolean =>
  storage.get('isSchoolCafe') === APP_NAMES.SCHOOL_CAFE;

type MealCountFields = Omit<MealRegion, 'mealType'>;

export const toMealCounts = (row: MealCountFields): IMealCounts => ({
  free: row.freeMealCount ?? 0,
  reduced: row.reducedMealCount ?? 0,
  paid: row.paidMealCount ?? 0,
  total: row.totalMealCount ?? 0,
  freePercentage: row.freeMealCountPercentage ?? 0,
  reducedPercentage: row.reducedMealCountPercentage ?? 0,
  paidPercentage: row.paidMealCountPercentage ?? 0,
});

/**
 * Normalises the Meals detail response for the drawer and its exports. All figures are
 * taken from the response as-is; nothing is recalculated. When the response has no
 * program breakdown, its flat meal-type list becomes a single ungrouped program.
 *
 * With `snpOnly`, a program-grouped response is narrowed to the SNP program and the
 * totals become SNP's own, so no other program's figures surface. A flat response
 * carries no program identity and is returned unchanged.
 *
 * With `programName`, a program-grouped response is narrowed the same way to the program
 * the drawer shows; a name that matches no program leaves every program in place.
 */
export const getMealServiceBreakdown = (
  details: MealsEligibility | null | undefined,
  { snpOnly = false, programName = null }: IMealServiceBreakdownOptions = {},
): IMealServiceBreakdown => {
  const totals: IMealCounts = {
    free: details?.programTotalFreeMealCount ?? details?.totalFreeMealCount ?? 0,
    reduced: details?.programTotalReducedMealCount ?? details?.totalReducedMealCount ?? 0,
    paid: details?.programTotalPaidMealCount ?? details?.totalPaidMealCount ?? 0,
    total: details?.programTotalMealCount ?? details?.totalMealCount ?? 0,
    freePercentage:
      details?.programTotalFreeMealCountPercentage ?? details?.totalFreeMealCountPercentage ?? 0,
    reducedPercentage:
      details?.programTotalReducedMealCountPercentage ?? details?.totalReducedMealCountPercentage ?? 0,
    paidPercentage:
      details?.programTotalPaidMealCountPercentage ?? details?.totalPaidMealCountPercentage ?? 0,
  };

  const programList = details?.programMealsList;

  if (programList?.length) {
    const programs: IMealProgramGroup[] = programList.map((program) => ({
      name: program.programShortDescription || program.programDescription,
      description: program.programDescription,
      sharePercentage: program.mealCountPercentage ?? 0,
      counts: toMealCounts(program),
      mealTypes: program.mealsRegionList ?? [],
    }));

    if (snpOnly) {
      const snp = programs.find(
        (program) => program.name?.trim().toUpperCase() === SNP_PROGRAM_CODE,
      );
      return {
        isGroupedByProgram: true,
        isSnpOnly: true,
        isFiltered: true,
        totals: snp?.counts ?? EMPTY_COUNTS,
        programs: snp ? [snp] : [],
      };
    }

    // Same match as the drawer's card selection
    const selected = programName
      ? programs.find((program) => program.name === programName)
      : undefined;
    if (selected) {
      return {
        isGroupedByProgram: true,
        isSnpOnly: false,
        isFiltered: true,
        totals: selected.counts,
        programs: [selected],
      };
    }

    return { isGroupedByProgram: true, isSnpOnly: false, isFiltered: false, totals, programs };
  }

  const mealTypes = details?.mealsRegionList ?? [];

  return {
    isGroupedByProgram: false,
    isSnpOnly: false,
    isFiltered: false,
    totals,
    programs: mealTypes.length
      ? [{ name: '', description: '', sharePercentage: 100, counts: totals, mealTypes }]
      : [],
  };
};
