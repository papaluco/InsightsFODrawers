import { IPermission, IResources, Scope } from '../../types';
import { RBAC_RESOURCE_NAMES, RBAC_RESOURCE_TYPES } from '../../constants';

// KPI card name -> RBAC resource (function) name, per provider.
// A KPI with no mapping is denied (fail-safe).
const SCHOOLCAFE_BENCHMARK_TO_RBAC_RESOURCE: Record<string, string> = {
  'A La Carte': 'ALaCarte',
  'Eco Dis': 'EcoDis',
  Meals: 'Meals',
  MPLH: 'MPLH',
  Reimbursement: 'Reimbursement',
  Revenue: 'Revenue',
  'Revenue per MEQ': 'RevenuePerMEQ', // NXT-80220
  ENP: 'ENP',
  Snack: 'Snack',
  Waste: 'Waste',
  PNA: 'PNA',
  Supper: 'Supper',
  Breakfast: 'Breakfast',
  Lunch: 'Lunch',
  MEQs: 'MEQs',
};

// PrimeroEdge Insights functions (NF_Function, module 111). The inventory KPIs
// share the single "InvValue" function, which is the only inventory permission
// PrimeroEdge defines. Every KPI card must be listed here or it is hidden for
// all PE users (NXT-78452: Eco Dis / A La Carte were missing).
const PRIMEROEDGE_BENCHMARK_TO_RBAC_RESOURCE: Record<string, string> = {
  'A La Carte': 'ALaCarte',
  'Eco Dis': 'EcoDis',
  Meals: 'Meals',
  MPLH: 'MPLH',
  Reimbursement: 'Reimbursement',
  Revenue: 'Revenue',
  'Revenue per MEQ': 'RevenuePerMEQ', // NXT-80220
  ENP: 'ENP',
  Snack: 'Snack',
  Waste: 'Waste',
  PNA: 'PNA',
  Supper: 'Supper',
  Breakfast: 'Breakfast',
  Lunch: 'Lunch',
  MEQs: 'MEQs',
  'Inventory Value': 'InvValue',
  'Inventory Turnover Rate': 'InvValue',
  'Physical Inventory Discrepancy': 'InvValue',
};

export type RbacState = 'loading' | 'loaded' | 'failed';

export interface RbacPermissions {
  state: RbacState;
  viewPermissions: Set<string>;
}

// Providers don't agree on casing/whitespace in RBAC payloads ("EcoDis" vs
// "Eco Dis"), so the view set holds normalized (whitespace-free, lower-cased)
// resource names.
const normalizeName = (value: string | null | undefined): string =>
  (value ?? '').replace(/\s+/g, '').toLowerCase();

export const extractRbacViewPermissions = (
  rolesPermissions: IPermission[] | undefined,
): Set<string> => {
  const resources = getInsightsModuleResources(rolesPermissions) ?? [];

  return new Set(
    resources
      .filter((resource) =>
        resource.scopes?.some((scope) => normalizeName(scope) === 'view'),
      )
      .map((resource) => normalizeName(resource.resourceName)),
  );
};

const hasMappedRbacViewPermission = (
  kpiName: string,
  mapping: Record<string, string>,
  rbacViewPermissions: Set<string>,
): boolean => {
  const rbacResourceName = mapping[kpiName];

  // If there's no mapping, deny by default (fail-safe)
  if (!rbacResourceName) {
    return false;
  }

  return rbacViewPermissions.has(normalizeName(rbacResourceName));
};

export const hasSchoolCafeRbacViewPermission = (
  kpiName: string,
  rbacViewPermissions: Set<string>,
): boolean =>
  hasMappedRbacViewPermission(kpiName, SCHOOLCAFE_BENCHMARK_TO_RBAC_RESOURCE, rbacViewPermissions);

export const hasPrimeroEdgeRbacViewPermission = (
  kpiName: string,
  rbacViewPermissions: Set<string>,
): boolean =>
  hasMappedRbacViewPermission(kpiName, PRIMEROEDGE_BENCHMARK_TO_RBAC_RESOURCE, rbacViewPermissions);

