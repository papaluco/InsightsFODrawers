# SchoolCafé District Onboarding

# User interface specification

Prototype implementation • Version 1.0 • December 1, 2026

## Purpose

Define the content, organization, actions and interaction behavior of each onboarding screen. Extend the existing SchoolCafé prototype; the prototype itself is the visual authority. This specification is intentionally text-only.

## Implementation references

- SchoolCafe_District_Onboarding_BRD.docx — business workflow and scope.

- SchoolCafe_Onboarding_Questions.json — 45 question/task definitions, mappings and conditional logic.

- SchoolCafe_Question_Mapping_v01(1).xlsx — reviewed human-readable mapping.

- Existing prototype Reports pages — tables, filters and established controls.

- External Audit History reference package from the License Management prototype, when supplied.

Jira traceability: NXT-78495 (Configuration), NXT-78514 (Checklist), NXT-73537 (Data Exchange Onboarding), NXT-78515 (Management & Reporting). Question text maintenance is an additional requirement to reconcile with Jira.

## Screen index

UI-01 Configuration management; UI-02 Add; UI-03 Edit; UI-04 Details; UI-05 Cancel; UI-06 Question Settings; UI-07 District Checklist; UI-08 Review; UI-09 Return/Approve; UI-10 Automated Configuration; UI-11 Manual Configuration; UI-12 Data Exchange Onboarding; UI-13 Import Verification; UI-14 Management Dashboard; UI-15 Metrics & Reporting; UI-16 Audit History.

# Global interaction standards

Applies to all screens.

## Existing prototype is the design authority

Inspect the application shell, routing, Reports pages, shared components and styling before implementation. Reuse its colors, typography, spacing, controls, icons, table patterns, drawers, dialogs, validation and notifications. Do not introduce a new design system, duplicate components or refactor unrelated screens. No fixed pixel specifications or mockups are required.

## Navigation and context

Use existing navigation conventions. Internal configuration, management and reporting are Customer Support views. District Checklist is a district-facing entry point. Preserve district and onboarding record identity across drill-through; show district name and relevant status on record pages. Back returns to the originating view with filters and pagination retained. Exact menu placement follows the existing prototype.

## Shared interaction behavior

Use existing searchable, sortable, paginated tables. Distinguish initial loading, empty data, filtered no results and load failure; provide retry or clear filters as appropriate. Disable duplicate submissions while saving; retain input after errors. Confirm destructive actions and warn before discarding unsaved edits. Use accessible labels, keyboard navigation, focus management and status text rather than color alone.

## Prototype access and persistence

Simulate Customer Support and district personas, including view-only access. Use one Onboarding permission concept (View/Add/Edit/Delete). Director and SchoolCafé Administrator receive district View/Edit by default. Internal actions require Customer Support plus applicable permission. Persist records, responses, notes, statuses and audit events across refreshes. Simulate all writes and import execution evidence; do not call production APIs. Production security and storage implementation are outside this prototype specification.

# UI-01 | Onboarding Configuration

NXT-78504 • Internal management page

## Purpose and entry

Customer Support opens the configuration list to create or maintain district onboarding records. Use Reports as the table reference. Header: Onboarding Configuration; Add New primary action and Question Settings entry (settings icon or existing equivalent).

## Grid and filters

Columns in order: District (opens details), Lead Implementer, Modules (compact list or count with accessible full names), Status, Created Date, Last Updated, Actions. Search district; filter by status and Lead Implementer; use existing sort and pagination controls. Include historical records through status filters. Default to open records as a proposed convenience; allow All statuses.

## Row actions

View Details, Edit, Open Checklist, View Audit History, Cancel Onboarding. View, checklist and audit remain available historically; Edit and Cancel only Draft/Active. Cancel requires Delete; Add New requires Add; Edit requires Edit; view actions require View. Historical checklist is read-only. Do not offer destructive delete.

## Feedback and navigation

After Add/Edit/Cancel, refresh affected row and preserve list context. Empty message: No onboarding configurations found. Offer Add New if permitted. Filtered empty: No configurations match your filters. On load error show retry. Selecting a district with an existing open record in Add must not create another record.

