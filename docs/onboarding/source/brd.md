> **Superseded in part (2026-12-02).** Where this BRD assumes whole-checklist review, two separate management screens, a Configuration status, or associating Data Exchange configurations by hand, the prototype and Jira changed. See `../jira-changes/CHANGE-LOG.md` and `../spec.md` section 11.

# SchoolCafé District Onboarding Modernization

Comprehensive Business Requirements Document | Version 1.0 | November 14, 2026

Product scope: Configuration • District Checklist • Data Exchange • Management & Reporting

Four epics • 22 approved stories • Full end-to-end operating workflow

This document describes the intended business behavior, user experience, reusable framework, screen inventory, workflow, configuration mapping, security, exception paths, and implementation dependencies.

# 1. Executive summary

The SchoolCafé Front Office onboarding initiative replaces a document-driven questionnaire and fragmented implementation tracking with a consistent in-product workflow. Customer Support creates an onboarding configuration, the district answers a module-specific checklist, Customer Support reviews and approves responses, then explicitly initiates configuration through existing SchoolCafé APIs. Remaining manual tasks are tracked, Data Exchange imports are configured and verified using existing tools, and the overall implementation is completed and closed. Leadership receives consolidated visibility and reporting.

The product must not replace Wrike, the Data Exchange import engine, or existing SchoolCafé configuration screens. It must distinguish receiving an answer from applying a setting, applying a setting from verifying an import, and completing onboarding from the district going live.

## 1.1 Business objectives

- Reduce repetitive manual reentry and transcription errors.

- Standardize questions by selected SchoolCafé modules.

- Provide district self-service with save, submit, correction, and approval.

- Track automated and manual configuration work independently.

- Require evidence of successful Data Exchange execution before verification.

- Enable cross-district workload, delay, completion, and cycle-time reporting.

- Preserve history and enforce permissions in the UI and APIs.

- Make new questions and mappings primarily metadata changes rather than custom development.

## 1.2 Scope and exclusions

| Included | Not included |
|---|---|
| Metadata foundation; internal configuration grid, create/edit/view/cancel, audit | Question-maintenance administration UI |
| District checklist; review, approval, automated and manual fulfillment | Replacing Wrike or managing its tasks |
| Data Exchange setup association, tracking, execution verification | Rebuilding Data Exchange imports or existing Files/API/Exports cloning |
| Management dashboard, metrics, reports and export | Automatic district go-live or advanced predictive analytics |

# 2. Personas and security principles

| Persona | Responsibility |
|---|---|
| Customer Support / Implementation | Creates and manages onboarding; reviews and approves; initiates configuration; completes tasks; verifies imports; completes/closes records |
| District Director / SchoolCafé Administrator | Default Onboarding View and Edit for own district checklist; answer, save, submit, correct |
| Other district users | Only checklist access granted through existing Roles & Permissions |
| Lead Implementer | Assigned internal implementation owner; used in filters and reporting |
| Implementation management | Portfolio tracking, operational reporting, workload and cycle time |

One Onboarding Resource Catalog resource supports View, Add, Edit and Delete. Internal management and review actions require Customer Support role membership in addition to applicable permissions. District users cannot open the internal Onboarding Configuration screen. District checklist View and Edit permissions are assigned by district role; Director and SchoolCafé Administrator receive both by default. All access must be district-trimmed and enforced server-side.

# 3. Complete end-to-end onboarding user flow

The following is the holistic business journey, including pre-application activities, user actions, decisions, automated processing, verification, and final closure. Each step is intended to be testable and traceable to one or more screens.

### 1. Commercial and district preparation

Sales, Finance and Implementation complete commercial handoff, district setup, licensing and external project management in Wrike. The district record and implementation owner must be available.

Screen or service: Existing systems; outside new onboarding pages

### 2. Assign implementation ownership

Customer Support identifies the Lead Implementer, modules in scope, and district-specific requirements.

Screen or service: Customer Support preparation

### 3. Open internal management

