# Onboarding (demo): Prototype Spec

Distilled from `source/` + product-owner decisions (`feature-notes.md`) + `discovery.md`. Where this file and a source doc differ, this file wins (differences are listed in section 11). Written 2026-12-01.

## 1. What this is
A demo-only prototype of the SchoolCafé District Onboarding tool (4 epics, 22 stories; NXT-78495, NXT-78514, NXT-73537, NXT-78515), hosted from the Settings Hub card "Demo – Onboarding" at `/settings/onboarding-demo`. Developers will re-implement it in production, so code is clear, source-traceable and has its rules in pure TypeScript. All writes are simulated; nothing calls a real API. Onboarding is not go-live, and it does not touch the existing production "Customer Onboarding", Wrike or the real Data Exchange.

## 2. Roles and personas (simulated)
- `customer_support` (View/Add/Edit/Delete), `technical_support` = superset of customer support. Both are "internal".
- District personas (own district only): **District Director** and **SchoolCafé Administrator** (View + Edit by default); **District view-only** (View).
- A persona switcher ("Viewing as") persists the choice. All checks live in `domain/access.ts`; each is named after the story rule it implements, so production can wire real auth to the same call sites.
- Internal screens/actions: internal role AND the permission. Delete = Cancel. Districts never see the internal list, internal instructions, codes or mappings.

## 3. Screens (≈12)
1. **Onboarding list** (merges UI-01 + UI-14). Columns: District, Lead Implementer, Modules (count + tooltip), Overall Status, Checklist, Configuration, Data Exchange, Due, Last Updated. Search district; filters: status, Lead Implementer; sort; paging (`ReportPaging`); **preset views**: *All open*, *In progress*, *Needs attention*, *Awaiting review*, *Completed*, *Cancelled / Closed*. Header: Add New, Question Settings, Reports link. Row menu with disabled-with-reason actions: View Details, Edit, Open Checklist/Review, Open Fulfillment, Open Data Exchange, Audit History, Complete, Close, Cancel.
2. **Add / Edit** (drawer): District (search; locked on edit), Lead Implementer, Modules, **Customer due date** (required), license warnings (non-blocking), duplicate-open-record block, impact summary on edit, discard confirmation.
3. **View Details** (drawer, read-only, pure HTML summary): record, modules, dates, license warnings, what is configured so far; Export PDF.
4. **Cancel** dialog (reason required).
5. **Question Settings** (UI-06, deviation from Jira): per-question customer help text and internal instructions as shared overrides; customer/internal previews; audited.
6. **Onboarding Checklist** (one page for the district and for Customer Support): module sections, status filter chips, per-answer status, Submit / Submit & approve / Approve / Return / Apply per row and in bulk, internal instructions attached under their question (internal users only), progress.
7. *(merged into the checklist page: review is per answer, so there is no separate review page)*
8. **Fulfillment** (tabs: Automated, Manual): Apply Configuration; per-operation results; retry failed only; manual tasks; Complete Configuration.
9. **Data Exchange onboarding** (mock data): requirement grid, configuration and verification statuses, associate/open, phase completion.
10. **Import Verification**: evidence, Verify, re-verification.
11. **Metrics & Reporting**: filters, summary, workload, duration, detail report, CSV export of all filtered rows.
12. **Audit History** drawer (shared).
13. **Workload** ("what do I have to do"): pick an implementer; per district, answers waiting for their review, answers waiting on the customer (to contact), settings to apply or fix, manual tasks and open imports, each linking to where the work happens.

