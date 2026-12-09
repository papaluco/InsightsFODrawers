// Onboarding (demo): shared types. Source: docs/onboarding/spec.md. Pure TypeScript, no React.

export type ModuleId = 'eligibility' | 'familyhub' | 'pos';

// ---- Statuses (spec §4) -----------------------------------------------------------------
/** Onboarding record lifecycle (NXT-78498 §1). Cancelled is distinct and never deletes history. */
export type RecordStatus = 'Draft' | 'Active' | 'Completed' | 'Closed' | 'Cancelled';
/**
 * Review is per question (product owner decision): each answer moves through its own workflow.
 * Not Answered -> Draft -> Pending Review -> Approved, or Pending Review -> Returned for Correction -> Pending Review.
 */
export type ItemStatus = 'Not Answered' | 'Draft' | 'Pending Review' | 'Returned for Correction' | 'Approved';
/**
 * The checklist as a whole is deliberately simple: not started, in progress, or completed (every answer approved).
 * The review states above belong to individual answers; the counts per state are shown next to it.
 */
export type ChecklistStatus = 'Not Started' | 'In Progress' | 'Completed';
/** Automated operations and manual tasks (BRD §11). */
export type WorkStatus = 'Pending' | 'Completed' | 'Failed';
export type ConfigurationPhase = 'Not Started' | 'In Progress' | 'Complete';
/** Data Exchange onboarding keeps the original Data Exchange vocabulary (product owner decision). */
export type DxConfigStatus = 'Pending' | 'In Progress' | 'Configured';
export type DxVerifyStatus = 'Not Verified' | 'Verified';
export type DxPhase = 'Not Applicable' | 'Not Started' | 'In Progress' | 'Complete';
export type OverallStatus = RecordStatus;

// ---- Questions ----------------------------------------------------------------------------
export type FulfillmentMode = 'automated' | 'manual' | 'informational' | 'control';
export type FulfillmentGroup = 'SystemSettings' | 'Site' | 'FamilyHub' | 'ProgramOther';
export type Confidence = 'high' | 'medium' | 'low';

export type InputKind =
  | 'date'
  | 'yesNo'
  | 'gracePeriod'
  | 'select'
  | 'multiSelect'
  | 'emails'
  | 'percentage'
  | 'number'
  | 'unlimitedOrNumber'
  | 'siteGroups'
  | 'siteGroupsParent'
  | 'manualTask'
  | 'assistedText';

export interface Option {
  label: string;
  value: string | boolean;
}

export interface ShowWhen {
  questionId: string;
  operator: 'equals' | 'contains';
  value: string | boolean | number;
  proposed?: boolean;
}

export interface QuestionDef {
  id: string;
  section: string;
  text: string;
  input: InputKind;
  options: Option[];
  showWhen: ShowWhen | null;
  modules: ModuleId[];
  mode: FulfillmentMode;
  /** 'yes': the question only produces work when the answer is Yes (POS-12/13/25). */
  applyWhen: 'yes' | null;
  group: FulfillmentGroup | null;
  system: string;
  target: string;
  scope: 'district' | 'allSites' | 'siteGroups' | null;
  /** Questions sharing a writeKey are combined into one write (MAXAMTRC, BABECL, charge limits). */
  writeKey: string | null;
  /** Internal only; never shown to districts. */
  internalInstructions: string;
  /** Customer-facing help, optional. */
  customerHelp: string;
  whatWeDid: string;
  confidence: Confidence;
  /** Shown only to Customer Support (manual tasks such as ADA setup). */
  internalOnly: boolean;
  order: number;
}

export interface ChargeLimitAnswer {
  kind: 'unlimited' | 'amount';
  amount?: number;
}
export interface GracePeriodAnswer {
  /** First year of the academic year, e.g. 2026 for "2026 - 2027". */
  academicYearStart: number;
  /** ISO date. */
  endDate: string;
}
export interface SiteGroup {
  sites: string[];
  parentSite?: string;
}
export type AnswerValue =
  | boolean
  | number
  | string
  | string[]
  | ChargeLimitAnswer
  | GracePeriodAnswer
  | SiteGroup[];
export type Answers = Record<string, AnswerValue>;

/**
 * The district (or Customer Support on its behalf) asking for help with one question: a note, or just a flag to
 * discuss on the next call (SME review, 2026-12-09). A flag beside the answer status, not a status of its own.
 * Closed when Customer Support resolves it (optionally with a reply the district sees) or the answer is submitted.
 */
export interface HelpRequest {
  open: boolean;
  /** What is unclear. Null means "discuss on the next call". */
  note: string | null;
  requestedBy: string;
  requestedAt: string;
  /** The requester asked for an answer before the next call, so the Lead Implementer was emailed. */
  emailedLead: boolean;
  /** Customer Support's reply, shown to the district. */
  reply: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
}