Customer Support opens Onboarding Configuration, searches for an existing open district record, and chooses Add New only if none exists.

Screen or service: Onboarding Configuration grid

### 4. Create configuration

Select district, Lead Implementer, and one or more modules. The system checks licensing and displays nonblocking warnings if a selected module lacks a license or license data is unavailable.

Screen or service: Add Onboarding Configuration

### 5. Generate checklist

Saving creates a Draft configuration and its module-specific checklist atomically from JSON-driven definitions. Avoid duplicate questions; retain stable identifiers and module relationships.

Screen or service: Metadata foundation / checklist generation

### 6. District accesses questionnaire

A Director or SchoolCafé Administrator with default View/Edit (or another permitted district role) opens only their district checklist.

Screen or service: District Onboarding Checklist

### 7. District enters answers

The district navigates module sections, sees conditional questions and help, answers required questions, chooses sites/groups where relevant, and receives validation guidance.

Screen or service: Checklist question renderer

### 8. Save draft

District saves partially complete answers and resumes later. Draft status remains unchanged.

Screen or service: Checklist Save

### 9. Submit checklist

System validates applicable required answers. If invalid, identify the affected questions and keep editable. If valid, save responses, set Pending Review, and make district answers read-only.

Screen or service: Checklist Submit

### 10. Review submitted answers

Customer Support reviews submitted answers and submission information by module.

Screen or service: Checklist Review

### 11. Return for correction if needed

Customer Support supplies required reason, moves to Returned for Correction; district edits preserved responses and resubmits, returning to Pending Review. Repeat as needed.

Screen or service: Review / Return for Correction

### 12. Approve checklist

Customer Support approves only from Pending Review. Record approver and date/time; preserve approved response set. Approval does not configure settings.

Screen or service: Checklist Approval

### 13. Initiate configuration explicitly

Customer Support selects Apply Configuration after approval. The framework interprets question-to-setting mappings and dispatches to existing APIs; no automatic processing on approval.

Screen or service: Configuration Fulfillment

### 14. Apply System Settings

Map approved values to System Settings, including one-to-many mappings where configured; respect existing validation.

Screen or service: System Settings adapter

### 15. Apply site settings

Resolve district sites/groups and apply relevant site-level settings; record per-site outcomes.

Screen or service: Site Configuration adapter

### 16. Apply FamilyHub settings

Apply parent-facing settings and contact values using existing FamilyHub APIs without changing unrelated defaults.

Screen or service: FamilyHub adapter

### 17. Apply Program and other settings

Apply supported program/reimbursement and remaining mapped values through existing APIs.

Screen or service: Program/Other adapter

### 18. Handle failures and retries

Record success/failure for each applicable setting; display actionable errors; retry failed work without unnecessarily reapplying successful changes.

Screen or service: Fulfillment status/results

### 19. Complete manual configuration

Show approved responses requiring manual work, instructions and target links. Customer Support configures existing pages and explicitly marks tasks complete with user/time.

Screen or service: Manual Configuration

### 20. Complete checklist configuration

Only when required automated and manual tasks are complete can Customer Support mark configuration complete. This is not overall onboarding completion.

Screen or service: Configuration completion milestone

### 21. Identify Data Exchange needs

Determine required imports/integrations and collect required files/documents using established secure channels.

Screen or service: Data Exchange Onboarding

### 22. Clone/create imports in existing system

Use already-under-development Files/API/Exports cloning and existing import screens; link import records to onboarding. Creation/cloning is not configuration completion.

Screen or service: Existing Data Exchange screens

### 23. Configure imports

Complete and save mappings, sources, schedules, provider details and other required configuration; track Pending/In Progress/Configured.

Screen or service: Data Exchange Configuration

### 24. Execute imports

Run imports and inspect existing execution history, outcomes and errors.

Screen or service: Existing Data Exchange execution

### 25. Verify execution

Customer Support marks imports Verified only with successful execution evidence; record verifier/time. Failed or missing evidence requires correction and retry.

Screen or service: Import Verification