## 4. Lifecycle and statuses
- **Record:** Draft → Active → Completed → Closed; Cancelled from Draft/Active only. Draft→Active when the district first saves checklist answers or submits. One non-closed, non-cancelled record per district. Edit/Cancel only Draft/Active. Closed/Cancelled are read-only history.
- **Review is per question, not per checklist** (product owner decision, 2026-12-01). Each answer has its own status: Not Answered → Draft → Pending Review → Approved, or Pending Review → Returned for Correction → Pending Review. The district answers, and so can Customer Support on the district's behalf (often on a phone call; "Submit & approve" sends Support's own entries straight through). A reviewer approves or returns answers one at a time or in bulk. Submitted and approved answers are locked. Parent Closed/Cancelled blocks all actions.
- **The checklist as a whole is only Not Started / In Progress / Completed** (Completed = every answer approved). Counts per answer state are shown alongside it.
- **Approval and Apply are separate, per answer.** Approving an answer locks it and queues its setting or manual task; Customer Support then applies it (one, several, or all) from the checklist or the Fulfillment page. Settings that depend on two answers (for example the POS variance control and its amount) are queued only when both are approved.
- **Fulfillment operations and manual tasks:** Pending / Completed / Failed. **Configuration phase** = Not Started → In Progress → Complete (Complete only when every applicable automated and manual item is Completed; mark with *Complete Configuration*).
- **Data Exchange (original statuses):** configuration Pending / In Progress / Configured; verification Not Verified / Verified. Created or enabled is not Configured; Verified needs successful run evidence; a configuration change after verification (revision counter) or a later failed run makes it Not Verified again. Phase completes only when all required items are Configured and Verified.
- **Overall Completed** only when checklist Approved, configuration Complete and Data Exchange Complete (phases with no applicable work are Not Applicable and excluded from the gate). Then **Close**. Neither implies go-live.
- **Needs attention** = open record past its customer due date while any answer is still missing, in draft or returned, OR no activity for 14 days (secondary), OR any Failed operation / failed verification.

## 5. Question engine (pure TS, `domain/`)
- Definitions: `data/questions.json` (45) + `data/mappingDecisions.json` (module membership, resolved mode/destination, writeKey, what-we-did). Customer help and internal instructions can be overridden per question (Question Settings).
- Applicable questions = union of selected modules' questions, de-duplicated by stable ID, in JSON order.
- `showWhen` (`equals`, `contains`) re-evaluated on every change. Hidden answers are retained but excluded from validation, progress and fulfillment. "Proposed" conditions are honored.
- `required`/defaults are null in the JSON: prototype convention = every visible question is required unless it is informational-optional (EL-10 free text is optional). Marked as a prototype convention, not a business rule.
- Distinct values: `false`, `0`, `''`/unanswered, and "Unlimited" are all different.
- Module change after checklist exists: added modules add questions; removed modules *retire* items (kept with responses); re-added modules restore them; shared questions stay active while any module needs them.

## 6. Fulfillment
- Planner turns the approved snapshot into operations: one per resolved write; `writeKey` groups are coalesced (MAXAMTRC, BABECL, four charge-limit keys); `applyWhen: yes` only on Yes; hidden/informational/control produce nothing; unmapped-by-design items produce manual tasks.
- Four adapters (System Settings, Site, FamilyHub, Program & Other) build the payload and return a mock response. A demo control forces failures for chosen operations; Retry reruns only Failed. Operations are per site where `scope` = allSites.
- The FamilyHub go-live payments date (GO-02) is a flagged stub.

## 7. Audit
One event model and one viewer. Event: id, recordId, scope (Configuration / Checklist / Fulfillment / Data Exchange / Overall), action, actor, timestamp, summary, optional before/after. Covers create, edit, cancel, help-text edits, submit, return, approve, apply attempts/results/retries, manual completion, import config/verify, phase completion, complete, close, mock notifications.

## 8. Mock notifications
Creating a record, returning a checklist, and approving log a mock "email sent to …" audit event and show a toast. Nothing is sent.

## 9. Persistence
`zustand/persist` under one versioned key; a version bump resets cleanly. Seed data: ~60 districts and 59 records (7 named scenario records plus a deterministic bulk set: about 28 in flight across every step, 26 completed or closed, 5 cancelled), 6 implementers, modules with licenses. Deterministic, so the demo looks the same every time.

## 10. Out of scope
Real APIs/auth/Supabase/AI; production Data Exchange (cloning, import engine); Wrike; go-live; training/user/site/menu/allergen tracking; the "Copy from state" helper for case formats.

## 11. Deviations from the source documents
| Source says | Prototype does | Why |
|---|---|---|
| Two screens (UI-01 Configuration, UI-14 Dashboard) | One list with preset views | Product owner decision |
| UI-06 Question Settings not in Jira; BRD excludes a question-maintenance UI | Built | Product owner: intentional, Jira regenerated later |
| No due date anywhere | Customer due date on Add/Edit; drives Needs Attention | Product owner request |
| Draft→Active undefined | First district save or submission | UI spec proposal, accepted |
| UI-08/09 and UI-10/11 separate | One review page, one tabbed Fulfillment page | Product owner decision |
| Charge-limit questions TBD | Charge Limits page, district defaults | SME screenshot |
| JSON "reviewNeeded" flags | Replaced by confidence + plain-language note in `mapping-review.md` | Product owner: flags were over-cautious; SME will review |
| Notifications unspecified | Mock email events | Product owner accepted default |