/** A question's place in one district's checklist, with its own review workflow. Retired items keep their answers. */
export interface ChecklistItem {
  questionId: string;
  order: number;
  retired: boolean;
  status: ItemStatus;
  submittedAt: string | null;
  submittedBy: string | null;
  returnReason: string | null;
  returnedAt: string | null;
  returnedBy: string | null;
  approvedAt: string | null;
  approvedBy: string | null;
  /** The answer as approved. Approved answers are locked. */
  approvedValue: AnswerValue | null;
  /** The latest help request on this question, open or resolved. */
  help: HelpRequest | null;
}

// ---- Fulfillment ----------------------------------------------------------------------------
export interface FulfillmentOp {
  id: string;
  /** Stable key: writeKey, or questionId (+ site) for single writes. */
  key: string;
  questionIds: string[];
  group: FulfillmentGroup;
  system: string;
  target: string;
  siteName: string | null;
  value: unknown;
  displayValue: string;
  status: WorkStatus;
  attempts: number;
  lastAttemptAt: string | null;
  error: string | null;
  response: string | null;
  /** Shown as a flag in the UI (stub adapters, guesses). */
  flag: string | null;
}

export interface ManualTask {
  id: string;
  questionId: string;
  title: string;
  response: string;
  instructions: string;
  destination: string;
  link: string | null;
  status: WorkStatus;
  completedBy: string | null;
  completedAt: string | null;
}

// ---- Data Exchange onboarding (mock) --------------------------------------------------------
export interface DxRun {
  at: string;
  outcome: 'Success' | 'Failed';
  runId: string;
  details: string;
}
export interface DxItem {
  id: string;
  name: string;
  type: 'File' | 'API' | 'Export';
  required: boolean;
  configStatus: DxConfigStatus;
  /** Bumped when the linked configuration changes; verification is stale when it differs from verifiedRevision. */
  configRevision: number;
  verifyStatus: DxVerifyStatus;
  verifiedRevision: number | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  runs: DxRun[];
  lastActivityAt: string | null;
}

// ---- Record ---------------------------------------------------------------------------------
export interface ChecklistState {
  items: ChecklistItem[];
  /** Working answers (drafts and submitted ones). Locked answers cannot change. */
  answers: Answers;
  lastSavedAt: string | null;
  lastSavedBy: string | null;
  /** Milestone: the first time every required answer had been submitted. */
  submittedAt: string | null;
  /** Milestone: the first time every required answer had been approved. */
  approvedAt: string | null;
  /** Modules changed after some answers were approved; Customer Support should re-review (spec §4). */
  needsReReview: boolean;
}

export interface FulfillmentState {
  ops: FulfillmentOp[];
  manualTasks: ManualTask[];
  planGeneratedAt: string | null;
  completedAt: string | null;
  completedBy: string | null;
}

export interface DataExchangeState {
  items: DxItem[];
  completedAt: string | null;
  completedBy: string | null;
}

export interface OnboardingRecord {
  id: string;
  districtId: string;
  districtName: string;
  leadImplementerId: string;
  leadImplementerName: string;
  moduleIds: ModuleId[];
  status: RecordStatus;
  /** ISO date the district should finish the checklist (product owner request; not in Jira). */
  dueDate: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  lastActivityAt: string;
  activatedAt: string | null;
  completedAt: string | null;
  completedBy: string | null;
  closedAt: string | null;
  closedBy: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string | null;
  checklist: ChecklistState;
  fulfillment: FulfillmentState;
  dataExchange: DataExchangeState;
}

// ---- Audit ----------------------------------------------------------------------------------
export type AuditScope = 'Configuration' | 'Checklist' | 'Fulfillment' | 'Data Exchange' | 'Overall' | 'Question Settings';

export interface AuditEvent {
  id: string;
  /** Null for events not tied to one record (Question Settings). */
  recordId: string | null;
  scope: AuditScope;
  action: string;
  actor: string;
  at: string;
  summary: string;
  before?: unknown;
  after?: unknown;
}

// ---- Catalog (mock reference data) ---------------------------------------------------------
export interface District {
  id: string;
  name: string;
  sites: string[];
  /** Module licenses the district holds. */
  licensedModules: ModuleId[];
  /** False simulates "license information unavailable" (non-blocking warning). */
  licenseInfoAvailable: boolean;
  /**
   * The district record's existing "Implementation complete" Yes/No field. Yes for districts already implemented,
   * most of which never had an onboarding record; they cannot be onboarded. Completing an onboarding sets it only
   * when the user ticks "Also mark implementation complete" (product owner, 2026-12-09).
   */
  implementationComplete: boolean;
  /** The district record's existing "Is demo district" Yes/No field. Demo districts are never onboarded (product owner, 2026-12-09). */
  isDemoDistrict: boolean;
}
export interface Implementer {
  id: string;
  name: string;
}
export interface ModuleInfo {
  id: ModuleId;
  name: string;
  description: string;
}