### 26. Complete Data Exchange phase

All required imports must be configured and verified; Customer Support marks phase complete.

Screen or service: Data Exchange Completion

### 27. Review overall onboarding

Management dashboard combines checklist approval, configuration completion, Data Exchange verification, owner and outstanding work.

Screen or service: Onboarding Management Dashboard

### 28. Complete implementation

Customer Support marks overall onboarding Completed only when required phases are complete. Record actor and date/time. This is separate from go-live.

Screen or service: Onboarding Completion

### 29. Close record

Customer Support closes a Completed record; prevent future workflow edits, retain history and reporting. Cancelled records are also retained.

Screen or service: Close / historical view

### 30. Report and improve

Leadership filters by dates, owner, status, incomplete work and duration; exports detailed results.

Screen or service: Onboarding Metrics & Reporting

## 3.1 Important alternative paths

- Duplicate open configuration: block another record for the same district, including concurrent save attempts.

- Missing license: display warning but do not block creation or remove modules.

- Invalid submission: keep draft/editable and identify invalid fields.

- Returned checklist: preserve previous answers, comments and audit; revalidate on resubmission.

- Module removal/re-add: retire questions but preserve history and restore answers without duplicates.

- Partial API failure: preserve successes, show failures, retry targeted work.

- Import exists or is enabled but has not been saved or successfully run: not verified.

- Closed or Cancelled parent: prevent further workflow actions; preserve historical access.

# 4. Reusable JSON-driven architecture

One common framework defines and renders questions, evaluates conditional logic, validates answers, stores response versions, and interprets fulfillment mappings. Do not build separate hardcoded questionnaires for modules or question-specific configuration processing. New questions and mappings should primarily be metadata changes.

## 4.1 Architecture diagram

ONBOARDING FOUNDATION — JSON / METADATA DEFINITIONS

Question definitions | Rules | Input types | Dependencies | Mappings | APIs | Persistence

↓

EPIC 1: Configuration          EPIC 2: Checklist

Generate / Manage             Display / Validate / Save / Approve

↓

CONFIGURATION PROCESSING — EXISTING SCHOOLCAFÉ APIs

System Settings | Site | FamilyHub | Program | Manual

↓

EPIC 3: DATA EXCHANGE — CONFIGURE / RUN / VERIFY

↓

EPIC 4: MANAGEMENT — COMPLETE / CLOSE / REPORT

## 4.2 Required metadata fields

- Stable question ID, module ID, display order, question label, help text, and version/snapshot.

- Input type: Yes/No, date, text, numeric, percentage, currency, single/multi-select, email(s), related fields, site/group multiselect, attachment, information/manual.

- Requiredness, default, allowed values, dynamic option source, validation and dependency rules.

- Conditional visibility/requiredness based on other responses.

- Fulfillment mode: automated, manual, informational, or no update.

- Destination (System Settings, Site, FamilyHub, Program, other), setting key(s), target scope, transformation, prerequisites.

- Response persistence, status, audit metadata, before/after values, and compatible definition version.

## 4.3 Illustrative JSON only (schema to finalize)

{

"module": "Eligibility",

"questionId": "eligibility.childIncome",

"label": "Do you need child income to appear on applications?",

"inputType": "yesNo",

"required": true,

"fulfillment": { "mode": "automated", "destination": "SystemSettings",

"settingCode": "USECHLDINC" }

}

If a rule cannot be expressed in existing metadata, extend the reusable engine rather than adding a one-off conditional or handler. Preserve historical response interpretation as definitions evolve. The separate mapping workbook will finalize field names, exact setting codes, adapters and question IDs.

# 5. Detailed screen inventory