# UI-02 | Add Onboarding Configuration

NXT-78506 • Reusable form drawer

## Header and fields

Title: Add Onboarding Configuration. District: searchable single-select of available districts. Lead Implementer: searchable single-select of internal implementers. Modules: multi-select using existing module names; include applicable Front Office modules. Require district, implementer and at least one module. Use existing form controls.

## License and duplicate checks

When district or modules change, check applicable licenses and show a warning beside affected module(s). Missing license or unavailable license information is nonblocking. Do not silently remove selected modules. If district already has Draft/Active onboarding, display a blocking message and offer to open the existing record.

## Footer and save

Save and Cancel. Save validates, creates Draft record and generates applicable checklist from stable JSON definitions in one logical operation. Do not duplicate questions shared by modules. Show success and return to grid; offer Open Checklist through row action. On failure retain selections and do not leave a partially created record. Cancel or close with unsaved changes prompts discard confirmation.

## Review scenario

Select a district with no open record, select modules including an unlicensed module, observe warning, save, and open the generated checklist. Repeat with an already-open district and confirm creation is blocked.

# UI-03 | Edit Onboarding Configuration

NXT-78510 • Reuse UI-02

## Content

Title: Edit Onboarding Configuration. Display district as locked/read-only. Populate existing Lead Implementer and modules. Show current status and existing license warnings. Use the same controls and validation as Add.

## Module changes

Adding a module generates missing applicable questions only. Removing a module retires questions no longer applicable without deleting responses or history. Re-adding restores prior questions/answers by stable ID. Shared questions remain active if still required by another module. Show a concise impact summary before saving changes that affect the checklist.

## Save and restrictions

Save persists changes and refreshes list/checklist. Cancel discards edits after confirmation if dirty. Available only for Draft/Active records with Edit permission. Do not silently modify an approved response snapshot or reapply settings when modules change; flag affected approval/fulfillment for review. Exact reapproval policy is a refinement decision.

## Error and audit

Keep existing saved record intact on failure. Record implementer/module changes and question retirement/restoration in history. If record becomes read-only while open, prevent save and refresh state.

# UI-04 | View Configuration Details

NXT-78509 • Read-only drawer

## Header and content

Title: Onboarding Configuration Details. Show district, Lead Implementer, overall status, selected modules, license warnings, created and updated dates, and available completion/cancellation information. Group fields into record details and modules. Display missing values as a dash or existing empty-value convention.

## Actions

Close, Export PDF; provide Open Checklist and View Audit History using existing action patterns where appropriate. PDF export is a generated document, not browser print. Export the displayed record details and relevant status/date information; use prototype export conventions. Do not expose internal data to district users.

## States

Read-only regardless of record status. Closed and Cancelled records retain their historical values. Show export progress and an actionable error if export fails; keep drawer open. Opening history must preserve the current record context.

# UI-05 | Cancel Onboarding

NXT-78512 • Confirmation dialog

## Dialog content

Title: Cancel Onboarding. Identify district and current status. Explain that cancellation ends this onboarding record, preserves history and does not undo configuration already applied. Require a cancellation reason using a multiline text field.

## Actions and result

Keep Onboarding (dismiss) and Cancel Onboarding (destructive confirmation). Require nonblank reason. On success set Cancelled, record actor/time/reason, refresh originating view and prevent further edits or processing. Do not reopen cancelled records; a new record may be created when no other open record exists.

## Availability

Customer Support with Delete permission; Draft/Active only. On error retain reason and show failure. No cancellation action for Completed, Closed or Cancelled records.

# UI-06 | Question Settings Configurator

New requirement • Extends metadata foundation NXT-78498

## Entry and question selection

Open from Configuration header settings action. Use a searchable list of questions grouped or filtered by section: Go-Live Dates, Eligibility, FamilyHub, Accountability/POS. Show question ID, question wording and fulfillment mode; select a question to edit its descriptions. Include manual task definitions. Use existing page/drawer pattern suitable for longer text.

