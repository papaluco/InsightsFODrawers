export interface KPIBenchmarkConfig {
  kpiId: string;
  name: string;
  unit: string;
  description: string;
  defaultBenchmark: number;
  schoolBenchmark?: number;
  format: "integer" | "decimal" | "percentage";
  min: number;
  max: number;
  step: number;
  readOnly?: boolean;
  relationships?: {
    target_kpi_id: string;
    relationship_type: string;
    formula: string;
  }[];
}

export interface KPI {
  preferenceId: string;
  name: string;
  benchmarkDescription?: string;
  unitText: string;
  benchmarkId: number;
  goal: number;
  isActive?: boolean;
  displayOrder: number;
  userId: number;
  isFeatureEnabled?: boolean;
  isBenchmarkConfigRequired?: boolean;
  relationships?: {
    target_kpi_id: string;
    relationship_type: string;
    formula: string;
  }[];
}

export interface UserKPIPreference {
  id: string;
  user_id: string;
  kpi_id: string;
  is_hidden: boolean;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface KPIValue {
  id: string;
  kpi_id: string;
  value: number;
  date: string;
  school_id?: string;
  district_id: string;
  created_at?: string;
  updated_at?: string;
}

export interface KPIMetricInfo {
  [benchmarkId: number]: string;
}

export type ExtendedKPIColumnKey =
  | "inventoryTurnoverRate"
  | "physicalInventoryDiscrepancy"
  | "mplh"
  | "pna"
  | "enp"
  | "aLaCarte"
  | "reimbursables";

export type KPIKeyToIdMap = {
  [key: number]: ExtendedKPIColumnKey;
};

export interface BulkUpdateModalProps {
  show: boolean;
  onClose: () => void;
  onApply: (updates: BulkUpdateValues) => void;
  extendedKPIs: ExtendedKPIColumnKey[];
}

export type BulkUpdateValues = {
  ecoDis: string;
  breakfast: string;
  lunch: string;
  snack: string;
  supper: string;
  revenue: string;
  waste: string;
  meals: string;
  meQs: string;
} & Partial<Record<ExtendedKPIColumnKey, string>>;


export type KPIFieldDescriptor = {
  key: string;
  source: "value" | "benchmark" | "custom";
  customValue?: number; // for future static/calculated fields
};

export interface AllAIInsightsRequestPayload {
  startDate: string;
  endDate: string;
  dateRangeId: number;
  lunch: number;
  breakfast: number;
  snack: number;
  supper: number;
  revenue: number;
  ecoDis: number;
  waste: number;
  meals: number;
  meQs: number;
  inventoryValue: number;
  inventoryTurnoverRate: string;
  physicalInvDiscrepancyPercentageOfTotalInv: number;
  lunchBenchmark: number;
  breakfastBenchmark: number;
  snackBenchmark: number;
  supperBenchmark: number;
  revenueBenchmark: number;
  ecoDisBenchmark: number;
  wasteBenchmark: number;
  mealsBenchmark: number;
  meQsBenchmark: number;
  inventoryTurnoverRateBenchmark: string;
  physicalInventoryDiscrepancyBenchmark: number;
  showInventoryValue: boolean;
  showInventoryTurnoverRate: boolean;
  showPhysicalInvDiscrepancy: boolean;
  siteIdList: number[];
  siteTypeIdList: number[];
}