export const hasProviderRbacAccess = (
  kpiName: string,
  isSchoolCafe: boolean,
  rbacPermissions: RbacPermissions,
): boolean => {
  // Both providers: require loaded RBAC data (fail-safe on error)
  if (rbacPermissions.state !== 'loaded') {
    return false;
  }

  return isSchoolCafe
    ? hasSchoolCafeRbacViewPermission(kpiName, rbacPermissions.viewPermissions)
    : hasPrimeroEdgeRbacViewPermission(kpiName, rbacPermissions.viewPermissions);
};

// Providers don't agree on casing/whitespace in RBAC payloads
const equalsIgnoreCase = (value: string | null | undefined, expected: string): boolean =>
  value?.trim().toLowerCase() === expected.toLowerCase();

export const getInsightsModuleResources = (
  rolesPermissions: IPermission[] | undefined,
): IResources[] | undefined =>
  rolesPermissions?.find((perm) => equalsIgnoreCase(perm.moduleName, 'Insights'))
    ?.resources;

// Resource GUIDs differ per environment, so identify the resource by name + type.
// SchoolCafe models Benchmark Configuration as a Subpage, PrimeroEdge as an Action.
const isBenchmarkConfigurationResource = (
  resource: IResources,
  type: string,
): boolean =>
  equalsIgnoreCase(resource.resourceName, RBAC_RESOURCE_NAMES.BENCHMARK_CONFIGURATION) &&
  equalsIgnoreCase(resource.type, type);

// The resource may be top-level or nested under its parent Page
const findBenchmarkConfigurationResources = (
  resources: IResources[] | undefined,
  type: string,
): IResources[] =>
  (resources ?? []).flatMap((resource) => [
    ...(isBenchmarkConfigurationResource(resource, type) ? [resource] : []),
    ...findBenchmarkConfigurationResources(resource.resources, type),
  ]);

// The Subpage is authoritative when present; the Action is only a fallback,
// so a same-name Action can't widen access the Subpage restricts.
const hasBenchmarkConfigurationScope = (
  resources: IResources[] | undefined,
  scope: Scope,
): boolean => {
  const subpageResources = findBenchmarkConfigurationResources(resources, RBAC_RESOURCE_TYPES.SUBPAGE);
  const matches = subpageResources.length
    ? subpageResources
    : findBenchmarkConfigurationResources(resources, RBAC_RESOURCE_TYPES.ACTION);

  return matches.some((resource) =>
    resource.scopes?.some((s) => equalsIgnoreCase(s, scope)),
  );
};

export const canViewBenchmarkConfiguration = (
  resources?: IResources[],
): boolean => hasBenchmarkConfigurationScope(resources, "View");

export const canEditBenchmarkConfiguration = (
  resources?: IResources[],
): boolean => hasBenchmarkConfigurationScope(resources, "Edit");

// Menu Analysis belongs to the Menu Planning module, so search every module's
// resource tree (top-level or nested) for it by name. Fails closed: no
// permissions / no matching resource / no View scope = no access.
const hasResourceScope = (
  resources: IResources[] | undefined,
  resourceName: string,
  scope: Scope,
): boolean =>
  (resources ?? []).some(
    (resource) =>
      (equalsIgnoreCase(resource.resourceName, resourceName) &&
        resource.scopes?.some((s) => equalsIgnoreCase(s, scope))) ||
      hasResourceScope(resource.resources, resourceName, scope),
  );

export const canViewMenuAnalysis = (
  rolesPermissions: IPermission[] | undefined,
): boolean =>
  (rolesPermissions ?? []).some((module) =>
    hasResourceScope(module.resources, RBAC_RESOURCE_NAMES.MENU_ANALYSIS, 'View'),
  );

// NXT-77202 Security & Access: Performance Comparison requires View on the Insights
// "Performance Comparison" resource (NXT-77203), top-level or nested under Insights Dashboard.
// Fails closed for both providers: no profile / no resource / no View scope = no access.
export const canViewPerformanceComparison = (
  rolesPermissions: IPermission[] | undefined,
): boolean =>
  hasResourceScope(
    getInsightsModuleResources(rolesPermissions),
    RBAC_RESOURCE_NAMES.PERFORMANCE_COMPARISON,
    'View',
  );

export const canUpdateBenchmarkConfiguration = (
  resources: IResources[] | undefined,
): boolean => canEditBenchmarkConfiguration(resources);
