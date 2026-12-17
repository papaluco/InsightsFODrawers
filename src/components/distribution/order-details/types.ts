export interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  available: number;
  storage: StorageLocation;
  schools: {
    name: string;
    quantity: number;
  }[];
  substitutes?: SubstituteItem[];
}

export interface SubstituteItem {
  id: string;
  name: string;
  available: number;
  unit: string;
  conversionFactor: number;
}

export interface StorageLocation {
  category: string;
  location: string;
}

export interface MealRegion {
  mealType: string;
  freeMealCount: number;
  reducedMealCount: number;
  paidMealCount: number;
  freeMealCountPercentage: number;
  reducedMealCountPercentage: number;
  paidMealCountPercentage: number;
  totalMealCount: number;
}

/** One reimbursement program family (SNP, CACFP, SFSP, or a standalone program) with its meal types. */
export interface MealsProgram {
  programDescription: string;
  programShortDescription: string;
  freeMealCount: number;
  reducedMealCount: number;
  paidMealCount: number;
  totalMealCount: number;
  freeMealCountPercentage: number;
  reducedMealCountPercentage: number;
  paidMealCountPercentage: number;
  /** Share of this program in the meals of all programs */
  mealCountPercentage: number;
  mealsRegionList: MealRegion[];
}

export interface MealsEligibility {
  /** Flat meal-type rows — older responses only; the program breakdown replaces it. */
  mealsRegionList?: MealRegion[];
  /** Meals by reimbursement program, each with its meal types */
  programMealsList?: MealsProgram[];
  programTotalFreeMealCount?: number;
  programTotalReducedMealCount?: number;
  programTotalPaidMealCount?: number;
  programTotalMealCount?: number;
  programTotalFreeMealCountPercentage?: number;
  programTotalReducedMealCountPercentage?: number;
  programTotalPaidMealCountPercentage?: number;
  servingDays?: number;
  totalBreakfastMealCount: number;
  totalLunchMealCount: number;
  totalSnackMealCount: number;
  totalSupperMealCount: number;
  totalBreakfastLunchSnackMeals: number;
  totalFreeMealCount: number;
  totalReducedMealCount: number;
  totalPaidMealCount: number;
  totalMealCount: number;
  totalFreeMealCountPercentage: number;
  totalReducedMealCountPercentage: number;
  totalPaidMealCountPercentage: number;
  freeParticipationPercentage: number;
  reducedParticipationPercentage: number;
  paidParticipationPercentage: number;
  benchmark: number;
  benchmarkStatusId: number;
}