## Editable fields and previews

Customer-facing help text: multiline optional description, displayed with the question in the district checklist. Internal configuration instructions: multiline text explaining destination, code/field, scope, manual action or informational use. Initialize from JSON instructions; customer help may initially be blank. Show read-only question wording, input type, mapping and condition. Provide customer and internal previews. Do not allow editing IDs, question wording, options, mapping, conditions or fulfillment mode.

## Persistence and permissions

Save persists text by stable question ID as a shared definition override, not a district answer. Cancel discards changes. Authorized Customer Support with Edit may maintain text; district users never see internal instructions. Record old/new text, actor and timestamp. Proposed prototype behavior: updated help is visible on editable checklists; approved/historical records preserve the text snapshot used at approval. Never change answers or trigger configuration when editing descriptions.

## Feedback

Warn before leaving dirty edits or changing selected question. Show save confirmation and preserve selection. On error retain text. Empty help is allowed; internal instructions should remain meaningful for every definition. Render text safely, not executable markup.

# UI-07 | District Onboarding Checklist

NXT-78521 • District-facing page

## Header and navigation

Title: Onboarding Checklist. Show district, Lead Implementer where appropriate, checklist status, progress and last saved time. Provide section navigation in JSON order; show only applicable sections/questions for selected modules. Progress counts applicable answerable questions, not hidden branches or internal manual tasks. Show return reason prominently when Returned for Correction.

## Question renderer

Use shared metadata-driven components. Display question wording, optional customer help, required indicator when defined, answer control and inline validation. Never show internal codes, mappings or instructions. Preserve false, zero and blank as distinct values. Use existing date, radio/select, numeric, email and site controls. Repeatable groups have Add Group/Remove Group and site selection; parent site selector where required.

## Actions and state

Draft/Returned: Save (partial answers allowed), Submit or Resubmit (validate applicable required answers). Pending Review/Approved: read-only responses and status explanation. View-only users cannot edit. Closed/Cancelled parent overrides all editing. On successful submit save answers, set Pending Review and show confirmation; no configuration occurs. On invalid submit show summary and focus first invalid question. On save failure retain unsaved answers.

## Conditional behavior

Reevaluate showWhen immediately on parent change. Hide inactive branches; retain prior values for restoration but exclude hidden answers from validation, progress and fulfillment. Internal-only tasks such as ADA setup are not district completion controls. If no checklist is available show a friendly empty message; do not generate one from district UI.

# UI-07A | Question control behavior

Companion to UI-07 and UI-08 • Source: JSON v0.1

## Dates and choices

GO-01 through GO-03: date pickers. EL-03: academic year and grace period end date; use existing academic-year choices. EL-04 and EL-05: dropdowns with reviewed JSON values. EL-06 controls EL-07/08. EL-10: assisted/manual case format; collect available information without inventing state formats. FH-01 through FH-06: Yes/No; FH-07: email list using existing validation.

## POS branching and groups

POS-01: Enrollment/Serving choice. POS-02: AF/ADA; AF reveals percentage POS-03, ADA creates internal manual task POS-04. POS-05 reveals POS-06 when Yes. POS-08 reveals repeatable site groups POS-09; POS-10 reveals groups with parent site POS-11. Use district sites only, avoid duplicate selections within a group and flag incomplete groups. POS-12/13 are Yes/No; positive responses create applicable program tasks. POS-14 multi-select program choices; NSLP reveals POS-15 (proposed condition in JSON).

## Financial controls

POS-16 Yes reveals numeric variance POS-17; No maps to zero for MAXAMTRC. POS-18 Yes/No. POS-19 through POS-22: category-specific Unlimited or numeric amount controls (student Free/Reduced/Paid; adult Staff/Program Adult; no Visitor). Use currency formatting and distinguish Unlimited from zero. POS-23 Yes reveals POS-24 dropdown using reviewed BABECL labels. POS-25 Yes creates MPLH manual setup task.

## Metadata boundary