| Page / drawer | Primary content and actions |
|---|---|
| Onboarding Configuration grid | District, Lead Implementer, Modules, Status, Created, Updated, Actions; search/filter/sort/paging; Add/View/Edit/Open Checklist/Audit/Cancel |
| Add/Edit Configuration | District, Lead Implementer, modules, nonblocking license warnings; validation; save/generate; district locked on edit |
| View Details drawer | Read-only summary and PDF export |
| Configuration Audit drawer | License Management-style actor/time/action/before-after history |
| District Checklist | Module navigation, question controls, conditional rules, progress, save, submit, errors, returned instructions |
| Checklist Review / Approval | Read-only submitted responses, return with required reason, approve, user/time |
| Configuration Fulfillment | Explicit Apply; per-setting/site outcomes, errors, retry; manual tasks and completion |
| Checklist Audit drawer | Submission, corrections, approval, fulfillment history |
| Data Exchange Configuration | Existing import setup links and onboarding associations |
| Data Exchange Tracking | Per-import configuration and verification statuses, latest activity |
| Import Verification | Execution evidence, Verify action, phase completion |
| Data Exchange Audit drawer | Existing audit pattern |
| Management Dashboard | District/owner/overall/checklist/configuration/Data Exchange statuses; drill-through; Complete/Close |
| Metrics & Reporting | Summary counts, owner workload, completion duration, filters, detailed export |

# 6. Epic 1: Onboarding Configuration

## Management screen

Customer Support-only Tailwind grid; default newest updated first, default active/noncancelled, historical filters, loading/empty/error states. View/Add/Edit/Delete permission controls corresponding actions.

## Add New

Select district, Lead Implementer, modules. Validate required fields and one-open-per-district rule. Warn on missing licenses without blocking. Generate checklist atomically and create Draft; audit creation.

## View Details

Read-only drawer with configuration information and PDF export.

## Edit

Reuse Add form; district locked. Adjust owner/modules; preserve responses/history and avoid duplicate restored questions.

## Cancel

Requires reason and Delete permission; preserve record, do not reverse already applied settings, cannot reopen, allow new configuration later.

## Audit

Reuse License Management audit drawer; display actor, timestamp, action and relevant change details.

Parent statuses: Draft, Active, Completed, Closed, Cancelled. One nonclosed/noncancelled configuration per district. Exact Draft→Active transition trigger should be confirmed during refinement.

# 7. Epic 2: District Checklist

## Questions and Submission

Show questions from selected modules and saved responses. Save without submitting. Validate visible required questions on submit. Pending Review is read-only for district.

## Review and Return

Customer Support reviews Pending Review responses, returns with required reason, district corrects and resubmits; preserve history.

## Approval

Customer Support approves Pending Review only, records approver/time, freezes approved responses; no automatic configuration.

## System Settings fulfillment

Explicit Customer Support execution; mapped settings via existing APIs, per-setting results and retry.

## Site Configuration fulfillment

Apply selected site/group settings through existing APIs, track each site, preserve successes on partial failure.

## FamilyHub fulfillment

Use existing FamilyHub APIs and field rules, preserve unrelated defaults.

## Program and Other fulfillment

Use reusable metadata mapping for other supported destinations.

## Manual Configuration and Completion

Display tasks, approved answers, instructions and links; Customer Support marks complete with actor/time; required tasks gate configuration completion.

## Audit History

Use standard drawer for answers, submissions, returns, approvals, application and manual completion.

| Checklist state | District | Customer Support |
|---|---|---|
| Draft | View/Edit/Save/Submit | View |
| Pending Review | Read-only | Review/Return/Approve |
| Returned for Correction | Edit/Resubmit | Review |
| Approved | Read-only | Initiate fulfillment |

# 8. Epic 3: Data Exchange Onboarding

## Configuration

Associate required imports with onboarding; reuse existing screens and validation; cloning already being implemented in Files/API/Exports stories; a cloned import is not configured.

## Tracking and Status

Display applicable imports, configuration status, verification status, latest activity and navigation; identify incomplete/failed work.

## Verification and Completion

Review successful execution evidence; mark Verified with user/time; complete phase only when all required imports are configured and verified.

## Audit

Standard drawer for configuration, verification, status and completion events.

