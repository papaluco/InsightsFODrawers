# Jira change log: Onboarding epics and stories

Applied to Jira on 2026-12-02 (site primeroedgenext, project NXT). Each story's **Description** and **Acceptance Criteria** fields were edited in place, keeping the existing structure, headings and AC style. Original text: the Description of every story is in `../source/epic-and-stories.md` (an export from before this change); the original Acceptance Criteria of NXT-78523 is in `NXT-78523.md`, and Jira's own history keeps the rest.

Cross-cutting decisions behind the changes (see also `../feature-notes.md`):
- **A.** Review and approval are per answer, not per checklist; the checklist is only Not Started / In Progress / Completed.
- **B.** Customer Support can answer on the district's behalf ("Submit & approve" shortcut).
- **C.** Approve and Apply are separate, per-answer steps.
- **D.** One Onboarding list replaces the Management Screen and Dashboard.
- **E.** Customer due date (new, required, default same day next month); "Needs attention" is a separate rule.
- **F.** No Configuration status column; Overall, Checklist and Data Exchange only.
- **G.** Data Exchange: no "associate configuration"; Configured = saved (cloned or manual); "Ran successfully" is derived; types are File / API / Export.

## Epic NXT-78495: Onboarding Configuration
| Story | Change |
|---|---|
| Epic | Single Onboarding list with preset views; customer due date; Question Settings added; "question-maintenance UI" exclusion narrowed. |
| 78498 Foundation | Data model: customer due date, per-answer status and who/when, derived checklist status; Draft becomes Active on first save/submit; internal instructions and per-question overrides; audit scope. AC1, AC8 reworded; new AC9 (answer status), AC10 (Draft to Active), AC11 (overrides). |
| 78504 Management Screen | Now the single Onboarding list: columns, header buttons (Add New, Workload, Reports, Settings), collapsible filters, preset views, Needs attention definition, row actions with icons and disabled-with-reason. AC rewritten; new AC10 (preset views), AC11 (Needs attention). |
| 78506 Add New | Customer due date (required, default same day next month); Cancel left / Save right; mock-able notification that the checklist is ready (delivery details to be confirmed). AC1, AC2, AC5, AC9, AC10 reworded; new AC11. |
| 78509 View Details | Due date, checklist and Data Exchange status (no configuration status), Progress section, icon buttons. New AC9. |
| 78510 Edit | Due date editable and audited; re-review flag after module change. New AC13, AC14. |
| 78512 Cancel | No change. |
| 78513 Audit History | Event scope; readable before/after; due date changes. New AC5. |
| **NXT-79558 (new)** | Question Settings: per-question customer help text and internal instructions overrides, preview, audit. |

## Epic NXT-78514: Onboarding Checklist
| Story | Change |
|---|---|
| Epic | Per-answer review and apply; Customer Support can answer on behalf; checklist status is derived. |
| 78521 Questions & Submission | Per-answer submit; Submit all answered; status per answer and status filter; internal instructions icon (staff only); Customer Support on behalf. AC1, AC3 to AC6 reworded; new AC8 (on behalf), AC9 (internal instructions), AC10 (filter). |
| 78522 Review & Return | Return per answer, individually or in bulk. AC1 to AC4 reworded; new AC6. |
| 78523 Approval & Status Transitions | Rewritten around per-answer statuses; Submit & approve; approval vs apply; checklist roll-up. AC1 to AC4, AC6 reworded; new AC7 to AC11. (Original AC in `NXT-78523.md`.) |
| 78524 System Settings | Apply per answer or in bulk; dependent answers queued only when all approved; per-answer apply state. AC1, AC5 reworded; new AC6, AC7. |
| 78525 Site, 78526 FamilyHub, 78527 Program & Other | Same per-answer apply wording. AC1 (and AC5 where present) reworded; new AC6 (per-answer apply). |
| 78528 Manual Configuration | One Fulfillment screen (Automated / Manual views); configuration completion is an explicit action, not a list column, and needs every answer approved. AC1, AC4 reworded. |
| 78529 Audit History | Per-answer events, emails to the customer, readable before/after. New AC5. |

## Epic NXT-73537: Data Exchange Onboarding
| Story | Change |
|---|---|
| Epic | Types File / API / Export; configured vs ran successfully vs verified. |
| 78530 Configuration | "Associate configurations with the onboarding record" removed. Statuses Pending / Configured (saved, cloned or manual). Open the import in the existing Data Exchange screen by selecting its name. AC1, AC3 reworded. |
| 78531 Tracking & Status | Columns and summary; Ran successfully; Verify action; search and filter. New AC6, AC7. |
| 78532 Verification & Completion | Stale verification reasons. New AC6. |
| 78533 Audit History | No change. |
| 73535, 78274, 78275 (cloning) | Not touched (worked by another team). |

## Epic NXT-78515: Onboarding Management & Reporting
| Story | Change |
|---|---|
| Epic | Single list, Workload, Email the customer. |
| 78534 Dashboard | Delivered as the Onboarding list (78504); no Configuration column; completion definition; Needs attention. New AC7. |
| 78535 Metrics & Reporting | KPI cards, grid with search/sort/column picker/download of all filtered rows, Completed / Target Date, duration for open records, Breakdowns (Pipeline, Workload, Data Exchange imports, Time to milestones). AC4 reworded; new AC6 to AC8. |
| **NXT-79559 (new)** | Workload per Lead Implementer. |
| **NXT-79560 (new)** | Email the customer (reuses the Send Message modal). |

## Notes on the new stories
- Created with the same required fields as the existing onboarding stories (Product Owner, Release 10.X, Module System, UX Design Required Yes, component Platform - System, fix version 2027Q1 (R10)). They are assigned to the Product Owner and have status New, unlike the existing stories (unassigned, Story Refinement/Efforting).