Use all 45 definitions and their supplied options, conditions and instructions. Do not invent production option IDs or codes. Unspecified required/default values may use clearly identified prototype conventions. GO-02 and other unresolved mappings remain review items; do not simulate a confirmed production mapping where none exists.

# UI-08 | Customer Support Checklist Review

NXT-78522, NXT-78523 • Internal review page

## Layout and context

Open from Configuration or Management. Show district, Lead Implementer, checklist status, submission date/user, prior return reason and section navigation. Reuse checklist renderer in read-only mode. Display answer values in readable form; show unanswered and not applicable distinctly. Review submitted snapshot rather than unsaved district edits.

## Internal instructions

Each applicable question or task has an information action revealing configuration instructions, destination, code/field and fulfillment mode where available. Use accessible popover or expandable text for long notes. Flag unresolved mapping separately. Do not mix these notes with customer-facing help. Show internal manual tasks and conditional branches relevant to the submitted answers.

## Actions

Pending Review: Return for Correction and Approve for Customer Support with Edit. Other states: read-only review, with navigation to fulfillment after approval. Audit History opens shared drawer. Do not allow Customer Support to silently edit district answers from review. Preserve section and scroll context after opening information or history.

## States

Draft: not submitted. Returned: awaiting district resubmission. Approved: show approver/time and link to configuration. Historical parent: read-only. Missing or failed load: clear error and retry.

# UI-09 | Return for Correction & Approval

NXT-78522, NXT-78523 • Dialogs on review

## Return for Correction

Show district and explanation that the district can edit and resubmit. Require a nonblank reason; optionally identify affected questions using existing interaction conventions, without making question-level comments mandatory. Buttons: Cancel and Return for Correction. Persist reason, actor and time; set Returned for Correction; preserve all answers. District sees reason on next access.

## Approval

Show district and submission summary. Explain that approval locks the submitted responses and does not apply settings. Buttons: Cancel and Approve. On success set Approved, capture actor/time and preserve approved snapshot. Offer navigation to Automated Configuration; do not start processing automatically.

## Gating and failure

Both actions require Pending Review, Customer Support and Edit permission, and an editable parent record. Prevent duplicate clicks and stale-state transitions. On failure keep dialog content and show actionable message. Resubmission returns to Pending Review and permits the correction loop again.

# UI-10 | Automated Configuration

NXT-78524–78527 • Internal fulfillment view

## Header and summary

Show district, approved checklist status, configuration status, approved date and counts of pending/completed/failed operations. Primary action Apply Configuration, available only after approval and explicit Customer Support initiation. Separate System Settings, Site Configuration, FamilyHub and Program/Other using sections or filters.

## Results grid

Columns: Question/setting, Approved Value, Destination, Code/Field, Site or Scope, Status, Last Attempt, Actions. Show internal instructions via information action. Expand multi-site operations to individual outcomes; provide a compact aggregate with drill-down. Informational and hidden items do not become pending writes. Unresolved mappings show Needs Review rather than a fabricated success.

## Execution and retry

Confirm apply with scope summary; simulate mapped operations. Display progress, then per-operation Completed or Failed with error details. Retry Failed retries only failed operations; successful operations remain unchanged. Do not process inactive answers. Shared MAXAMTRC and BABECL mappings must not create conflicting writes from control and follow-up questions. Do not alter unrelated settings.

## Completion and errors

Navigate to Manual Configuration for remaining tasks. Show failures and unresolved required work as blockers. Disable repeated Apply while running. On reload retain outcomes and history. All operations simulated; show no misleading production success claim.

# UI-11 | Manual Configuration & Completion

NXT-78528 • Internal task tracking

## Task list

Show district, checklist approval, automated results summary and manual task progress. Columns: Task/Question, Approved Response, Destination, Status, Completed By, Completed Date, Actions. Display instructions on demand and a destination link where provided. Include only applicable manual work; informational answers are not completion tasks.

## Task interaction

Open Configuration navigates to existing functionality or a simulated destination; opening it does not complete a task. Mark Complete requires Customer Support Edit and records actor/time. Allow pending/failed tasks to remain visible with reason. For conditional tasks such as CEP/Provision II, site groupings, ADA and MPLH, show the actual approved response and relevant instructions. Preserve evidence and history.

