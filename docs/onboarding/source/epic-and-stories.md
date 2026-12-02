> **Superseded in part (2026-12-02).** This is the export from before the prototype review. Jira is the source of truth and was updated on 2026-12-02; see `../jira-changes/CHANGE-LOG.md` for what changed per epic and story (per-answer review, one Onboarding list, customer due date, no Configuration status, Data Exchange changes, and three new stories).

# Onboarding - Epics and Stories (from Jira)

Source: Jira site primeroedgenext, read 2026-12-01 via Atlassian connector. Verbatim export; not edited. Image attachments in descriptions/comments are not included.

## Epic NXT-73537

### NXT-73537 - SchoolCafé - Data Exchange Onboarding

- Type: Epic | Status: In progress
- Links:
  - implements CDR2526-92 (SC - District Onboarding Tool (Intake & Setup))
  - relates to NXT-78495 (SchoolCafé - Onboarding Configuration)
  - relates to NXT-78514 (SchoolCafé - Onboarding Checklist)
  - relates to NXT-78515 (SchoolCafé - Onboarding Management & Reporting)

#### Description

As an Implementation team member, I want to configure and track the Data Exchange portion of district onboarding so that required imports are set up, verified, and completed before Implementation closes.

## Overview

Provide a coordinated Data Exchange onboarding workflow within the broader SchoolCafé district onboarding process. Implementation and Data Exchange users can identify required imports, monitor setup and processing, verify successful import runs, and record completion without duplicating the existing Data Exchange configuration functionality.

## Key Features

* Data Exchange onboarding configuration for the district and applicable import types.
* Tracking and status visibility for Data Exchange setup and progress.
* Verification of successful import execution and evidence before marking work complete.
* Standard audit history for changes and completion actions.
* Integration with the district's overarching onboarding configuration and checklist.

## Scope

* Support the Data Exchange phase of SchoolCafé onboarding.
* Reuse existing Data Exchange screens, services, and patterns wherever practical.
* Distinguish an import being received or created from being configured, successfully run, and verified.
* Preserve historical status and audit records.

## Out of Scope

* Rebuilding the existing Data Exchange import engine or configuration screens.
* Replacing Wrike project management.
* General onboarding questionnaire and approval workflows, covered by the Onboarding Checklist epic.
* Cross-district management dashboards and reporting, covered by a separate epic.

## Expected Outcome

Implementation has clear visibility into which district imports are required, their setup and verification status, and whether the Data Exchange onboarding work is complete.

---

### NXT-73535 - Onboarding - Data Exchange - Imports Cloning

- Type: Story | Status: Testing | Parent: NXT-73537
- Links:
  - relates to NXT-77675 (Release Merge > UI > Onboarding - Data Exchange - Imports Cloning)
  - relates to NXT-77676 (Release Merge > API > Onboarding - Data Exchange - Imports Cloning)
  - blocks NXT-78792 (DE: Import Cloning - Multiple Issues Observed While Cloning Imports in Onboarding - Data Exchange)
  - blocks NXT-79318 (DE - Import Cloning: Activity Monitor Tab Displays 412 Precondition Failed Error When Viewing Import Logs)
  - blocks NXT-79320 (DE - Import Cloning: Internal Code Values BOX is Displayed Incorrectly in the Code Mapping Popup and Import Status icon is Not displaying Correctly When Another Import Is Running)

#### Description

**As a** Customer Support user

