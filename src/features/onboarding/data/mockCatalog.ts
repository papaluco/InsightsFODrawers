// MOCK reference data (districts, implementers, modules). UI reads it through services/catalog.ts only.
import type { District, Implementer, ModuleId, ModuleInfo } from '../domain/types';

export const MOCK_MODULES: ModuleInfo[] = [
  { id: 'eligibility', name: 'Eligibility', description: 'Applications, income surveys, direct certification and grace periods.' },
  { id: 'familyhub', name: 'FamilyHub', description: 'Parent-facing payments, refunds, restrictions and staff accounts.' },
  { id: 'pos', name: 'Accountability / POS', description: 'Point of sale, attendance, claiming, programs and charge limits.' },
];

export const MOCK_IMPLEMENTERS: Implementer[] = [
  { id: 'imp-1', name: 'Jordan Rivera' },
  { id: 'imp-2', name: 'Sam Okafor' },
  { id: 'imp-3', name: 'Taylor Brooks' },
  { id: 'imp-4', name: 'Casey Nguyen' },
  { id: 'imp-5', name: 'Riley Chen' },
  { id: 'imp-6', name: 'Morgan Patel' },
];

const NAMED_DISTRICTS: District[] = [
  {
    id: 'dist-001',
    name: 'Lakeside ISD',
    sites: ['Lakeside High School', 'Lakeside Middle School', 'Lakeside Elementary', 'Lakeview Primary', 'Lakeside Early Learning Center'],
    licensedModules: ['eligibility', 'familyhub', 'pos'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-002',
    name: 'Riverbend USD',
    sites: ['Riverbend High', 'Riverbend Middle', 'Cottonwood Elementary', 'Willow Elementary'],
    licensedModules: ['eligibility', 'pos'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-003',
    name: 'Oakmont ISD',
    sites: ['Oakmont High', 'Oakmont Junior High', 'Maple Elementary'],
    licensedModules: ['familyhub'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-004',
    name: 'Cedar Valley SD',
    sites: ['Cedar Valley High', 'Cedar Ridge Elementary', 'Pinecrest Elementary'],
    licensedModules: ['eligibility'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-005',
    name: 'Summit County Schools',
    sites: ['Summit High', 'Summit Middle', 'Alpine Elementary', 'Basin Elementary', 'Ridgeline K-8'],
    licensedModules: ['eligibility', 'familyhub', 'pos'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-006',
    name: 'Harbor City USD',
    sites: ['Harbor City High', 'Bayview Middle', 'Seaside Elementary'],
    licensedModules: ['eligibility', 'pos'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-007',
    name: 'Pine Ridge ISD',
    sites: ['Pine Ridge High', 'Pine Ridge Elementary'],
    licensedModules: ['pos'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-008',
    name: 'Prairie Wind SD',
    sites: ['Prairie Wind High', 'Prairie Wind Elementary', 'Sage Creek Elementary'],
    licensedModules: [],
    // Simulates "license information unavailable" (non-blocking warning).
    licenseInfoAvailable: false,
    implementationComplete: false,
    isDemoDistrict: false,
  },
  {
    id: 'dist-009',
    name: 'Meadowbrook ISD',
    sites: ['Meadowbrook High', 'Meadowbrook Middle', 'Brookside Elementary'],
    licensedModules: ['eligibility', 'familyhub'],
    licenseInfoAvailable: true,
    implementationComplete: false,
    isDemoDistrict: false,
  },
];

// ---- Bulk districts for realistic list and report volumes (deterministic; no randomness) -------------
const PREFIXES = [
  'Aspen', 'Bayou', 'Birchwood', 'Canyon', 'Cypress', 'Delta', 'Eagle Pass', 'Elmwood', 'Fairview', 'Granite',
  'Hawthorne', 'Heron', 'Ironwood', 'Juniper', 'Keystone', 'Laurel', 'Magnolia', 'Northgate', 'Orchard', 'Pinecrest',
  'Quail Hollow', 'Redwood', 'Sagebrush', 'Timberline', 'Union Grove', 'Valley View', 'Westfield', 'Yellowstone', 'Zephyr', 'Alder',
  'Briar', 'Cobalt', 'Dogwood', 'Ember', 'Foxglove', 'Glacier', 'Harvest', 'Indigo', 'Jasper', 'Kestrel',
  'Lantern', 'Mesa', 'Nova', 'Onyx', 'Rosewood', 'Quarry', 'Ridgeway', 'Sandstone', 'Tidewater', 'Upland',
  'Vista', 'Willowbrook',
];
const SUFFIXES = ['ISD', 'USD', 'SD', 'County Schools', 'Community Schools'];
const LICENSE_PATTERNS: ModuleId[][] = [['eligibility', 'familyhub', 'pos'], ['eligibility', 'pos'], ['familyhub', 'pos'], ['eligibility']];

const BULK_DISTRICTS: District[] = PREFIXES.map((prefix, i) => ({
  id: `dist-${100 + i}`,
  name: `${prefix} ${SUFFIXES[i % SUFFIXES.length]}`,
  sites: [
    `${prefix} High School`,
    `${prefix} Middle School`,
    `${prefix} Elementary`,
    ...(i % 3 === 0 ? [`${prefix} Primary`] : []),
    ...(i % 4 === 0 ? [`${prefix} STEM Academy`] : []),
  ],
  licensedModules: LICENSE_PATTERNS[i % LICENSE_PATTERNS.length],
  licenseInfoAvailable: true,
  implementationComplete: false,
  isDemoDistrict: false,
}));

// ---- Districts with no onboarding record (deterministic) ------------------------------------------------
// The first ones are new customers, available in Add New. The rest are already live (Implementation complete = Yes)
// and never had an onboarding record; Add New must not offer them.
const NO_RECORD_PREFIXES = [
  'Bluebonnet', 'Clearwater', 'Driftwood', 'Evergreen', 'Fox Run', 'Goldfield', 'Highland', 'Ivy Ridge', 'Kingsport', 'Lone Oak',
  'Millbrook', 'North Fork', 'Oak Hollow', 'Palmetto', 'Riverside', 'Silver Lake', 'Twin Falls', 'Walnut Creek', 'Wildflower', 'Woodland',
];
const AVAILABLE_COUNT = 8;

const NO_RECORD_DISTRICTS: District[] = NO_RECORD_PREFIXES.map((prefix, i) => ({
  id: `dist-${200 + i}`,
  name: `${prefix} ${SUFFIXES[i % SUFFIXES.length]}`,
  sites: [`${prefix} High School`, `${prefix} Middle School`, `${prefix} Elementary`],
  licensedModules: LICENSE_PATTERNS[i % LICENSE_PATTERNS.length],
  licenseInfoAvailable: true,
  implementationComplete: i >= AVAILABLE_COUNT,
  isDemoDistrict: false,
}));

// Demo districts (Is demo district = Yes): production has many for sales and training. Never onboarded.
const DEMO_DISTRICTS: District[] = ['SchoolCafe Demo ISD', 'Sales Demo USD', 'Training District 1', 'Training District 2'].map((name, i) => ({
  id: `dist-${300 + i}`,
  name,
  sites: [`${name} High School`, `${name} Elementary`],
  licensedModules: ['eligibility', 'familyhub', 'pos'],
  licenseInfoAvailable: true,
  implementationComplete: false,
  isDemoDistrict: true,
}));

export const MOCK_DISTRICTS: District[] = [...NAMED_DISTRICTS, ...BULK_DISTRICTS, ...NO_RECORD_DISTRICTS, ...DEMO_DISTRICTS];
/** Districts reserved for the bulk seed records. */
export const BULK_DISTRICT_IDS: string[] = BULK_DISTRICTS.map((d) => d.id);