## Phase completion

Show Complete Configuration action. Require approved checklist and all applicable required automated/manual work complete. If blocked, identify remaining tasks and navigate to them. On success record completion and expose status to management. This completes checklist configuration only, not Data Exchange or overall onboarding.

## States

If no manual work applies, display No manual configuration tasks required. Distinguish this from not loaded or not yet approved. Historical records remain read-only. Do not invent destination APIs for unresolved items.

# UI-12 | Data Exchange Onboarding

NXT-78530, NXT-78531 • New onboarding-specific page

## Scope and entry

This is a new onboarding tracking page, not the existing Data Exchange configuration screen. Open from Management or the district onboarding record. Show district, Lead Implementer, phase status and counts of required/configured/verified integrations. Reuse Reports table conventions.

## Requirements and grid

Show applicable import/integration requirements and linked existing configuration. Columns: Requirement/Import, Type, Linked Configuration, Configuration Status (Pending/In Progress/Configured), Verification Status (Not Verified/Verified), Last Activity, Actions. Search and filter by type and status. Identify missing, incomplete, failed and verified work. Do not assume a universal list of required imports; use district/module requirements and representative prototype data.

## Actions

Allow authorized internal users to associate existing import configurations and open existing setup functionality or its simulated equivalent. Open Verification leads to UI-13. Audit History opens UI-16 scoped to Data Exchange. Do not recreate Files/API/Exports cloning, file mapping, schedules, provider setup or import engine in onboarding.

## Tracking rules

Created, cloned or enabled alone does not mean Configured; require saved valid setup. Configuration and verification are separate. Refresh status from simulated existing records; preserve history. Empty state distinguishes no applicable requirements from missing setup. Provide phase completion action only when required configurations and verifications are complete.

# UI-13 | Data Exchange Import Verification

NXT-78532 • Onboarding-specific detail view

## Evidence view

Open from a requirement row. Show district, import name/type, linked configuration, configuration status and verification status. Display latest applicable execution evidence: execution date/time, outcome, available run identifier and error/details. Use existing execution history if available or simulated data; do not build a new import engine.

## Verify action

Customer Support with Edit can mark Verified only when configuration is complete and successful applicable execution evidence exists. Record verifier, timestamp and evidence reference. Failed, missing or stale evidence shows Not Verified and explains why. Provide link to existing configuration/execution functionality or simulated equivalent.

## Reverification

If configuration changes or a relevant subsequent execution fails, require renewed verification and show the reason; preserve prior verification history. Prototype may use a simple configuration revision and latest run association. Exact production staleness rules remain for refinement.

## Complete Data Exchange

Return to UI-12 with updated status. Complete Data Exchange only when all required integrations are configured and verified; show outstanding items otherwise. Record completion actor/time. Do not mark overall onboarding complete automatically. Read-only for closed/cancelled records.

# UI-14 | Onboarding Management Dashboard

NXT-78534 • Internal portfolio management

## Header and purpose

Title: Onboarding Management. Provide operational visibility across districts, not a duplicate of the configuration editing screen. Include navigation to reporting and access to each district phase. Use Reports grid patterns.

## Grid

Columns: District, Lead Implementer, Overall Status, Checklist Status, Configuration Status, Data Exchange Status, Last Updated, Actions. Search district; filter by overall status and implementer; sort and paginate. Include historical records through filters. Identify incomplete/failed activities using text and existing semantic indicators. Distinguish Not Applicable from Complete.

## Drill-through and actions

Open Configuration, Open Checklist/Review, Open Configuration Fulfillment, Open Data Exchange, View Audit History. Each action carries district and onboarding ID. Complete Onboarding requires Customer Support Edit and all required phases complete. Show outstanding work and direct links if blocked. Close is available for Completed records; confirm and capture actor/time. Do not equate completion with go-live.

## State handling