Configuration statuses: Pending, In Progress, Configured. Verification: Not Verified or Verified. Existing Data Exchange permissions still apply to underlying import screens.

# 9. Epic 4: Management & Reporting

## Management Dashboard

Cross-district searchable/sortable/paginated grid with District, Lead Implementer, Overall Status, Checklist Status, Configuration Status, Data Exchange Status and Last Updated. Filter by status/owner; drill through; include historical records.

## Completion and Closure

Block completion while required checklist/configuration/Data Exchange work remains outstanding. Customer Support explicitly marks Completed and later Closed; retain history; do not infer go-live.

## Metrics and Reporting

Total, active, completed and cancelled counts; status distribution, failed/incomplete activities, workload by owner, completion duration. Filter by date/status/owner; detailed report and export.

# 10. Source questionnaire: detailed question and destination inventory

The following is based on the six-page annotated SchoolCafe Front Office Imp Checklist.docx. The annotated setting codes and target pages are preserved as reference details; confirm exact API mappings and transformations in the separate mapping workbook. Source text contains tentative ideas that should not be mistaken for final implementation decisions.

## 10.1 Go Live Dates

- What is the first day you would like to accept online applications/income surveys? – set date in system settings for code ONLINEFREor ONFRELAST depending on date

- What is the first day you would like to accept online payments? – this is family hub setting, can’t be done manually, note: ask system if they can update in family hub

- What is the first day you would like to begin serving using the POS? – used for project timeline, no system update

## 10.2 Eligibility

- Does your district accept applications? – Yes/No, used for project management, no automation, should automatically be enabled by licensing. so if they have eligibility license, can do it. can do both applications and income surveys or either

- Does your district accept income surveys? – same answer

- What day does your grace period end? – Select academic year and then set start and end for that year and apply to all sites, has dependency on sites on system > Program Management page Carryover Eligibity tab

- When processing applications will you need the option to back-date? – get values from the system setting, BCKDATELG in system settings

- When processing a DC File will you need the option to back-date or use eligibility start date in the file? - get values from the system setting, system settings, DCEFCTDT in system settings

- Do you want to give parents additional days to apply after benefits have expired? – Yes/No if they say no to the first question, ignore next two

- If yes, does this apply only when the grace period has expired? ADACDUGRCP in system settings

- Does this apply when back dating applications and a student loses benefits? ADACBDAPP in system settings. if they say no to the first question, ignore next two

- Do you need child income to appear on applications? – yes,no. USECHLDINC in system settings

- Are you able to confirm the case number format for SNAP and TANF for the state? – goal is to copy from another state, but sometimes need to ask. may just let expert care handle manually, customer doesn’t really know. can show a copy from state button, that shows these values from districts in the same state and allows the user to see what is normally done and just copy/apply from one and write to these values in the system settings.

## 10.3 Familyhub

- Do you want to allow a parent to transfer funds between student accounts online? – Family Hub (FH), true/false field: Allow parents to transfer funds between students.

- Do you want to allow a parent to request a refund? – FH, true/false field: Allow parents to request refunds.

- Do you want to allow a parent to place a la carte restrictions on a student’s account? – FH, true/false field: Allow parents to setup purchase restrictions for students on their account. Note: there are 2 buttons for payment functionality and automatic payments. leave them alone to their default values when creating

- Do you want to allow a parent to place limits on the dollar amount a student can spend in a day, week, or month? - Yes/No, ALACASREST in SC System Settings (not family hub)

- Can a staff member create an account? – FH, Yes/No, 2 fields: Allow Staff to Register, Allow Staff to Connect to their Cafeteria Account. go ahead and break these out as separate questions

- What is the email of the financial contact to receive weekly payment reports? – FH, email address: Financials contact email address(es). Field name shows possible pluraral, so follow the same rules as that field in FH

## 10.4 Accountability/Pos

- Are meals claimed at the enrollment site or serving site? – yes/no ALLSCHMEAL in system settings

- What is your attendance factor or average daily attendance? – if AF, set that value in the config for all sites. if ADA, then they need to go to the screen. so first ask which they do, then if AF, what percent then auto populate.

