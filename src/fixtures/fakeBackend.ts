// PROTOTYPE ONLY — the fake "backend". Every production API call (lib/api, lib/service/**) is
// stubbed to return the handover's fake fixtures, shaped exactly as the real loaders expect
// (the loaders unwrap the API envelope, so these return the payload itself).
//
// Which scenario each KPI shows:
//   ?scenario=favorable | unfavorable | notConfigured | noData   → every KPI
//   (none)                                                        → a realistic mix (DEFAULT_MIX)
import {
  alaCarte, reimbursables, pnaDetails, pnaRegion, enpDetails, enpRegion, mplhDetails, mplhSchoolView,
  mplhRegion, mplhSite, inventoryValue, inventoryTurnover, physicalInventoryDiscrepancy, mealParticipation,
  mealsADP, meals, wasteDetails, revenue, meqs, ecoDis, ecoDisSchoolEligibility, kpiList, schoolPerformance,
  schoolPerformanceNoData, revenueTrend, inventoryTrend, dateFilterData, regionSites, authorizedSites,
  FAKE_REGION_ID, FAKE_USER_ID,
} from './index';
import type { Scenario } from './_common';
import type { IUser } from '../types';

type Key = 'favorable' | 'unfavorable' | 'notConfigured' | 'noData';

const DEFAULT_MIX: Record<string, Key> = {
  Revenue: 'unfavorable', MEQs: 'unfavorable', Meals: 'favorable', 'Eco Dis': 'favorable',
  Breakfast: 'favorable', Lunch: 'favorable', Snack: 'favorable', Supper: 'favorable', Waste: 'favorable',
  'Inventory Value': 'favorable', 'Inventory Turnover Rate': 'favorable', 'Physical Inventory Discrepancy': 'favorable',
  MPLH: 'unfavorable', PNA: 'unfavorable', ENP: 'favorable', 'A La Carte': 'favorable', Reimbursement: 'favorable',
};

const forced = (): Key | null => {
  const s = new URLSearchParams(window.location.search).get('scenario');
  return s === 'favorable' || s === 'unfavorable' || s === 'notConfigured' || s === 'noData' ? s : null;
};

const pick = <T,>(kpi: string, s: Scenario<T>): T | undefined => s[forced() ?? DEFAULT_MIX[kpi] ?? 'favorable'];

/** Resolve after a tick so loading skeletons render briefly, like a real call. */
const ok = async <T,>(value: T): Promise<T> => {
  await new Promise((r) => setTimeout(r, 120));
  return value;
};

// NXT-80220: Revenue per MEQ has no payload of its own; its benchmark is the KPI's configured goal.
// Actual is ~$4.07 (Revenue ÷ MEQs). ?rpm=above|at|below|none overrides; otherwise it follows ?scenario=.
const revenuePerMeqGoal = (): number => {
  const rpm = new URLSearchParams(window.location.search).get('rpm');
  if (rpm === 'above') return 3.5;
  if (rpm === 'at') return 4.07;
  if (rpm === 'none') return 0;
  if (rpm === 'below') return 8.92;
  const s = forced();
  return s === 'favorable' ? 3.5 : s === 'notConfigured' ? 0 : 8.92;
};

export const fake = {
  revenue: () => ok(pick('Revenue', revenue)),
  meqs: () => ok(pick('MEQs', meqs)),
  meals: () => ok(pick('Meals', meals)),
  mealsADP: () => ok(mealsADP),
  mealParticipation: () => ok(pick('Lunch', mealParticipation)),
  ecoDis: () => ok(pick('Eco Dis', ecoDis)),
  ecoDisSchools: () => ok(ecoDisSchoolEligibility),
  waste: () => ok(pick('Waste', wasteDetails)),
  inventoryValue: () => ok(pick('Inventory Value', inventoryValue)),
  inventoryTurnover: () => ok(pick('Inventory Turnover Rate', inventoryTurnover)),
  physicalInventory: () => ok(pick('Physical Inventory Discrepancy', physicalInventoryDiscrepancy)),
  alaCarte: () => ok(pick('A La Carte', alaCarte)),
  reimbursables: () => ok(pick('Reimbursement', reimbursables)),
  pnaRegion: () => ok(pick('PNA', pnaRegion)),
  pnaDetails: () => ok(pick('PNA', pnaDetails)),
  enpRegion: () => ok(pick('ENP', enpRegion)),
  enpDetails: () => ok(pick('ENP', enpDetails)),
  mplhRegion: () => ok(mplhRegion),
  mplhSite: () => ok(mplhSite),
  mplhDetails: (schoolView: boolean) => ok(pick('MPLH', schoolView ? mplhSchoolView : mplhDetails)),
  schoolPerformance: () => ok(forced() === 'noData' ? schoolPerformanceNoData : schoolPerformance),
  trend: () => ok(revenueTrend),
  inventoryTrend: () => ok(inventoryTrend),
  kpis: () => ok(kpiList.map((k) => (k.name === 'Revenue per MEQ' ? { ...k, goal: revenuePerMeqGoal() } : k))),
  dateFilters: () => ok(dateFilterData),
  sites: () => ok(regionSites),
  authorizedSites: () => ok(authorizedSites),
  // Full view access to every Insights KPI + the actions the dashboard checks.
  userProfile: (): Promise<IUser> =>
    ok({
      UserId: String(FAKE_USER_ID),
      UserGuid: '00000000-0000-0000-0000-000000005001',
      Name: 'Demo Director',
      UserName: 'demo.director',
      EmailVerified: true,
      FirstName: 'Demo',
      LastName: 'Director',
      Email: 'demo.director@example.org',
      Roles: ['District Admin'],
      GroupGuid: '00000000-0000-0000-0000-00000000g001',
      GroupName: 'Demo District',
      RolesPermissions: [
        {
          moduleName: 'Insights',
          moduleId: 'insights',
          functions: [],
          resources: [
            'ALaCarte', 'EcoDis', 'Meals', 'MPLH', 'Reimbursement', 'Revenue', 'ENP', 'Snack', 'Waste', 'PNA',
            'Supper', 'Breakfast', 'Lunch', 'MEQs', 'InvValue', 'RevenuePerMEQ',
          ].map((resourceName) => ({
            resourceName,
            resourceGuid: `guid-${resourceName}`,
            resourceType: 'Function',
            type: 'Function',
            scopes: ['View'] as never,
          })),
        },
      ],
    } as IUser),
  ids: { regionId: FAKE_REGION_ID, userId: FAKE_USER_ID },
};
