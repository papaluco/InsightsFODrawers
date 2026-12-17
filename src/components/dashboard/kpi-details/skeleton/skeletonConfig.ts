/**
 * Skeleton configuration for KPI detail pages.
 * Layout variants are based on UI structure, not KPI names.
 *
 * Variants:
 * - participation: 3 overview cards + summary + 4-row table (Breakfast, Lunch, Snack, Supper)
 * - overview-table: 3 overview cards + summary + 1 table (MEQs, A La Carte, etc.)
 * - multi-table: 3 overview cards + summary + 2-3 tables (ENP, MPLH)
 * - pna: 3 overview cards + summary + 1 table (PNA Details by School only)
 * - eligibility: overview table + summary table + school table (Eco Dis)
 * - inventory: 6 cards + 2 tables (Inventory Value, Inventory Discrepancy)
 * - discrepancy: specialized inventory discrepancy layout
 */

export type KpiDetailsSkeletonVariant =
  | 'participation'
  | 'overview-table'
  | 'multi-table'
  | 'pna'
  | 'eligibility'
  | 'inventory'
  | 'discrepancy';

export interface SkeletonTableConfig {
  type: 'table';
  /** Number of rows to render (not counting header) */
  rows: number;
  /** Number of columns in the table */
  columns: number;
}

export interface SkeletonSectionConfig {
  type: 'table' | 'text';
  rows?: number;
  columns?: number;
}

export interface SkeletonVariantConfig {
  /** Number of overview cards (typically 3) */
  cards: number;
  /** Show summary text skeleton below cards */
  summary: boolean;
  /** Sections below the overview */
  sections: SkeletonSectionConfig[];
  /** Show about metric section */
  aboutMetric: boolean;
}

/**
 * Maps each variant to its layout configuration.
 * Geometry must match the loaded component's approximate height/structure.
 */
export const SKELETON_CONFIG: Record<KpiDetailsSkeletonVariant, SkeletonVariantConfig> = {
  // Breakfast, Lunch, Snack, Supper
  participation: {
    cards: 3,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 5, // Free, Reduced, Paid, separator gap, Total
        columns: 7, // Eligibility Type, Enrolled, ADA, Meals, ADP, ADP %, Participation %
      },
    ],
    aboutMetric: false,
  },

  // MEQs, A La Carte, Reimbursables
  'overview-table': {
    cards: 3,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 4,
        columns: 5,
      },
    ],
    aboutMetric: false,
  },

  // ENP, MPLH
  'multi-table': {
    cards: 3,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 5, // Meal Type table (Breakfast, Lunch, Snack, Supper, Total)
        columns: 6,
      },
      {
        type: 'table',
        rows: 6, // School Details table
        columns: 9,
      },
    ],
    aboutMetric: false,
  },

  // PNA (single Details by School table)
  pna: {
    cards: 3,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 10, // Matches default page size
        columns: 6, // School, Enrolled, PNA, PNA %, Benchmark, Difference
      },
    ],
    aboutMetric: false,
  },

  // Eco Dis
  eligibility: {
    cards: 3, // Eco Dis Overview: Actual, Benchmark, Difference
    summary: true, // Summary description text
    sections: [
      {
        type: 'table',
        rows: 4, // Eligibility Summary (Free, Reduced, Paid, Total Free/Reduced)
        columns: 3,
      },
      {
        type: 'table',
        rows: 10, // School Eligibility table (matches default page size)
        columns: 8,
      },
    ],
    aboutMetric: false,
  },

  // Inventory Value, Physical Inventory Discrepancy
  inventory: {
    cards: 6,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 4,
        columns: 4,
      },
      {
        type: 'table',
        rows: 3,
        columns: 4,
      },
    ],
    aboutMetric: false,
  },

  // Physical Inventory Discrepancy (specialized)
  discrepancy: {
    cards: 6,
    summary: true,
    sections: [
      {
        type: 'table',
        rows: 4,
        columns: 5,
      },
    ],
    aboutMetric: false,
  },
};