- Would you like to enable a principal account option on the POS?  Principal Account Available on POS yes/no, all sites on site configuration screen POS Configuration tab

- If yes, are a la carte purchases allowed to be charged to the principal account? Site configuration screen, Allow Ala-Carte sales to Principal Account field on site configuration screen POS Configuration tab

- Are visitors allowed to charge meals to student accounts? Site configuration screen, Allow charging of visitors to patron accounts field

- Do you have any sites that share a cafeteria, but are claimed separately? – yes/no, which ones are claimed together, allow to pick n number of sites that are grouped together. so can have n of n. therefore, on the screen allow to multi-select sites as a grouping and do over and over. the support user will then manually go and set this, no automation

- Do you have any sites that are served separately, but are claimed together? same as claimed but for served and need to know which is the parent site that info roles into

- Is your district CEP or Provision II?  - yes/no. if no, do nothing. if yes, they need to manually fill out the page https://login.schoolcafe.com/system/Special-Assistance-Program . show a badge if they haven’t done anything and put a message of what they will need to get started. no automation

- Does the district receive the additional .09 performance-based incentive? – yes/no. if yes, add automatically (see the +new, don’t need ending month, just start date which can be today and the .09 value) on the system > reimbursement rates config screen.

- What reimbursable programs does the district participate in? (Example: SBP, NSLP, CACFP) – cannot automate, badge if configured, maybe show completion check on https://qa.perseusedge.com/system/Program-Configuration to see if any have a Yes in the configured column

- For NSLP, which applies: under 60%, over 60%, or Max rate?

- Do you allow POS sessions to have a variance when closing out? MAXAMTRC yes/no, if yes, show number, else value is 0 in system settings

- If yes, what is the amount? - number

- Would you like deposit splits to display required fields for external bank bag number or external deposit slip number? yes/no ADDBANKBAG in system settings

- What is the maximum amount a student’s balance can go negative when purchasing a meal?

- What is the maximum amount a student’s balance can go negative when purchasing a la carte items?

- What is the maximum amount adult’s balance can go negative when purchasing a meal?

- What is the maximum amount adult’s balance can go negative when purchasing a la carte items?

- for above four. student = free, paid, reduced. Adult = staff and prog adult. ignore visitor, values: unlimited or a number

- Are there circumstances when a cashier will need to override these amounts? – BABECL yes/no, if yes, show drop down with values from system/config in system settings

- Will you be using SchoolCafé to track Meals per Labor Hour? yes/no, if no, do nothing. if yes, allow to manually navigate to https://qa.perseusedge.com/accountability/Labor-Hours/ and they can do it themselves. show info on settings completion???

## 10.5 Next Steps

- After all information has been completed, please return this document to your project mentor to schedule a meeting to complete the remaining implementation tasks.  Additional implementation tasks will include creating users, creating sites, creating menu grids, adding student allergens, as well as several other tasks.

- Confirm all Data Exchange Documents have also been provided to your project mentor.

- Schedule training courses.  Listed below are the training courses, duration, and attendees.  During your meeting with the project mentor you will soon begin to schedule these courses.

## 10.6 Additional implementation activities

The original questionnaire identifies user creation, site creation, menu grids, student allergens, receipt of Data Exchange documents, and scheduling training. These remain part of the wider implementation context; the 22 stories do not necessarily automate or fully track every one of these external tasks.

# 11. Status, validation, audit and data model

| Entity | Status or gating rule |
|---|---|
| Onboarding Configuration | Draft/Active/Completed/Closed/Cancelled; one open per district |
| Checklist | Draft → Pending Review → Approved; Pending Review → Returned for Correction → Pending Review |
| Automated configuration | Pending/Completed/Failed per mapped setting/site; retries targeted |
| Manual configuration | Pending/Completed/Failed; explicit completion |
| Data Exchange setup | Pending/In Progress/Configured; saved setup required |
| Data Exchange verification | Not Verified/Verified; successful execution evidence required |
| Overall onboarding | Complete only after required work; then Close; separate from go-live |

