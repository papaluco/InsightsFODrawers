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
1. **Onboarding list** (merges UI-01 + UI-14). Columns: District, Lead Implementer, Modules (count + tooltip), Overall Status, Checklist (status plus approved / to review counts), Data Exchange, Due, Last Updated. There is no Configuration status column. Search district; filters: status, Lead Implementer (collapsible card); sort; paging; **preset views**: *All open*, *In progress*, *Needs attention*, *Awaiting review*, *Completed*, *Closed / Cancelled*, *All records*. Header: Workload, Reports, Settings (Question Settings), Add New. Row actions (house convention, SME review 2026-12-09): **Edit** and **View Details** icons before the ellipsis (hover label; disabled Edit shows its reason), then a menu with disabled-with-reason actions: Open Checklist/Review, Open Fulfillment, Open Data Exchange, Audit History, Complete, Close, Cancel. The **Checklist** and **Data Exchange** status pills are clickable and open those screens (not when Data Exchange is Not Applicable); Overall Status is not clickable.
2. **Add / Edit** (drawer): District (search; locked on edit; Add lists only districts that can be onboarded, see §4), Lead Implementer, Modules (all checked by default on Add), **Customer due date** (required; pre-filled with the same day next month; Cancel on the left, Save on the right), license warnings (non-blocking), duplicate block kept only as a safety net for simultaneous creation, impact summary on edit, discard confirmation.
3. **View Details** (drawer, read-only, pure HTML summary): record, modules, dates, license warnings, what is configured so far; Export PDF.
4. **Cancel** dialog (reason required).
5. **Question Settings** (UI-06, deviation from Jira): per-question customer help text and internal instructions as shared overrides; customer/internal previews; audited.
6. **Onboarding Checklist** (one page for the district and for Customer Support): module sections, status filter chips, per-answer status, Submit / Submit & approve / Approve / Return / Apply per row and in bulk, an internal-instructions info icon at the end of each question that opens a modal (internal users only), progress. An approved answer shows where its settings stand (Approved: apply pending, Apply failed, Approved: manual task pending, Applied).
7. *(merged into the checklist page: review is per answer, so there is no separate review page)*
8. **Fulfillment** (tabs: Automated, Manual): Apply Configuration; per-operation results; retry failed only; manual tasks; Complete Configuration.
9. **Data Exchange onboarding** (mock data): Required / Configured / Verified summary, collapsible filter card (search, type, status), requirement grid with Import (name opens the existing Data Exchange screen, simulated), Type (File / API / Export), Configuration (Pending / Configured), Ran successfully (Yes / No) and a Verify action; phase completion. There is no "associate a configuration" step.
10. **Import Verification**: evidence, Mark Verified, re-verification, demo controls (simulate save, successful run, failed run).
11. **Metrics & Reporting**: filters, summary, workload, duration, detail report, CSV export of all filtered rows.
12. **Audit History** drawer (shared).
13. **Workload** ("what do I have to do"): pick an implementer; per district, answers waiting for their review, answers waiting on the customer, settings to apply or fix, manual tasks and open imports, each linking to where the work happens. An **Email** action per district opens the Reports-style Send Message modal (UI only: recorded in audit history, nothing sent).

## 4. Lifecycle and statuses
- **Record:** Draft → Active → Completed → Closed; Cancelled from Draft/Active only. Draft→Active when the district first saves checklist answers or submits. **One onboarding per district** (SME review, 2026-12-09): a district can be onboarded only if it is not a demo district (*Is demo district* = No), its *Implementation complete* field is No (implemented districts are excluded even with no record), and it has no onboarding other than Cancelled ones; Completed and Closed keep it out. **Complete Onboarding** asks whether to also mark the district Implementation complete (checkbox, unchecked by default; simulated district write, audited); it is never set automatically (product owner, 2026-12-09). Edit/Cancel only Draft/Active. Closed/Cancelled are read-only history.
- **Review is per question, not per checklist** (product owner decision, 2026-12-01). Each answer has its own status: Not Answered → Draft → Pending Review → Approved, or Pending Review → Returned for Correction → Pending Review. The district answers, and so can Customer Support on the district's behalf (often on a phone call; "Submit & approve" sends Support's own entries straight through). A reviewer approves or returns answers one at a time or in bulk. Submitted and approved answers are locked. Parent Closed/Cancelled blocks all actions.
- **The checklist as a whole is only Not Started / In Progress / Completed** (Completed = every answer approved). Counts per answer state are shown alongside it.
- **Approval and Apply are separate, per answer.** Approving an answer locks it and queues its setting or manual task; Customer Support then applies it (one, several, or all) from the checklist or the Fulfillment page. Settings that depend on two answers (for example the POS variance control and its amount) are queued only when both are approved.
- **Help requests** (SME review, 2026-12-09): a per-question flag beside the answer status (`ChecklistItem.help`): note (optional), requester, optional email to the Lead Implementer, and on resolution an optional reply shown to the district. Allowed on any non-approved question by whoever can answer; resolved by Customer Support with Edit; closed automatically when that answer is submitted. Help-requested questions are excluded from "waiting on the customer" and from the past-due rule.
- **Fulfillment operations and manual tasks:** Pending / Completed / Failed. **Configuration phase** = Not Started → In Progress → Complete (Complete only when every applicable automated and manual item is Completed and every answer is approved; mark with *Complete Configuration*). It is an internal gate for overall completion and is **not** shown as a status column.
- **Data Exchange:** configuration Pending / Configured (the original vocabulary also has In Progress, which the prototype no longer produces); a separate Ran successfully (Yes / No, any successful run); verification Not Verified / Verified. Created, cloned or enabled is not Configured; Configured means saved, whether cloned or built by hand; Verified needs successful run evidence; a configuration change after verification (revision counter) or a later failed run makes it Not Verified again. Phase completes only when all required items are Configured and Verified.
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
Creating a record, returning an answer, and approving log a mock "email sent to …" audit event and show a toast. The Workload Email modal does the same. Nothing is sent.

## 9. Persistence
`zustand/persist` under one versioned key; a version bump resets cleanly. Seed data: ~60 districts and 59 records (7 named scenario records plus a deterministic bulk set: about 28 in flight across every step, 26 completed or closed, 5 cancelled), 6 implementers, modules with licenses. Deterministic, so the demo looks the same every time. Saved-data version 3 (a bump resets browser data). The Add form's customer due date defaults to the same day next month.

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
| Checklist statuses Draft / Pending Review / Returned / Approved on the whole checklist | Those are per-answer statuses; checklist is Not Started / In Progress / Completed | Product owner decision, 2026-12-01 |
| Only the district answers | Customer Support can answer on the district's behalf | Product owner decision |
| Approve makes responses available; one step | Approve and Apply are separate per-answer steps | Product owner decision |
| Configuration status column on list and report | Removed; Overall, Checklist and Data Exchange only | Product owner, 2026-12-02 |
| Data Exchange: associate configurations to the record | Removed; Configured = saved; Ran successfully derived; File / API / Export; mock imports reduced | Product owner, 2026-12-02 |
| Due date: none | Customer due date, default same day next month; Needs attention (due date past, or 14 days idle) is a separate rule | Product owner, 2026-12-02 |
| One open record per district; a new one is allowed after Closed or Cancelled; Add lists every district | One onboarding per district (only Cancelled frees it); districts flagged Implementation complete or demo excluded; Complete can optionally mark the district Implementation complete; Add lists only available districts; all modules checked by default | SME review, 2026-12-09 |
| Workload, Email the customer: none | Built (new stories NXT-79559, NXT-79560) | Product owner |