I want to clone one or more configurations from any district (including the district I'm currently in) into the district I'm currently onboarding

**So that** I can quickly set up imports \~\~ , APIs, and exports\~\~ for new districts without rebuilding each one from scratch

**Notes**

Today, cloning only exists within the same district, one configuration at a time (via the config's own Clone action) — this remains unchanged and is unrelated to this story. API cloning: NXT-78274. Exports cloning: NXT-78275. Struck-through references are retained for history only.

This adds a separate, role-gated bulk clone flow available on the Files, ~~API, and Exports~~ tabs independently, each cloning its own configuration type. The user selects a source district (including their own current district) and clones one or more configurations from it into their current district in a single action. Cloned configs use the existing auto-naming routine and land as Inactive so Customer Support can review before activating.

**User Flow**

1. User (Customer Support role) is on the Files, ~~API, or Exports~~ tab for their current district. A "Clone" button appears top-right, next to "New," on that tab only. 
2. As discussed in the DSM meeting with Johnathon on 11/16/2026, we need to provide the **Cloning** option for the **Tech Support** role as well.
3. User clicks "Clone." A drawer opens from the right edge; the grid behind it is not interactive. Drawer title matches the tab: "Clone Imports" \~\~ / "Clone APIs" / "Clone Exports"\~\~.
4. Drawer initially shows a source district picker and guidance to select a district. No configuration rows appear before a district is selected and Clone Selected is disabled. The user's own current district is a valid, selectable option.
5. User selects a source district. Drawer shows a loading state, then lists that district's configurations for the current tab's type — Name and Type only, each with a checkbox and a select-all checkbox in the table header.
6. If the source district has no configs of this type, drawer shows an empty-state message; user must pick a different district to proceed.
7. User checks one or more rows. The submit action ("Clone Selected") enables once at least one row is checked, showing a running count (e.g., "3 selected").
8. User may change the source district at any point before submitting; doing so discards the current selection and returns to step 3.
9. User clicks "Clone Selected."
10. Drawer switches to a progress view: the selected rows are shown as a status list, each with a pending spinner in place of its checkbox. Progress text reads "Cloning 1 of n."
11. Items are processed one at a time, in sequence, in this dependency order: Sites, then Students, then Adults, then all remaining types. As each item finishes, its spinner is replaced with a green checkmark (success) or red X (failure); the progress text advances ("Cloning 2 of n," etc.). A failure does not stop or roll back the remaining items.
12. The drawer's close action is disabled for the duration of the batch — the user cannot leave mid-clone.
13. Once all items have been attempted, progress text updates to a final state (e.g., "Cloned 4 of 5"), per-item checkmarks/X's remain visible, and a toast fires: green if all succeeded, red/amber summarizing partial failure.
14. The "Clone Selected" button is replaced by a "Close" button.
15. User clicks "Close." Drawer closes, grid refreshes, and the newly cloned (Inactive) configs appear in the current district's list, each with its own Audit History creation entry.

**Requirements**

* "Clone" button added to Files, ~~API, and Exports~~ tabs (top-right, next to "New" on each), visible only to the Customer Support role.
* Each tab's Clone button opens its own drawer, scoped to that tab's configuration type, with a matching title.
* Drawer's first step is a source district picker; the user's current district is a valid option.
* Configuration list shows Name and Type only, multi-select via row checkboxes and a select-all checkbox in the table header.
* Submitting clones all selected configurations in one action into the user's current district.
* Cloning is processed sequentially, one configuration at a time, ordered by dependency: Sites, then Students, then Adults, then all remaining types.
* Drawer remains open during cloning and shows live progress ("Cloning n of n"), with a per-item success/failure indicator inline as each item completes.
* A failed item does not block or roll back remaining items.
* The drawer's close action is disabled while cloning is in progress.
* On batch completion, the "Clone Selected" button is replaced by a "Close" button, and a summary toast fires (green if all succeeded, red/amber if any failed).
* Cloned configurations are named via the existing auto-naming routine and created with Status = Inactive.
* Cloned Student Imports exclude the Site Code field from the source.
* Each cloned configuration generates a standard Audit History creation entry, attributed to the acting Customer Support user, consistent with any other creation event — applies across Imports, ~~APIs, and Exports~~.
* In a multi-select batch, each cloned configuration gets its own individual Audit History entry — not a single combined entry for the batch; failed items generate no entry.

**Post-Clone Configuration Review (Files, ~~APIs, Exports~~)**

* Assumption to verify: an existing configuration-save date/time field is populated by a successful Save, and cloning does not copy or populate that save timestamp. Use this existing field only; do not add a new tracking field or validation workflow.
* Newly cloned configurations remain Inactive. When the grid loads, if a cloned configuration has no configuration-save timestamp, display a warning icon beside its existing Status enable toggle, with tooltip: "Configuration Review Required — This configuration was cloned and has not been saved. Review its configuration and click Save before enabling it."
* While the configuration has not been saved since cloning, prevent enabling it using the grid toggle.
* On successful configuration Save, the existing save timestamp is populated; remove the warning and restore normal enable behavior, including the existing Save behavior that automatically enables the configuration.
* Apply consistently to Files, ~~APIs, and Exports~~ where the same timestamp behavior exists. Do not change existing non-cloned configurations or the existing same-district single-clone flow.
* If the existing timestamp cannot reliably distinguish an unsaved clone from a saved configuration, flag the dependency for Product Owner review rather than introducing new fields or complex validation.

**Out of Scope**

* The existing same-district single-clone action (unchanged, unrelated).
* SIS Configuration.



#### Comments

- **Jignesh Shah** (2026-11-05): <custom data-type="mention" data-id="id-0">@Ravikanth Oraganti</custom>   
Added a new column ClonedFromRegionId in DE_Config table to store the regionId from where the DE config will be cloned.  
And add the status clone  to the enum which will be added the Status column of DE_Config column

[image omitted]
[image omitted]
[Data Exchange](https://primeroedgenext.atlassian.net/jira/people/team/2a9aa638-931c-43a2-b5aa-083a99093e39?ref=jira$&src=issue) (<custom data-type="mention" data-id="id-1">@Anil Chitturi</custom> <custom data-type="mention" data-id="id-2">@Y Vemuri</custom> <custom data-type="mention" data-id="id-3">@Krrishna Jorige</custom> <custom data-type="mention" data-id="id-4">@Johnathon Smith</custom> <custom data-type="mention" data-id="id-5">@Karthik Pamidimarri</custom> <custom data-type="mention" data-id="id-6">@Ravikanth Oraganti</custom> <custom data-type="mention" data-id="id-7">@Vaishnavi Kalmekolan</custom> <custom data-type="mention" data-id="id-8">@Jignesh Shah</custom>)

- **Jignesh Shah** (2026-11-06): <custom data-type="mention" data-id="id-0">@Ravikanth Oraganti</custom>   
Payload:  

```
{
    "Code": 0,
    "StatusCode": 200,
    "Description": "Success!",
    "ResponseEnvelope": {
        "MessageInfoCollection": null,
        "ValidationCollection": null,
        "NotificationCollection": null
    },
    "ExceptionDetails": null,
    "PayLoad": [
        {
            "importId": 2,
			"preApprovalTypeId":0
            "importName": "Student Import",
            "configName": "Student-Import-1234"
        },
        {
            "importId": 24,
			"preApprovalTypeId":0
            "importName": "Allergen Import",
			"configName": "Allergen-Import-1234"
            
        },
        {
            "importId": 8,
			"preApprovalTypeId":0
            "importName": "Balance Import",
            "configName": "Balance-Import-1234"
        },
        {
            "importId": 3,
			"preApprovalTypeId":1
            "importName": "DC Import-Direct Certification",
            "configName": "DC-Import-Direct Certification-1234"
            
        },
		{
            "importId": 3,
			"preApprovalTypeId":2
            "importName": "DC Import-SNAP",
            "configName": "DC-Import-SNAP-1234"
            
        }
	]
}
```

[Data Exchange](https://primeroedgenext.atlassian.net/jira/people/team/2a9aa638-931c-43a2-b5aa-083a99093e39?ref=jira$&src=issue) (<custom data-type="mention" data-id="id-1">@Anil Chitturi</custom> <custom data-type="mention" data-id="id-2">@Y Vemuri</custom> <custom data-type="mention" data-id="id-3">@Krrishna Jorige</custom> <custom data-type="mention" data-id="id-4">@Johnathon Smith</custom> <custom data-type="mention" data-id="id-5">@Karthik Pamidimarri</custom> <custom data-type="mention" data-id="id-6">@Ravikanth Oraganti</custom> <custom data-type="mention" data-id="id-7">@Vaishnavi Kalmekolan</custom> <custom data-type="mention" data-id="id-8">@Jignesh Shah</custom>)

- **Jignesh Shah** (2026-11-09): <custom data-type="mention" data-id="id-0">@Ravikanth Oraganti</custom>   
Please find the mock up:

[image omitted]
[Data Exchange](https://primeroedgenext.atlassian.net/jira/people/team/2a9aa638-931c-43a2-b5aa-083a99093e39?ref=jira$&src=issue) (<custom data-type="mention" data-id="id-1">@Anil Chitturi</custom> <custom data-type="mention" data-id="id-2">@Y Vemuri</custom> <custom data-type="mention" data-id="id-3">@Krrishna Jorige</custom> <custom data-type="mention" data-id="id-4">@Johnathon Smith</custom> <custom data-type="mention" data-id="id-5">@Karthik Pamidimarri</custom> <custom data-type="mention" data-id="id-6">@Ravikanth Oraganti</custom> <custom data-type="mention" data-id="id-7">@Vaishnavi Kalmekolan</custom> <custom data-type="mention" data-id="id-8">@Jignesh Shah</custom>)

- **Johnathon Smith** (2026-11-10): Story Scope Split

The original cloning requirements have been split into three independently tracked stories:

* Files: NXT-73535 (this story)
* APIs: NXT-78274 (Sprint Release 10.6; includes SIS provider validation)
* Exports: NXT-78275 (Sprint Release 10.6)

References to APIs and Exports in this story have been struck through for historical reference. The new stories retain the applicable cloning functionality and acceptance criteria.

- **Jignesh Shah** (2026-11-10): <custom data-type="mention" data-id="id-0">@Ravikanth Oraganti</custom>   
Please use this as reference:

```sql

				BEGIN TRY
				BEGIN TRANSACTION
					DECLARE @newConfigId INT = 0,
							@ImportId_AllergenImport int=24,
							@isDeleted INT = 0;

					IF @status = 1
					BEGIN
						DECLARE @PreApprovalTypeId INT= 0;
						DECLARE @ImportID INT= 0;
						DECLARE @ConfigTypeID INT= 0;
						DECLARE @RegionID INT= 0;
						SELECT @PreApprovalTypeId = PreApprovalTypeId, 
								@ImportID = ImportId, 
								@ConfigTypeID = ConfigTypeID, 
								@RegionID = RegionId
						FROM DE_Config
						WHERE ConfigID = @ConfigId;
						UPDATE dbo.DE_Config
							SET 
								[STATUS] = 0, 
								UpdatedBy = @userId, 
								UpdatedOn = GETUTCDATE()
						WHERE RegionID = @RegionID
								AND ImportId = @ImportID
								AND ConfigTypeId = @ConfigTypeID
								AND [STATUS] = 1
								AND ISNULL(PreApprovalTypeId, 0) = ISNULL(@PreApprovalTypeId, 0);
					END

					
					INSERT INTO dbo.DE_CONFIG 
						SELECT 
							ConfigTypeID,
							@configName,
							ConfigDescription,
							ImportID,
							PreApprovalTypeId,
							RegionID,
							VendorName,
							DelimiterID,
							QualifierID,
							IncludeHeader,
							[Version],
							@status,
							ConfigImportFieldMapping,
							@userId,
							GETUTCDATE(),
							NULL,
							GETUTCDATE(),
							AdditionalColumnMapping,
							APIProviderRegionId,
							IsStateDefault,
							ClaimTypeId,
							StateId,
							Parameter,
							ScheduleId,
							FileFormatId,
							PredefinedFixedWidthFormatId,
							APISourceId,
							@isDeleted
						FROM DE_Config
					WHERE ConfigID = @configId

					SELECT @newConfigId = @@IDENTITY;
					

					 
						INSERT INTO dbo.DE_ConfigFieldMapping
						SELECT
							@newConfigId,
							ConfigFieldName,
							ImportFieldID,
							Transformation,
							[Status],
							@userId,
							GETUTCDATE(),
							NULL,
							NULL,
							DisplayOrder,
							TransformedOrd…

- **Jignesh Shah** (2026-11-16): <custom data-type="mention" data-id="id-0">@Ravikanth Oraganti</custom>   
Please can you add Clone as one more filter in the Status column of the grid, so that we can filter configs that are cloned?  
  

[image omitted]
[Data Exchange](https://primeroedgenext.atlassian.net/jira/people/team/2a9aa638-931c-43a2-b5aa-083a99093e39?ref=jira$&src=issue) (<custom data-type="mention" data-id="id-1">@Anil Chitturi</custom> <custom data-type="mention" data-id="id-2">@Y Vemuri</custom> <custom data-type="mention" data-id="id-3">@Krrishna Jorige</custom> <custom data-type="mention" data-id="id-4">@Johnathon Smith</custom> <custom data-type="mention" data-id="id-5">@Karthik Pamidimarri</custom> <custom data-type="mention" data-id="id-6">@Ravikanth Oraganti</custom> <custom data-type="mention" data-id="id-7">@Vaishnavi Kalmekolan</custom> <custom data-type="mention" data-id="id-8">@Jignesh Shah</custom>)

---

### NXT-78274 - Onboarding - Data Exchange - API Cloning

- Type: Story | Status: Testing | Parent: NXT-73537
- Links:
  - relates to NXT-78459 (Release Merge > API > Onboarding - Data Exchange - API Cloning)
  - relates to NXT-78460 (Release Merge > UI > Onboarding - Data Exchange - API Cloning)
  - blocks NXT-79210 (DE > QA > APIs Cloning > Inactive Region Are Displaying in the Clone Drop down)
  - blocks NXT-79267 (QA - DE - API Cloning > APIs – Code Mapping Button Displays in Grey Instead of Red After Cloning and Next button must be displayed disabled.)

#### Description

As a Customer Support user, I want to clone one or more configurations from a selected source district (including the current district) into the district I am onboarding, so I can reuse existing configurations.

Notes  
This story is split from NXT-73535. Existing single-configuration, same-district Clone remains unchanged. Bulk cloning is available only to Customer Support.

User Flow and Requirements

1. Add Clone beside New on the API tab. Open a right-side drawer Clone APIs; the underlying grid is not interactive.
2. Initially show a source district selector (including current district), no configuration rows, and a disabled Clone Selected action.
3. After choosing a district, load configurations of this tab's type, showing Name, Type, row checkboxes and Select All. If none exist, show an empty state. Changing districts clears selections.
4. Enable Clone Selected when at least one row is selected, and show the selected count.
5. Clone selected configurations sequentially; show Cloning n of n, per-item spinner, success checkmark or failure X. Individual failures do not stop or roll back remaining items. Disable drawer close during processing.
6. At completion, show totals and success/partial-failure toast, replace submit with Close, then refresh the grid.
7. Use existing auto-naming and create each successful clone Inactive. Write a separate Audit History creation entry for each successful configuration, attributed to the acting Customer Support user; none for failed items.
8. Post-clone review: assume existing configuration-save timestamp is populated on successful Save but is not copied or set by cloning. Show warning icon by Status toggle with tooltip for an unsaved clone; prevent enabling until configuration is saved. On Save, remove warning and restore existing Save/enable behavior. Verify timestamp assumption; if invalid, return to PO rather than introduce tracking fields.

Out of Scope  
Existing single-config same-district clone and SIS Configuration changes.

SIS Provider Validation

* Before cloning each API, confirm the destination district has an SIS provider configured and that it matches the Provider field on the source API configuration.
* Same SIS provider is sufficient for compatibility; do not add other compatibility checks.
* If destination provider is missing or mismatched, do not create that API clone; show a clear provider-related failure and continue with other selected APIs.



---

### NXT-78275 - Onboarding - Data Exchange - Exports Cloning

- Type: Story | Status: Testing | Parent: NXT-73537
- Links:
  - relates to NXT-78461 (Release Merge > API - Onboarding - Data Exchange - Exports Cloning)
  - relates to NXT-78462 (Release Merge > UI - Onboarding - Data Exchange - Exports Cloning)

#### Description

As a Customer Support user, I want to clone one or more configurations from a selected source district (including the current district) into the district I am onboarding, so I can reuse existing configurations.

Notes  
This story is split from NXT-73535. Existing single-configuration, same-district Clone remains unchanged. Bulk cloning is available only to Customer Support.

User Flow and Requirements

1. Add Clone beside New on the Exports tab. Open a right-side drawer Clone Exports; the underlying grid is not interactive.
2. Initially show a source district selector (including current district), no configuration rows, and a disabled Clone Selected action.
3. After choosing a district, load configurations of this tab's type, showing Name, Type, row checkboxes and Select All. If none exist, show an empty state. Changing districts clears selections.
4. Enable Clone Selected when at least one row is selected, and show the selected count.
5. Clone selected configurations sequentially; show Cloning n of n, per-item spinner, success checkmark or failure X. Individual failures do not stop or roll back remaining items. Disable drawer close during processing.
6. At completion, show totals and success/partial-failure toast, replace submit with Close, then refresh the grid.
7. Use existing auto-naming and create each successful clone Inactive. Write a separate Audit History creation entry for each successful configuration, attributed to the acting Customer Support user; none for failed items.
8. Post-clone review: assume existing configuration-save timestamp is populated on successful Save but is not copied or set by cloning. Show warning icon by Status toggle with tooltip for an unsaved clone; prevent enabling until configuration is saved. On Save, remove warning and restore existing Save/enable behavior. Verify timestamp assumption; if invalid, return to PO rather than introduce tracking fields.

Out of Scope  
Existing single-config same-district clone and SIS Configuration changes.

#### Comments

- **Y Vemuri** (2026-11-30): Tested the above story and it is working as expected including role-based visibility. So moving this story to PO Review.

<custom data-type="mention" data-id="id-0">@Johnathon Smith</custom> Could you please verify and let us know your feed back.

 [Data Exchange](https://primeroedgenext.atlassian.net/jira/people/team/2a9aa638-931c-43a2-b5aa-083a99093e39?ref=jira$&src=issue) (<custom data-type="mention" data-id="id-1">@Anil Chitturi</custom> <custom data-type="mention" data-id="id-2">@Y Vemuri</custom> <custom data-type="mention" data-id="id-3">@Krrishna Jorige</custom> <custom data-type="mention" data-id="id-4">@Johnathon Smith</custom> <custom data-type="mention" data-id="id-5">@Karthik Pamidimarri</custom> <custom data-type="mention" data-id="id-6">@Ravikanth Oraganti</custom> <custom data-type="mention" data-id="id-7">@Vaishnavi Kalmekolan</custom> <custom data-type="mention" data-id="id-8">@Jignesh Shah</custom>)

---

### NXT-78530 - SchoolCafé - Data Exchange Onboarding - Configuration

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-73537

#### Description

As a Customer Support user, I want to configure a district's Data Exchange onboarding requirements so that the necessary imports and integrations can be prepared for implementation.

## Notes

* Reuse existing Data Exchange onboarding and import configuration screens.
* Files, API, and Exports cloning functionality is already being developed in separate stories and is not included here.
* This story connects Data Exchange configuration to the district's onboarding record.

## Business Requirements

### Configuration

* Display Data Exchange requirements applicable to the district's onboarding.
* Allow Customer Support to access existing Data Exchange configuration functionality from onboarding.
* Associate applicable import and integration configurations with the onboarding record.
* Identify required configuration information that is missing or incomplete.
* Reuse existing Data Exchange validation and configuration rules.
* Do not duplicate existing cloning functionality.

### Tracking

* Track whether each applicable Data Exchange configuration is Pending, In Progress, or Configured.
* Do not mark an import configured simply because it was cloned or created.
* Record configuration status changes in audit history.

### Security

* Restrict onboarding configuration actions to Customer Support users with Onboarding Edit permission.
* Continue enforcing existing Data Exchange permissions for underlying configuration screens.



---

### NXT-78531 - SchoolCafé - Data Exchange Onboarding - Tracking & Status

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-73537

#### Description

As a Customer Support user, I want to see the status of each Data Exchange onboarding requirement so that I can identify outstanding work and monitor implementation progress.

## Notes

* Provide a consolidated view of Data Exchange onboarding progress.
* Reuse existing SchoolCafé status and grid patterns.
* Configuration completion and successful data verification are separate milestones.

## Business Requirements

### Tracking Screen

* Display district's applicable Data Exchange imports and integrations.
* Show configuration status and verification status of each item.
* Identify incomplete, failed, and completed items.
* Provide access to existing configuration screen for each applicable item.
* Display most recent relevant activity or status update.

### Status Management

* Track configuration and verification independently.
* Reflect changes made through existing Data Exchange functionality.
* Do not consider an import complete merely because it exists or has been enabled.
* Make overall Data Exchange progress available to Onboarding Management.
* Preserve status history.

### Security

* Require Customer Support membership and Onboarding View permission to access tracking screen.
* Require appropriate permissions for any available update actions.



---

### NXT-78532 - SchoolCafé - Data Exchange Onboarding - Import Verification & Completion

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-73537

#### Description

As a Customer Support user, I want to verify that required Data Exchange imports are working successfully so that I can confirm the district's data integrations are ready.

## Notes

* An import being configured or enabled does not establish that it works.
* Verification should use existing Data Exchange execution results and history where available.
* Verification is separate from overall district onboarding completion.

## Business Requirements

### Import Verification

* Identify imports requiring verification as part of onboarding.
* Display latest applicable execution result and relevant details.
* Allow Customer Support to review whether import completed successfully.
* Require successful execution evidence before an import can be marked Verified.
* Allow verification to be repeated when configuration changes or an import fails.

### Completion

* Track Verified and Not Verified status for applicable imports.
* Record who verified an import and when.
* Identify imports that remain unverified or have failed.
* Mark Data Exchange onboarding complete only when all required items are configured and verified.
* Make completion status available to overall Onboarding Management.

### Security

* Restrict verification and completion actions to Customer Support users with Onboarding Edit permission.



---

### NXT-78533 - SchoolCafé - Data Exchange Onboarding - View Audit History

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-73537

#### Description

As a Customer Support user, I want to view the history of a district's Data Exchange onboarding so that I can review configuration, verification, and completion activity.

## Notes

* Follow existing License Management Audit History drawer pattern.
* Reuse onboarding audit framework.
* This story provides history viewer; functional stories record their respective events.

## Business Requirements

* Provide a View Audit History action for Data Exchange onboarding.
* Display audit history in standard drawer.
* Include relevant configuration changes, status updates, verification actions, and completion events.
* Show user, date/time, action, and relevant details.
* Preserve history after onboarding completion or closure.
* Restrict access to Customer Support users with Onboarding View permission.



---

## Epic NXT-78495

### NXT-78495 - SchoolCafé - Onboarding Configuration

- Type: Epic | Status: New
- Links:
  - implements CDR2526-92 (SC - District Onboarding Tool (Intake & Setup))
  - relates to NXT-73537 (SchoolCafé - Data Exchange Onboarding)
  - relates to NXT-78514 (SchoolCafé - Onboarding Checklist)
  - relates to NXT-78515 (SchoolCafé - Onboarding Management & Reporting)

#### Description

As an Implementation team member, I want to create and manage district onboarding configurations so that each district receives a standardized onboarding checklist based on the SchoolCafé modules being implemented.

## Overview

Build the foundational framework and management interface for configuring district onboarding in SchoolCafé. Implementation users can create, view, edit, and cancel configurations identifying the district, selected modules, and Lead Implementer. Reusable metadata-driven question definitions support input types, validation, conditional questions, dependencies, and configuration mappings.

## Key Features

* **Configuration Foundation:** Data model, predefined module/question definitions, JSON structures, and supporting services.
* **Configuration Management:** Searchable, filterable management grid with status visibility.
* **Create Configuration:** District, modules, Lead Implementer, license validation with nonblocking warnings.
* **Checklist Generation:** Generate the district checklist from predefined questions for selected modules.
* **View Configuration:** Read-only, concise, print-friendly details drawer.
* **Edit Configuration:** Update configurations while preserving existing checklist responses, completed work, and history.
* **Cancel Configuration:** Preserve records and audit history rather than deleting.
* **Security:** Role-based access for screens and actions.
* **Audit History:** Capture changes and provide viewer of who changed what and when.

## Scope

**Included:** Onboarding configuration foundation and predefined definitions; management grid and actions; create/view/edit/cancel; license warnings; checklist generation; security and audit history.

**Excluded:** Administrative question-maintenance UI; district questionnaire completion/submission; Implementation review and approval; automated/manual fulfillment of questionnaire answers; Data Exchange onboarding/import tracking; cross-district dashboards/reporting; Wrike project management functionality.

## Expected Outcome

Implementation users can consistently create and manage district onboarding configurations, each producing the appropriate checklist for the district's selected modules, establishing the foundation for subsequent onboarding, review, and configuration workflows.

‌

Read attached BRD for full explanation 

---

### NXT-78498 - SchoolCafé - Onboarding Configuration - Foundation

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want district onboarding to use a standardized, configurable question framework so that onboarding configurations and checklists can be generated consistently without requiring custom development for each district.

## Notes

This story establishes the underlying foundation for new SchoolCafé Onboarding functionality. Predefined, metadata-driven question definitions are organized by module and describe display, validation, dependencies, and eventual processing. Definitions are maintained in application configuration (JSON or equivalent); no question-maintenance UI is required. User-facing screens and workflows are in subsequent stories.

## Business Requirements

## Framework Architecture — Metadata-Driven and Reusable

* Implement **one reusable, metadata-driven onboarding framework** across all supported modules. Do not build separate hardcoded forms or question-specific UI and processing logic for each module.
* Interpret predefined JSON question definitions (or equivalent structured application configuration) to drive question rendering, input types, required fields, validation, conditional visibility, dependencies, default values, ordering, and configuration mappings.
* Use shared components and processing services to apply these rules consistently across district checklists and downstream configuration fulfillment.
* Adding or changing an onboarding question, rule, or setting mapping should primarily require updating its configuration definition rather than rebuilding the checklist screen or introducing question-specific application code.
* Where a requirement cannot be expressed by existing metadata, extend the common framework in a reusable manner rather than introducing a one-off implementation.
* Maintain stable question identifiers and compatibility with previously saved responses when definitions evolve.

### 1. Onboarding Data Model

* Create data structures for onboarding configurations, including district, Lead Implementer, status, creation/modification information, and lifecycle dates.
* Store selected modules, reusable question definitions, district-specific checklist instances, question responses, response statuses, and timestamps.
* Maintain relationships among onboarding configurations, modules, questions, checklist instances, and responses.
* Reuse existing district, user, and module identifiers rather than duplicating master records.
* Support Draft, Active, Completed, and Closed lifecycle states, with cancellation represented distinctly and without deleting history.

### 2. Predefined Module and Question Definitions

* Define a stable Question ID and associated module for each question.
* Include customer-facing question text, help text, input type, required flag, optional default value, and allowed values.
* Include validation rules, conditional visibility, dependencies, and display order.
* Include configuration mapping/destination and fulfillment type.
* Group questions by module and reuse their definitions across districts.

### 3. Supported Input Types

* Support Yes/No, date, text, numeric, percentage, and currency responses.
* Support single-select and multi-select controls.
* Support one or multiple email addresses.
* Support related fields grouped into one question, site selection/grouping, and attachments where required.
* Support both static selection options and dynamically retrieved values from existing application data.

### 4. Conditional Questions and Dependencies

* Support conditional question visibility based on earlier answers.
* Support prerequisites such as site availability and related question dependencies.
* Provide dependency guidance when prerequisite information or configuration is missing.
* Treat dependencies as guidance rather than blockers unless a specific validation rule requires enforcement.

### 5. Configuration and Fulfillment Mapping

* Support informational, automated, and manual fulfillment metadata.
* For automated questions, identify the applicable destination, such as System Settings, Site Configuration, FamilyHub, or Program Configuration.
* Support questions that map to multiple settings or require multiple values.
* Do not execute configuration changes as part of this foundation story.

### 6. Checklist Generation

* Provide services to generate district-specific checklist instances from the modules selected in an onboarding configuration.
* Preserve question order, module grouping, and references to source question definitions.
* Retain sufficient definition information to interpret previously submitted responses after definitions change.
* Support adding or removing modules without deleting existing answers or history.
* Leave the timing and invocation of checklist generation/synchronization to the Add New and Edit stories.

### 7. Supporting APIs and Services

* Retrieve available onboarding modules and their question definitions.
* Retrieve eligible districts and Lead Implementers through existing services where possible.
* Retrieve applicable district license information.
* Create and retrieve onboarding configuration records.
* Retrieve generated checklist instances and support persistence/retrieval of responses.
* Resolve dynamically populated option values using appropriate existing application services.
* Define screen-specific API behavior and workflow actions in the corresponding functional stories.

### 8. Security and Audit Foundation

* Use the existing SchoolCafé authentication and authorization framework.
* Associate onboarding records with the appropriate district.
* Support role-based permissions and district-level access restrictions.
* Provide audit structures for user, timestamp, action, affected record, and relevant before/after values.
* Preserve audit history across changes, completion, and cancellation.
* Define action-specific permissions and audit events in the corresponding functional stories.



---

### NXT-78504 - SchoolCafé - Onboarding Configuration - Management Screen

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to view and manage district onboarding configurations from a centralized screen so that I can quickly find an implementation, review its status, and access the appropriate onboarding actions.

## Notes

Create the Onboarding Configuration management screen in SchoolCafé using the existing application layout and Tailwind controls.

This screen manages onboarding configuration records; it does not replace the broader Onboarding Management Dashboard for implementation progress, operational tracking, and reporting.

Add, View, Edit, Cancel, and Audit actions are implemented in separate stories.

## Business Requirements

### 1. Screen Layout and Navigation

* Add an **Onboarding Configuration** screen within the appropriate SchoolCafé administrative navigation.
* Follow existing SchoolCafé layout, styling, and navigation patterns.
* Use Tailwind-based controls rather than introducing a new Kendo grid.
* Display the page title **Onboarding Configuration**.
* Provide an **Add New** button above the grid.
* Display configurations in a paginated data grid with a standard empty state.

### 2. Configuration Grid

* Display columns: District, Lead Implementer, Modules, Status, Created Date, Last Updated, and Actions.
* Show module names readably, using a concise summary for multiple selected modules.
* Show the current lifecycle status and retain cancelled configurations in historical results without presenting them as active.
* Default sorting to most recently updated first.
* Use standard application date formatting.

### 3. Search, Filtering, and Sorting

* Provide search by district name.
* Filter by configuration status and Lead Implementer, with All Statuses and All Implementers options.
* Default to active/non-cancelled configurations; allow users to view completed, closed, and cancelled records.
* Support sorting by District, Lead Implementer, Status, Created Date, and Last Updated.
* Support standard pagination and page-size selection.
* Refresh results when search, filters, sorting, or pagination change.
* Provide a way to reset search and filters.

### 4. Configuration Actions

* Provide **Add New** above the grid.
* Provide applicable row actions: **View Details**, **Edit**, **Open Checklist**, **View Audit History**, and **Cancel**.
* Show or enable actions based on record status and user permissions.
* Do not permit editing or cancellation of closed or cancelled configurations.
* Use existing SchoolCafé grid action patterns.
* Implement each action's functionality in its corresponding story.

### 5. Data Retrieval and Screen Behavior

* Retrieve saved onboarding configurations using foundational onboarding services.
* Apply search, filters, sorting, and pagination consistently.
* Refresh the grid after a configuration is created, edited, or cancelled.
* Display a loading indicator while fetching records.
* Show helpful empty-state messages when no records exist or match filters.
* Show a user-friendly error message if data retrieval fails.

### 6. Security

* Add **Onboarding** to the SchoolCafé Resource Catalog with **View, Add, Edit, Delete** permissions; use this same resource for the district checklist, not a separate Checklist resource.
* Restrict the Onboarding Configuration management screen and all its actions to users in the **Customer Support** role with the applicable Onboarding permissions.
* Require View for navigation, screen access, View Details, Open Checklist, and Audit History; Add for Add New; Edit for Edit; Delete for Cancel.
* Enforce role membership and permissions in both the UI and APIs, including direct URL/API access.
* District users cannot access the internal Onboarding Configuration management screen.
* The district-facing checklist is separately accessible through the same Onboarding resource according to district role permissions.



---

### NXT-78506 - SchoolCafé - Onboarding Configuration - Add New

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to create an onboarding configuration for a district so that the system can generate a standardized onboarding checklist based on the SchoolCafé modules being implemented.

## Notes

* Access this functionality using Add New on the Onboarding Configuration management screen.
* Follow existing SchoolCafé form and validation patterns using Tailwind controls.
* Users select modules, not individual questions; the system determines questions from predefined module definitions.
* License validation warns but does not block configuration creation.
* This story creates the configuration and checklist; completing questionnaire responses and applying settings are covered separately.

## User Flow — Add Onboarding Configuration

1. **Access Onboarding Configuration**

    * The Implementation user logs into SchoolCafé.
    * The user navigates to the Onboarding Configuration management screen.
    * The system verifies View permission and displays the management grid.
    
2. **Start a New Configuration**

    * The user clicks **Add New**.
    * The system verifies Add permission and opens the Add Onboarding Configuration form.
    * The system loads available districts, eligible Lead Implementers, and predefined onboarding modules.
    
3. **Select District**

    * The user searches for and selects a district.
    * The system checks whether the district already has an open onboarding configuration.
    * If one exists, the system displays a message and prevents another configuration.
    * Otherwise, the user continues.
    
4. **Select Lead Implementer**

    * The user selects a Lead Implementer from the available internal Implementation users.
    * The system retains the selection as the responsible Implementation lead.
    
5. **Select Modules**

    * The user selects one or more SchoolCafé modules.
    * The system identifies the predefined questions associated with those modules.
    * The user does not select individual questions.
    
6. **Validate District Licenses**

    * The system retrieves district licenses and compares them against selected modules.
    * If a module lacks the expected license, the system displays a warning identifying it.
    * If license information is unavailable, the system displays an appropriate warning.
    * License warnings do not block continuing or saving.
    
7. **Save Configuration**

    * The user clicks **Save**.
    * The system validates district, Lead Implementer, and at least one module.
    * The system rechecks that another open configuration does not exist for the district.
    * If validation fails, the system displays a message and retains entered information.
    
8. **Generate Onboarding Checklist**

    * The system creates the configuration in **Draft** status.
    * The system retrieves predefined questions for selected modules.
    * The system generates the district-specific checklist, preserving question order, module associations, and dependencies.
    * Configuration and checklist are saved together; a failure does not leave a partially created configuration.
    * The system records the creation event in audit history.
    
9. **Return to Management Screen**

    * The system displays a success message.
    * The user returns to the Onboarding Configuration management screen.
    * The grid refreshes and displays the new Draft configuration.
    * The configuration is available for viewing, editing, and subsequent checklist activities.
    

**Alternative Flow — Cancel**

* The user can click **Cancel** before saving.
* The system closes the form and returns to the management screen without creating a configuration or checklist.

## Business Requirements

### 1. Add New Form

* Open from Add New on the Onboarding Configuration management screen.
* Display title **Add Onboarding Configuration**.
* Provide required **District** (searchable dropdown), **Lead Implementer** (searchable user dropdown), and **Modules** (multi-select) fields.
* Provide Save and Cancel buttons.
* Follow standard SchoolCafé form layout and validation messaging.

### 2. District Selection

* Populate District from existing district records and support search by district name.
* Require a district before saving.
* Allow **only one non-closed, non-cancelled onboarding configuration per district** at a time (including Draft and Active).
* Prevent a second open configuration for the same district, including simultaneous creation attempts.
* Permit a new configuration when the prior one is Closed or Cancelled, retaining its history.

### 3. Lead Implementer

* Populate a searchable list of eligible internal Implementation users.
* Require one Lead Implementer and store the selected user.
* Do not automatically assign Jira issues or create Wrike tasks.

### 4. Module Selection

* Display predefined SchoolCafé onboarding modules.
* Allow selection of one or more modules and require at least one.
* Show selected modules clearly.
* Do not require individual question selection.
* Use predefined module question definitions to determine checklist contents.

### 5. License Validation

* Retrieve the district's existing licenses and compare against selected modules.
* Warn when a selected module lacks the expected license; identify affected modules.
* Allow Save despite license warnings.
* Do not modify licenses or remove selected modules automatically.
* If license information cannot be retrieved, show a warning without blocking creation.

### 6. Save and Checklist Generation

* Validate District, Lead Implementer, and at least one Module.
* Save the configuration with district, Lead Implementer, selected modules, status, and creation details.
* Create the configuration in **Draft** status.
* Generate the associated checklist using predefined questions for selected modules, preserving order and module associations.
* Avoid duplicate checklist questions when definitions are shared across selected modules.
* Handle configuration creation and checklist generation as a single operation; do not leave an incomplete configuration if generation fails.
* Display a success message, return to the management screen, and refresh the grid.

### 7. Cancel and Error Handling

* Allow Cancel to close the Add New form without saving.
* Show field-level messages for missing required information.
* Show a user-friendly error if Save fails, retaining entered values.
* Prevent duplicate records from repeated Save clicks.

### 8. Audit History

* Record creation with user, timestamp, district, Lead Implementer, selected modules, and initial status.
* Make the creation event available to the Onboarding Configuration audit history viewer.

### 9. Security

* Require Onboarding Configuration **View** permission for the management screen.
* Require Onboarding Configuration **Add** permission to display and use Add New and to save.
* Enforce Add permission server-side for creation APIs, including direct requests.
* Restrict creation to authorized internal users.



---

### NXT-78509 - SchoolCafé - Onboarding Configuration - View Details

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to view the details of a district's onboarding configuration so that I can quickly review the selected modules, assigned Lead Implementer, and configuration status without making changes.

## Notes

* Access through **View Details** on the Onboarding Configuration management grid.
* Use a read-only drawer consistent with SchoolCafé drawer patterns and Tailwind controls.
* Provide a concise configuration summary rather than duplicating the onboarding checklist.
* Support PDF export for Implementation reference.
* Editing, checklist completion, and audit history are covered in separate stories.

## Business Requirements

### 1. View Details Drawer

* Open the drawer from the View Details row action.
* Display title **Onboarding Configuration Details** and prominently show the district name.
* Follow existing SchoolCafé drawer layout, styling, and responsive behavior.
* Show all information read-only, with a **Close** button and standard drawer close behavior.
* Preserve the management grid's search, filters, sorting, and page on closing.

### 2. Configuration Summary

* Display District, Lead Implementer, Status, Created Date, Created By, Last Updated, Updated By, Implementation Completed Date, and Closed Date.
* Use standard SchoolCafé date formatting and a dash for optional dates without values.
* Display the current lifecycle status, including Cancelled where applicable.
* If cancelled, display cancellation date and reason when available.

### 3. Selected Modules

* Display a **Selected Modules** section listing all included modules by user-friendly name.
* Preserve configured module order where applicable.
* Clearly indicate when no modules are associated with a historical or incomplete configuration.
* Do not show individual questionnaire questions or responses in this drawer.

### 4. PDF Export

* Provide an **Export PDF** action in the details drawer.
* Generate a PDF containing the configuration summary, selected modules, and relevant dates.
* Format the PDF for easy reading, clearly identifying the district and configuration details.
* Exclude navigation controls, buttons, and other screen-specific UI elements.
* Use the application's existing PDF generation approach.

### 5. Data Retrieval and Error Handling

* Retrieve the selected configuration by its unique identifier.
* Display the latest saved information with a loading indicator while fetching.
* Show a user-friendly error if the configuration cannot be loaded.
* Handle missing optional information without errors.
* Do not modify the configuration when opening, viewing, exporting, or closing the drawer.

### 6. Security

* Inherit the **View** permission from the Onboarding Configuration management screen.



---

### NXT-78510 - SchoolCafé - Onboarding Configuration - Edit

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to edit an existing district onboarding configuration so that I can update the Lead Implementer or selected modules while preserving previously completed onboarding work.

## Notes

* Access through **Edit** on the Onboarding Configuration management screen.
* Reuse the Add Onboarding Configuration form and Tailwind controls.
* District cannot change after creation.
* Synchronize associated checklist without losing responses or audit history.
* Editing does not approve responses, execute settings, or change lifecycle status.

## User Flow — Edit Onboarding Configuration

1. The Implementation user opens the management screen and selects **Edit**.
2. The system loads the district, Lead Implementer, and selected modules.
3. The user changes the Lead Implementer, adds modules, or removes modules.
4. The system checks licenses and displays applicable nonblocking warnings.
5. If a removed module has responses or completed work, the system warns that it will leave the active checklist but its history will remain.
6. The user reviews changes and selects **Save**.
7. The system validates changes and identifies checklist items to add, retain, or retire.
8. The system saves, synchronizes the checklist, and audits the changes.
9. The user returns to the refreshed management screen.

**Alternative Flow — Cancel**

* Cancel discards unsaved changes and returns to the management screen.

## Business Requirements

### 1. Edit Configuration Form

* Open via the management grid Edit action, titled **Edit Onboarding Configuration**.
* Reuse Add New layout and controls, prepopulated with current saved values.
* Show District read-only; allow Lead Implementer and Modules to be edited.
* Provide Save and Cancel.
* Prevent editing Closed or Cancelled configurations.

### 2. Lead Implementer

* Allow selecting another eligible internal Implementation user; selection is required.
* Save assignment without changing existing checklist responses or statuses.
* Audit previous and new Lead Implementer.

### 3. Module Selection

* Show all available modules and current selections; allow adding and removing modules.
* Require at least one module.
* Use predefined questions for each module; no individual question selection.

### 4. Checklist Synchronization

* **Added modules:** generate applicable checklist questions without changing existing responses or completed work.
* **Unchanged modules:** preserve questions, responses, statuses, and history; avoid unnecessary regeneration.
* **Removed modules:** retire module/questions from active checklist, retain prior responses, completed work and audit history, and exclude retired questions from active progress. Warn for existing responses or completed work before saving.
* **Re-added modules:** restore previously retired items, responses, statuses, and history without duplicates.
* Do not automatically execute or reverse application configuration settings due to module changes.

### 5. License Validation

* Revalidate selected modules against district licenses.
* Display module-specific warnings for missing expected licenses without blocking save.
* Do not modify district licenses.

### 6. Save and Error Handling

* Validate Lead Implementer and at least one module.
* Save configuration and checklist synchronization atomically.
* Preserve configuration identifier, district, creation information, and lifecycle status.
* Update Last Modified Date and Modified By.
* Show success and refresh grid.
* On failure, show error, retain entered changes, and avoid partial updates.
* Cancel discards unsaved changes.

### 7. Audit History

* Record editor, timestamp, and previous/new values.
* Audit Lead Implementer, module changes, and checklist items added, retired, or restored.
* Preserve historical responses and audit events.

### 8. Security

* Inherit the **View** permission from the Onboarding Configuration management screen.
* Require **Onboarding Configuration – Edit** permission to access and save changes.



---

### NXT-78512 - SchoolCafé - Onboarding Configuration - Cancel

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to cancel an onboarding configuration that is no longer needed so that it is removed from active onboarding work while preserving its configuration, checklist, and audit history.

## Notes

* Access via **Cancel** on the Onboarding Configuration management grid.
* Cancellation is a lifecycle action, not physical deletion.
* Cancelled configurations remain available for historical reference and cannot be reopened or edited.
* Cancellation does not reverse settings already applied to SchoolCafé or Data Exchange.

## User Flow — Cancel Onboarding Configuration

1. The Implementation user opens the management screen.
2. The user selects **Cancel** for an eligible configuration.
3. The system displays a confirmation dialog with district and current status.
4. The user enters a cancellation reason and confirms.
5. The system changes status to **Cancelled** and records cancellation details.
6. The system refreshes the grid with the updated status.
7. View Details and Audit History remain available.

**Alternative Flow — Keep Configuration**

* The user closes the dialog without confirming; no changes are made.

## Business Requirements

### 1. Cancel Action

* Provide Cancel on the management grid for Draft or Active configurations only.
* Do not allow cancellation of Completed, Closed, or Cancelled configurations; hide or disable the action.
* Use a standard SchoolCafé confirmation dialog.

### 2. Cancellation Confirmation

* Show district name and current status.
* Explain that cancellation ends onboarding but preserves history.
* Require a cancellation reason.
* Provide **Cancel Configuration** and **Keep Configuration** actions.
* Do not change anything until explicit confirmation.

### 3. Cancellation Processing

* Set status to **Cancelled** and record date/time, user, and reason.
* Preserve configuration identifier, district, Lead Implementer, and modules.
* Preserve checklist questions, responses, review decisions, completion statuses, and audit history.
* Exclude cancelled configurations from active onboarding progress and completion calculations.
* Do not reverse previously applied settings or completed Data Exchange work.
* Prevent further edits, checklist submissions, approvals, or fulfillment.

### 4. Management Grid and Historical Access

* Refresh the grid and display **Cancelled** status.
* Allow filtering for cancelled configurations.
* Keep View Details and Audit History available.
* Allow creation of a new configuration for the same district, retaining cancelled history.

### 5. Error Handling

* Display success after cancellation.
* On failure, show a user-friendly error and leave the configuration unchanged.
* Prevent duplicate cancellation requests.
* Revalidate eligibility at processing time if status changed since grid load.

### 6. Audit History

* Record user, timestamp, previous status, new status, and reason.
* Preserve all earlier audit records.

### 7. Security

* Inherit **View** permission from the Onboarding Configuration management screen.
* Require **Onboarding Configuration – Delete** permission to cancel.



---

### NXT-78513 - SchoolCafé - Onboarding Configuration - View Audit History

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78495

#### Description

As an Implementation team member, I want to view the audit history of an onboarding configuration so that I can see what changed, who made the changes, and when.

## Notes

* Follow the existing **License Management Audit History** functionality as the reference for layout, behavior, and display.
* Reuse existing SchoolCafé components and audit patterns.

## Business Requirements

* Add an **Audit History** action to the Onboarding Configuration management grid.
* Open an Audit History drawer using the same layout and functionality as License Management.
* Capture and display all standard audit events, including configuration creation, updates, module changes, status changes, and cancellation.
* Display the user, date/time, action, and change details using the existing audit history format.
* Preserve audit history for all configurations, including Closed and Cancelled configurations.
* Inherit the **View** permission from the Onboarding Configuration management screen.



---

## Epic NXT-78514

### NXT-78514 - SchoolCafé - Onboarding Checklist

- Type: Epic | Status: New
- Links:
  - relates to NXT-78495 (SchoolCafé - Onboarding Configuration)
  - relates to NXT-73537 (SchoolCafé - Data Exchange Onboarding)
  - relates to NXT-78515 (SchoolCafé - Onboarding Management & Reporting)
  - implements CDR2526-92 (SC - District Onboarding Tool (Intake & Setup))

#### Description

As an Implementation team member, I want a standardized onboarding checklist that districts can complete and Implementation can review so that approved responses guide consistent SchoolCafé configuration.

## Overview

Provide a district-facing checklist generated from the modules selected in Onboarding Configuration. District users answer applicable questions; Implementation reviews and approves responses before configuration proceeds.

## Key Features

* Dynamic questions and input validation for selected modules.
* Save, submit, review, return for correction, and approve workflows.
* Checklist status and progress tracking.
* Apply approved responses through existing SchoolCafé configuration APIs where supported.
* Track manual configuration tasks and completion separately from automated fulfillment.
* Standard audit history.

## Scope

* Questionnaire, submission, review, approval, and status transitions.
* System Settings, Site, FamilyHub, and other supported configuration areas.
* Manual configuration and completion tracking.
* Reuse existing SchoolCafé controls and APIs.

## Out of Scope

* Parent onboarding configuration management (Epic 1).
* Data Exchange import setup and verification (Epic 3).
* Cross-district dashboards and reporting (Epic 4).
* Replacing Wrike.

## Expected Outcome

District responses are captured once, reviewed consistently, and translated into traceable configuration work with clear completion status.

---

### NXT-78521 - SchoolCafé - Onboarding Checklist - Questions & Submission

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a district user, I want to complete and submit my onboarding checklist so that I can provide the information Implementation needs to configure SchoolCafé.

## Notes

* The checklist is generated from modules selected in the district's Onboarding Configuration.
* Follow SchoolCafé layout, navigation, and Tailwind input patterns.
* Question definitions, types, conditions, and validation are supplied by the Onboarding Configuration Foundation.
* District users access only their own district's checklist.

## User Flow

1. District user opens the checklist.
2. System loads applicable modules, questions, saved responses, and status.
3. User navigates between modules and answers questions.
4. System shows or hides conditional questions based on responses.
5. User saves progress and can return later.
6. User selects **Submit** when finished.
7. System validates applicable required questions and identifies missing or invalid responses.
8. On successful validation, system saves responses and changes status to **Pending Review**.
9. System confirms submission and makes checklist available for Implementation review.

## Business Requirements

### Checklist Screen

* Display questions grouped by selected onboarding modules.
* Support input types defined in Foundation.
* Display instructions, required fields, and conditional questions as configured.
* Support navigation between modules and progress visibility.
* Load saved responses on reopening.

### Save and Submit

* Save incomplete responses without submitting.
* Validate applicable required questions at submission.
* Identify questions requiring attention with clear messages.
* Set status to Pending Review after successful submission.
* Lock district edits after submission unless returned for correction.
* Preserve responses and audit submission.

### Security

* Use the existing **Onboarding** Resource Catalog resource; do not create a separate Checklist resource.
* District users require **View** to see their own district's checklist and **Edit** to answer questions, save, or submit. View-only users cannot change responses.
* Default **View and Edit** permissions for the **Director** and **SchoolCafé Administrator** district roles. No other district roles receive default checklist permissions; administrators may grant them through Roles & Permissions.
* Restrict checklist access to the user's authorized district and enforce permissions in the UI and APIs.



---

### NXT-78522 - SchoolCafé - Onboarding Checklist - Review & Return for Correction

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As an Implementation team member, I want to review submitted onboarding responses and return a checklist for correction so that inaccurate or incomplete information can be resolved before approval.

## Notes

* Implementation reviews the same checklist submitted by the district.
* Reuse checklist layout and SchoolCafé review patterns.
* Returning does not delete or reset submitted responses.

## User Flow

1. Implementation user opens a checklist in Pending Review.
2. System displays submitted responses read-only.
3. Implementation reviews responses.
4. If needed, user selects **Return for Correction**.
5. System requires correction reason or instructions.
6. System changes status to **Returned for Correction** and allows district editing.
7. District updates responses and resubmits.
8. System returns status to Pending Review.

## Business Requirements

### Review Checklist

* Allow authorized Implementation users to open submitted checklists.
* Show responses grouped by module, status, and submission information.
* Keep responses read-only during Implementation review.

### Return for Correction

* Provide Return for Correction for Pending Review checklists.
* Require a correction comment and make it visible to the district.
* Change status to Returned for Correction.
* Allow district to update and resubmit responses.
* Preserve prior responses and submission/correction history.

### Audit History

* Record return and resubmission using standard audit framework.

### Security

* Use the existing **Onboarding** Resource Catalog permissions.
* Only **Customer Support** role users with **View** may review submitted checklists; returning a checklist for correction requires Customer Support membership and **Edit** permission.
* District users with View may read their own district's checklist; users with Edit may correct and resubmit when status permits, but cannot perform Customer Support review or return actions.
* Enforce role, permission, and district restrictions in the UI and APIs.



---

### NXT-78523 - SchoolCafé - Onboarding Checklist - Approval & Status Transitions

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As an Implementation team member, I want to approve a district's completed onboarding checklist so that approved responses can be used to configure SchoolCafé.

## Notes

* Approval is separate from submission and review; only authorized Implementation users approve.
* Approval makes responses available for automated/manual configuration, which is handled in separate fulfillment stories.
* Checklist approval does not mean Implementation is complete or the district is ready to go live.

## Checklist Workflow

**Draft → Pending Review → Approved**

**Pending Review → Returned for Correction → Pending Review** (after district corrections and resubmission)

* District submits Draft to Pending Review.
* Implementation approves Pending Review to Approved, or returns it for correction.
* District corrects and resubmits Returned for Correction to Pending Review.
* Approved is the handoff to configuration work, not onboarding completion.

## Business Requirements

### Approval

* Provide **Approve** for Pending Review checklists.
* Allow review of submitted responses before approval.
* Set status to Approved and record approving user/date-time.
* Preserve approved responses for configuration processing.
* Prevent district edits after approval.

### Checklist Statuses

* **Draft:** Initial checklist not submitted.
* **Pending Review:** Submitted, awaiting Implementation review.
* **Returned for Correction:** Returned to district for updates.
* **Approved:** Reviewed and approved by Implementation.
* Enforce valid UI/API transitions.
* Do not approve directly from Draft or Returned for Correction.
* Prevent workflow actions when parent configuration is Closed or Cancelled.

### Audit History

* Record approvals and status changes using existing audit framework.

### Security

* Use the existing **Onboarding** Resource Catalog permissions.
* Approval is restricted to **Customer Support** role users with **Edit** permission; View is required to access and review the checklist.
* District users may view their own district's checklist with View and edit when permitted with Edit, but cannot approve it.
* Enforce role, permission, and district restrictions in the UI and APIs.



---

### NXT-78524 - SchoolCafé - Onboarding Checklist - System Settings Configuration

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want approved onboarding responses to update the applicable SchoolCafé System Settings so that district configuration can be completed consistently without manually reentering information.

## Notes

* Applies to approved checklist questions mapped to System Settings in the Onboarding Configuration Foundation.
* Reuse existing SchoolCafé System Settings APIs, validation, and configuration patterns; do not rebuild existing configuration screens.
* Only approved responses may be applied.

## Configuration Trigger

* Configuration runs only when an authorized Customer Support user explicitly initiates it after checklist approval; approval alone does not apply settings.

## Business Requirements

### Configuration Processing

* Retrieve approved responses mapped to System Settings.
* When Customer Support initiates configuration, apply mapped values using existing APIs.
* Support multiple settings mapped from one question.
* Respect existing validation and dependencies.
* Do not modify unrelated settings.

### Status and Error Handling

* Track success or failure for each applicable settings.
* Display results and failures to Customer Support.
* Allow failed configurations to be retried without unnecessarily reapplying successful settings.
* Record configuration changes and processing results in audit history.
* Do not mark required configurations complete while failures remain.

### Security

* Restrict configuration execution to users in the Customer Support role with **Onboarding Edit** permission.
* District users may provide checklist responses but cannot execute configuration updates through onboarding.
* Enforce permissions in UI and APIs.



---

### NXT-78525 - SchoolCafé - Onboarding Checklist - Site Configuration

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want approved onboarding responses to update the applicable SchoolCafé Site Configuration so that district configuration can be completed consistently without manually reentering information.

## Notes

* Applies to approved checklist questions mapped to Site Configuration in the Onboarding Configuration Foundation.
* Reuse existing SchoolCafé Site Configuration APIs, validation, and configuration patterns; do not rebuild existing configuration screens.
* Only approved responses may be applied.

## Configuration Trigger

* Configuration runs only when an authorized Customer Support user explicitly initiates it after checklist approval; approval alone does not apply settings.

## Business Requirements

### Configuration Processing

* Retrieve approved responses mapped to Site Configuration.
* When Customer Support initiates configuration, apply mapped values using existing APIs.
* Identify applicable district sites; support individual and multiple-site selections. Preserve successful sites when another site fails.
* Respect existing validation and dependencies.
* Do not modify unrelated site settings.

### Status and Error Handling

* Track success or failure for each applicable site settings and site.
* Display results and failures to Customer Support. Track results per site and setting.
* Allow failed configurations to be retried without unnecessarily reapplying successful settings.
* Record configuration changes and processing results in audit history.
* Do not mark required configurations complete while failures remain.

### Security

* Restrict configuration execution to users in the Customer Support role with **Onboarding Edit** permission.
* District users may provide checklist responses but cannot execute configuration updates through onboarding.
* Enforce permissions in UI and APIs.



---

### NXT-78526 - SchoolCafé - Onboarding Checklist - FamilyHub Configuration

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want approved onboarding responses to update the applicable SchoolCafé FamilyHub so that district configuration can be completed consistently without manually reentering information.

## Notes

* Applies to approved checklist questions mapped to FamilyHub in the Onboarding Configuration Foundation.
* Reuse existing SchoolCafé FamilyHub APIs, validation, and configuration patterns; do not rebuild existing configuration screens.
* Only approved responses may be applied.

## Configuration Trigger

* Configuration runs only when an authorized Customer Support user explicitly initiates it after checklist approval; approval alone does not apply settings.

## Business Requirements

### Configuration Processing

* Retrieve approved responses mapped to FamilyHub.
* When Customer Support initiates configuration, apply mapped values using existing APIs.
* Support multiple related values where defined.
* Respect existing validation and dependencies.
* Do not modify unrelated FamilyHub settings.

### Status and Error Handling

* Track success or failure for each applicable FamilyHub settings.
* Display results and failures to Customer Support.
* Allow failed configurations to be retried without unnecessarily reapplying successful settings.
* Record configuration changes and processing results in audit history.
* Do not mark required configurations complete while failures remain.

### Security

* Restrict configuration execution to users in the Customer Support role with **Onboarding Edit** permission.
* District users may provide checklist responses but cannot execute configuration updates through onboarding.
* Enforce permissions in UI and APIs.



---

### NXT-78527 - SchoolCafé - Onboarding Checklist - Program & Other Configuration

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want approved onboarding responses to configure applicable Program and other SchoolCafé settings so that remaining district configuration can be completed without manually reentering information.

## Notes

* Covers approved responses mapped to Program Configuration and other supported settings not included in System Settings, Site Configuration, or FamilyHub stories.
* Use mappings and rules defined in the Onboarding Configuration Foundation.
* Reuse existing SchoolCafé APIs and validation.
* Configuration is initiated by Customer Support after checklist approval.

## Business Requirements

### Configuration Processing

* Retrieve approved responses mapped to Program Configuration and other supported settings.
* Apply mapped values through existing SchoolCafé APIs.
* Support settings requiring multiple values or related configuration records.
* Respect existing validation rules and dependencies.
* Do not modify unrelated settings.
* Use the shared metadata-driven framework rather than question-specific processing.

### Status and Error Handling

* Track successful and failed configuration updates.
* Display results to Customer Support, identifying settings requiring attention.
* Allow failed configurations to be retried without unnecessarily reapplying successful settings.
* Record configuration activity and results in audit history.
* Do not mark required settings complete while failures remain.

### Security

* Restrict configuration execution to Customer Support users with Onboarding Edit permission.
* District users may provide responses but cannot execute configuration updates.



---

### NXT-78528 - SchoolCafé - Onboarding Checklist - Manual Configuration & Completion

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want to track and complete onboarding configuration tasks that require manual action so that all required settings are verified before implementation is marked complete.

## Notes

* Some onboarding questions cannot be fulfilled through an API and require configuration in existing SchoolCafé screens.
* The foundation identifies manual fulfillment through question metadata.
* Receiving an answer does not mean the related configuration has been completed.
* Completing checklist configuration does not automatically mark the district live or close the overall onboarding project.

## Business Requirements

### Manual Configuration

* Identify approved checklist responses requiring manual configuration.
* Display applicable question, response, instructions, and configuration destination.
* Provide a link to the existing SchoolCafé configuration screen where applicable.
* Allow Customer Support to mark individual manual tasks complete.
* Record the completing user and date/time.
* Allow Customer Support to identify tasks still requiring attention.

### Completion Tracking

* Show completion status for automated and manual configuration tasks.
* Distinguish Pending, Completed, and Failed configuration work.
* Do not treat a submitted or approved response as completed configuration.
* Prevent checklist configuration from being marked complete while required tasks remain incomplete or failed.
* Make configuration completion status available to overall onboarding management workflow.
* Preserve configuration completion history.

### Security

* Restrict manual task completion and configuration status updates to Customer Support users with Onboarding Edit permission.
* District users may view checklist responses but cannot mark implementation tasks complete.



---

### NXT-78529 - SchoolCafé - Onboarding Checklist - View Audit History

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78514

#### Description

As a Customer Support user, I want to view the history of a district's onboarding checklist so that I can see when responses, approvals, and configuration activities occurred.

## Notes

* Follow existing License Management Audit History drawer pattern.
* Reuse audit framework established in Onboarding Configuration Foundation.
* This story provides the history viewer; individual checklist stories record their events.

## Business Requirements

* Provide a View Audit History action for the onboarding checklist.
* Open an audit history drawer using existing License Management design pattern.
* Display relevant checklist events, including responses, submissions, returns for correction, approvals, configuration results, and manual task completion.
* Show user, date/time, action, and relevant change details.
* Display history chronologically and retain records after onboarding completion or closure.
* Restrict access to Customer Support users with Onboarding View permission.



---

## Epic NXT-78515

### NXT-78515 - SchoolCafé - Onboarding Management & Reporting

- Type: Epic | Status: New
- Links:
  - relates to NXT-78495 (SchoolCafé - Onboarding Configuration)
  - relates to NXT-78514 (SchoolCafé - Onboarding Checklist)
  - relates to NXT-73537 (SchoolCafé - Data Exchange Onboarding)
  - implements CDR2526-92 (SC - District Onboarding Tool (Intake & Setup))

#### Description

As an Implementation manager, I want visibility into onboarding progress across districts so that I can identify delays, monitor workloads, and report on implementation performance.

## Overview

Provide a centralized view of SchoolCafé onboarding across districts, combining checklist and Data Exchange milestones into actionable management visibility.

## Key Features

* Cross-district onboarding management dashboard.
* Status and progress by district, Lead Implementer, and phase.
* Visibility into pending reviews, incomplete configuration, and stalled work.
* Onboarding metrics and reporting, including completion and cycle time.
* Filtering and drill-through to onboarding records.

## Scope

* Management dashboard using onboarding configuration, checklist, and Data Exchange statuses.
* Operational metrics and reporting for Implementation leadership.
* Reuse existing SchoolCafé reporting patterns.
* Respect access controls and historical records.

## Out of Scope

* Editing individual configurations or checklist answers.
* Rebuilding checklist or Data Exchange workflows.
* Replacing Wrike.
* Advanced predictive analytics.

## Expected Outcome

Implementation leadership can monitor onboarding health, prioritize attention, and measure progress without manually consolidating status across districts.

---

### NXT-78534 - SchoolCafé - Onboarding Management - Dashboard

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78515

#### Description

As a Customer Support user, I want to manage and monitor district onboarding from a centralized dashboard so that I can identify outstanding work and track implementations through completion.

## Notes

* Consolidate information from Onboarding Configuration, Checklist, and Data Exchange.
* Reuse existing SchoolCafé layout and Tailwind grid patterns.
* This screen provides overall implementation visibility and management, rather than duplicating individual configuration screens.
* Onboarding completion is separate from the district's go-live date.

## Business Requirements

### Dashboard

* Display district onboarding records in a searchable, sortable, paginated grid.
* Include District, Lead Implementer, Overall Status, Checklist Status, Configuration Status, Data Exchange Status, and Last Updated.
* Provide filters for overall status and Lead Implementer.
* Identify onboarding records with incomplete or failed activities.
* Allow Customer Support to open associated Onboarding Configuration, Checklist, and Data Exchange screens.
* Include completed, closed, and cancelled records in historical views.

### Overall Status & Completion

* Consolidate checklist, configuration, and Data Exchange progress into overall onboarding record.
* Distinguish between Approved Checklist, Completed Configuration, and Verified Data Exchange.
* Allow Customer Support to mark onboarding Completed only when all required work is finished.
* Provide a Close action for completed onboarding records.
* Record completion and closure user/date-time.
* Preserve history and prevent changes to closed or cancelled records.
* Do not automatically treat onboarding completion as district go-live.

### Security

* Restrict dashboard access to Customer Support users with Onboarding View permission.
* Require Onboarding Edit permission for completion and closure actions.
* Enforce permissions in UI and APIs.



---

### NXT-78535 - SchoolCafé - Onboarding Management - Metrics & Reporting

- Type: Story | Status: Story Refinement/Efforting | Parent: NXT-78515

#### Description

As a Customer Support user, I want to view onboarding metrics and reports so that I can monitor implementation workload, identify delays, and evaluate onboarding performance.

## Notes

* Use onboarding records and statuses established in preceding epics.
* Reuse existing SchoolCafé reporting and dashboard patterns.
* This is an operational overview, not a new analytics or reporting framework.

## Business Requirements

### Onboarding Metrics

* Display summary metrics for total onboarding records, active implementations, completed implementations, and cancelled implementations.
* Show onboarding counts by status.
* Identify implementations with incomplete or failed configuration and Data Exchange activities.
* Provide visibility into onboarding workload by Lead Implementer.
* Include completion duration for completed implementations, based on recorded onboarding dates.

### Filtering & Reporting

* Allow filtering by date range, status, and Lead Implementer.
* Apply filters consistently to metrics and report results.
* Provide a detailed report of district onboarding records with key dates, statuses, and responsible Lead Implementer.
* Support exporting report results using existing SchoolCafé export patterns.
* Preserve access to historical onboarding records for reporting.

### Security

* Restrict metrics and reporting access to Customer Support users with Onboarding View permission.
* Enforce same access restrictions for report exports and APIs.



---