- Persist district, owner, modules, question definitions/version, checklist instances, responses, approval snapshot, fulfillment tasks, import associations, status dates, and audit events.

- Audit events must capture actor, timestamp, action, target record and relevant before/after values; preserve after closure/cancellation.

- Enforce validation on APIs, not only UI. Protect direct URLs, district scope and Customer Support-only actions.

- Prevent duplicate open configurations under concurrency and duplicate submissions from repeated clicks.

- Preserve successful configuration changes when other settings fail; avoid overwriting unrelated values.

- Do not mark an import verified without successful execution history or complete a phase with outstanding required work.

# 12. Integration inventory

| Dependency | Role in solution |
|---|---|
| Resource Catalog and Roles & Permissions | Single Onboarding resource, Customer Support and district access |
| District and License services | District selection and nonblocking module license warnings |
| System Settings APIs | Automated district settings fulfillment |
| Site Configuration APIs | Site/group scoped fulfillment |
| FamilyHub APIs | Parent-facing settings and contact values |
| Program Management / Reimbursement | Program, carryover, incentive and manual task destinations |
| Data Exchange engine and screens | Existing cloning, import setup, execution evidence |
| Audit / License Management drawer | Shared event capture and history presentation |
| Wrike | External project management; not replaced |

# 13. Traceability to approved Jira stories

## Epic 1 — NXT-78495

- NXT-78498 Foundation

- NXT-78504 Management Screen

- NXT-78506 Add New

- NXT-78509 View Details

- NXT-78510 Edit

- NXT-78512 Cancel

- NXT-78513 Audit

## Epic 2 — NXT-78514

- NXT-78521 Questions & Submission

- NXT-78522 Review & Return

- NXT-78523 Approval & Status

- NXT-78524 System Settings

- NXT-78525 Site

- NXT-78526 FamilyHub

- NXT-78527 Program & Other

- NXT-78528 Manual Completion

- NXT-78529 Audit

## Epic 3 — NXT-73537

- NXT-78530 Configuration

- NXT-78531 Tracking

- NXT-78532 Verification

- NXT-78533 Audit

## Epic 4 — NXT-78515

- NXT-78534 Dashboard

- NXT-78535 Reporting

# 14. Cross-epic acceptance scenarios

- Happy path from commercial handoff to Closed with approved checklist, fulfilled configuration and verified imports.

- District correction loop preserves answers, requires reason, and validates resubmission.

- Missing license warns without blocking; duplicate open onboarding is blocked.

- Module removal and re-add preserves historical answers and avoids duplicate questions.

- Automated partial failure preserves success, records error, supports targeted retry and blocks completion.

- Import created or enabled but never successfully run cannot be verified.

- District user View-only cannot edit; default Director/SchoolCafé Administrator can view/edit own checklist; Customer Support-only actions remain protected.

- Completed, Closed and Cancelled records remain auditable and reportable.

# 15. Refinement decisions and dependencies

- Finalize detailed question-to-setting mapping workbook with question IDs, options, conditions, site scope and adapters.

- Confirm annotated setting codes and API availability, particularly FamilyHub online payment start and special eligibility behavior.

- Define exact parent Draft→Active trigger and not-applicable phase aggregation rules.

- Determine how changed import configuration affects prior successful verification.

- Confirm placement and labels of district-facing checklist and internal navigation.

- Determine whether external training/user/menu/allergen tasks need separate future tracking.

- Confirm data retention, error messages, retry semantics, and detailed audit payloads in technical design.

# 16. Governing references

Annotated source questionnaire: SchoolCafe Front Office Imp Checklist.docx (six pages). Jira epics: NXT-78495, NXT-78514, NXT-73537, NXT-78515. Approved stories: 22 Jira issues listed in Section 13. Existing Data Exchange cloning stories remain outside the 22-story scope.

End of document.


<!-- images in source: 0 -->