Closed/Cancelled are historical and read-only. Completed can be closed, not casually edited. Preserve filters on return. Empty and no-results states differ. Proposed prototype rule: parent becomes Active on first district save or submission; phase applicability is explicit, with N/A excluded from completion gates only when no required work applies.

# UI-15 | Onboarding Metrics & Reporting

NXT-78535 • Internal reporting page

## Filters and summary

Use existing Reports page layout and controls. Date range, overall status and Lead Implementer filters apply consistently to summary and detailed records. Clearly label the date basis; proposed default is onboarding creation date. Show total, active, completed and cancelled counts, status breakdown, implementer workload, incomplete/failed work and completion duration.

## Detailed report

Columns: District, Lead Implementer, Overall Status, Checklist Status, Configuration Status, Data Exchange Status, Created Date, Completed Date, Closed Date, Last Updated, Duration. Duration is elapsed time from creation to completion for completed implementations; show dash for incomplete/cancelled records. Closed records with completion dates remain part of completed implementation metrics; label this distinction.

## Export and interactions

Export filtered detailed records using existing Reports export patterns, not only the current page. Preserve current filters and display clear loading/error states. Use existing chart or summary components if available; no new analytics framework required. Provide drill-through to read-only record context where appropriate.

## Access and empty states

Customer Support with View. No data: show zero counts and no records; do not show misleading average duration when no completed records exist. Filtered no results: allow reset. Export failure leaves filters intact.

# UI-16 | Shared Audit History Drawer

NXT-78513, NXT-78529, NXT-78533 • Shared component

## Reference and integration

Use the Audit History component from the separate License Management prototype when its code/reference package is available. Ask Claude Code to inspect the supplied component, dependencies, types and sample data; adapt to existing application styling and shared components. If unavailable, implement a compatible drawer using existing patterns and replace/adapt later. Do not import the entire License Management application.

## Content

Header: Audit History, district/record context and scope (Configuration, Checklist, Data Exchange or overall). Display chronological events using the reference component conventions. Each event includes actor, date/time, action and meaningful details; show before/after values where relevant. Use a shared event model and viewer, not separate implementations.

## Event coverage

Creation, module/implementer edits, cancellation, question description edits, submissions, returns, approvals, apply attempts/results/retries, manual completion, import configuration/verification, phase completion, overall completion and closure. Preserve history after retirement, cancellation and closure. Never expose credentials or sensitive file contents in audit details.

## Interactions and states

Read-only; Customer Support View. Close returns to originating screen without losing context. Empty history message, loading state and retry on error. If the reference supports expand/collapse or filtering, reuse it rather than introducing new interaction conventions.

# Prototype implementation and review

Cross-screen acceptance and handoff

## Build sequence

Inspect existing prototype first. Establish persistent metadata-driven question rendering and shared record state. Build Configuration and Question Settings, then Checklist/Review, fulfillment, Data Exchange Onboarding, Management/Reporting and shared Audit History. Use actual JSON definitions rather than placeholder questionnaires. Reuse the existing app routing and state patterns.

## Demonstration scenarios

Create a record with a nonblocking license warning; reject duplicate open record. Save partial checklist, reload, test conditional branches and site groups, submit, return, correct and approve. Edit help text and confirm customer/internal visibility separation. Apply simulated settings with partial failure, retry only failures, complete manual work. Configure and verify simulated imports, block completion on failed evidence, then complete and close. Verify historical read-only access, audit and filtered export.

## Scope and decision boundaries

No production writes, production authentication redesign, replacement of existing Data Exchange screens, new design system or full question designer. The JSON is the question source; unresolved mappings remain flagged. Proposed navigation placement, status aggregation, date basis, text versioning and Draft-to-Active trigger can be refined in prototype review. Reconcile new Question Settings requirement and any accepted UI changes with Jira before production development.

## External reference handoff

Provide Claude Code access to the other prototype directory or a self-contained Audit History reference package with component files, styles, types, utilities, dependencies and README. Ask it to identify missing dependencies before copying code. The existing onboarding prototype remains authoritative for all other visual patterns.


<!-- images in source: 0 -->