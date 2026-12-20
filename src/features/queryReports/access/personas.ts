// Prototype personas (plan section 6; feature-notes "Permission model"). Fictional people; their user rows exist in
// qr_demo.NF_User (persona users are fixed by the seed generator: district users are RegionId * 1000 + 1..3,
// CyberSoft staff are 1001..1003 in the internal region 1).

export type PersonaId = 'district-view' | 'district-editor' | 'district-it' | 'customer-support' | 'platform-admin' | 'module-pm';

export interface DemoDistrict {
  regionId: number;
  name: string;
  timeZone: string;
}

/** The three full districts (plan 3.4). Background districts are Global-only and are picked in the workspace. */
export const DEMO_DISTRICTS: DemoDistrict[] = [
  { regionId: 101, name: 'Cedar Valley Unified', timeZone: 'America/Chicago' },
  { regionId: 102, name: 'Harbor Point Public Schools', timeZone: 'America/New_York' },
  { regionId: 103, name: 'Mesa Ridge School District', timeZone: 'America/Denver' },
];

export const BACKGROUND_REGION_IDS = Array.from({ length: 40 }, (_, i) => 201 + i);

export interface Persona {
  id: PersonaId;
  label: string;
  /** CyberSoft roles see SC Admin and Hidden columns and can pick districts; district roles are locked to one. */
  kind: 'district' | 'cybersoft';
  /** Query Reports resource permissions (decision 49, PO answer 4). */
  permissions: { view: boolean; create: boolean; edit: boolean; delete: boolean };
  /** Default for the PII viewer toggle in the prototype bar. */
  piiViewerDefault: boolean;
  /** District persona users by district; CyberSoft personas have one user. */
  users: Record<number, { userId: number; name: string }> | { userId: number; name: string };
  /** SC Admin tabs this persona can open (PO answer 5); empty = no SC Admin. */
  adminTabs: AdminTab[];
  /** Data Dictionary editing: all modules, one module, or read-only. */
  dictionaryAccess: 'none' | 'read' | 'all' | 'DataExchange';
  /** District admin right: PDF title and subtitle in Settings → System Settings → Reports (plan 9.2 default). */
  districtAdmin: boolean;
  description: string;
}

export type AdminTab = 'dictionary' | 'health' | 'run-log' | 'templates' | 'smart-parameters' | 'pdf-template' | 'global-dashboards';

export const PERSONAS: Persona[] = [
  {
    id: 'district-view',
    label: 'District View-only',
    kind: 'district',
    permissions: { view: true, create: false, edit: false, delete: false },
    piiViewerDefault: false,
    users: {
      101: { userId: 101001, name: 'Riley Ashdown' },
      102: { userId: 102001, name: 'Casey Dunleavy' },
      103: { userId: 103001, name: 'Harper Galloway' },
    },
    adminTabs: [],
    dictionaryAccess: 'none',
    districtAdmin: false,
    description: 'Runs saved reports, views their configuration and recent runs, and emails them.',
  },
  {
    id: 'district-editor',
    label: 'District Editor',
    kind: 'district',
    // Prompt 4 item 34: Edit comes from the role's permissions, and SQL mode is part of Edit (no separate SQL permission).
    permissions: { view: true, create: true, edit: true, delete: false },
    piiViewerDefault: false,
    users: {
      101: { userId: 101002, name: 'Jordan Brightwater' },
      102: { userId: 102002, name: 'Quinn Everhart' },
      103: { userId: 103002, name: 'Sawyer Holloway' },
    },
    adminTabs: [],
    dictionaryAccess: 'none',
    districtAdmin: false,
    description: 'Builds and saves reports; edits any district report and uses SQL mode; deletes only their own.',
  },
  {
    id: 'district-it',
    label: 'District IT',
    kind: 'district',
    permissions: { view: true, create: true, edit: true, delete: true },
    piiViewerDefault: true,
    users: {
      101: { userId: 101003, name: 'Morgan Calloway' },
      102: { userId: 102003, name: 'Rowan Fairbrook' },
      103: { userId: 103003, name: 'Emerson Ingleby' },
    },
    adminTabs: [],
    dictionaryAccess: 'none',
    districtAdmin: true,
    description: 'Edits any district report, uses SQL mode, deletes reports; sets the PDF title and subtitle.',
  },
  {
    id: 'customer-support',
    label: 'Customer Support (Global)',
    kind: 'cybersoft',
    permissions: { view: true, create: true, edit: true, delete: true },
    piiViewerDefault: true,
    users: { userId: 1001, name: 'Dana Kettering' },
    adminTabs: ['dictionary', 'health', 'run-log', 'templates', 'global-dashboards'],
    dictionaryAccess: 'read',
    districtAdmin: false,
    description: 'All four permissions in every district; publishes templates; Data Dictionary read-only.',
  },
  {
    id: 'platform-admin',
    label: 'Platform admin',
    kind: 'cybersoft',
    permissions: { view: true, create: true, edit: true, delete: true },
    piiViewerDefault: true,
    users: { userId: 1002, name: 'Alex Lockridge' },
    adminTabs: ['dictionary', 'health', 'run-log', 'templates', 'smart-parameters', 'pdf-template', 'global-dashboards'],
    dictionaryAccess: 'all',
    districtAdmin: false,
    description: 'Owns the Data Dictionary (all modules), smart parameters and the PDF template layout.',
  },
  {
    id: 'module-pm',
    label: 'Module PM (Data Exchange)',
    kind: 'cybersoft',
    permissions: { view: true, create: false, edit: false, delete: false },
    piiViewerDefault: false,
    users: { userId: 1003, name: 'Sam Northcott' },
    adminTabs: ['dictionary', 'health'],
    dictionaryAccess: 'DataExchange',
    districtAdmin: false,
    description: 'Reviews the Data Exchange part of the Data Dictionary; notified of changes in the module.',
  },
];

export const findPersona = (id: PersonaId): Persona => PERSONAS.find((p) => p.id === id) ?? PERSONAS[0];
