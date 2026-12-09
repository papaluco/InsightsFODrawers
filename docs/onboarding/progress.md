# Onboarding (demo): Progress log

Read this first after any interruption. Last updated 2026-12-09 after the SME review changes (see the 2026-12-09 entries at the end). Committed and pushed to main; Jira updated (see `jira-changes/CHANGE-LOG.md`).

## Status: all 8 phases built and verified

| Phase | Status | Notes |
|---|---|---|
| 0 Foundation | Done | Types, question loader, access/personas, audit model, persisted store, seed data, page shell, route, Settings Hub card, persona switcher |
| 1 Configuration | Done | One merged list with preset views, Add/Edit drawer (due date, license warnings, duplicate block, impact summary, discard confirm), View Details (+PDF), Cancel, shared Audit drawer |
| 2 Checklist | Done | Metadata-driven renderer for all 13 input kinds, conditional branches, site groups, save/submit/resubmit, progress |
| 3 Review | Done | Same page in review mode: internal instructions, Return for Correction, Approve (snapshot), mock notification events |
| 4 Fulfillment | Done | Planner (shared writes coalesced), four simulated adapters, Apply, targeted Retry, per-site operations, manual tasks, Complete Configuration, demo "fail next" control |
| 5 Data Exchange | Done | Mock requirements, associate/configure/run/verify, stale verification, phase completion |
| 6 Completion + Reporting | Done | Complete/Close from the list with blocker reasons; Metrics & Reporting with filters, tiles, workload, duration, detail table, CSV of all filtered rows |
| 7 Question Settings + polish | Done | Help/instruction overrides with previews and audit; empty/error/read-only states |

## How it was verified
- **Unit tests (plain TypeScript):** 52 tests in `src/features/onboarding/domain/` (question engine, lifecycle, fulfillment, Data Exchange rules, access, list/preset logic, metrics).
- **Render smoke test:** `src/features/onboarding/smoke.test.ts` renders every screen as every one of the 6 personas (12 tests) and checks district users never see internal content. Total new tests: 64. Full repo: 34 files, 646 tests, all passing.
- **Typecheck:** 93 `error TS` before and after (all pre-existing); **0 in new or touched files.**
- **ESLint on new and touched files:** 0 errors, 0 warnings. (Whole repo baseline unchanged: 130 problems, all pre-existing.)
- **`vite build`:** succeeds.
- **Real browser (headless Chrome, scripted):** 15/15 steps (Add, validation, non-blocking license warning, duplicate-record block, Details, partial-failure retry, persona switch, district submit validation, internal content hidden from districts, Reports, Question Settings, Cancel needs a reason) and 6/6 steps (approve, apply, manual tasks, Data Exchange verify, Complete blocked with reason then allowed, Close, read-only closed record). **No console errors.** Scripts: `docs/onboarding/tools/`.

## Existing files touched (2, additive only)
- `src/pages/SettingPage.tsx`: one "Demo – Onboarding" card + one icon import.
- `src/components/Common/RoutesProvider.tsx`: one import + one route (`settings/onboarding-demo/*`).
- `CLAUDE.md` was already modified before this work (Onboarding pointer, from the earlier chat).

## Not verified / known limitations (be honest)
- **PDF export and the report grid's CSV download were not exercised in a browser** (headless run cannot observe downloads). Both are wired; please click each once. (The Reports page no longer has its own Export CSV button; the download is in the grid, as in the Usage screens.)
- **No unsaved-changes prompt** when navigating away from a half-edited checklist (there is an "Unsaved changes" indicator and Save progress).
- **Mapping is guesswork.** 9 low, 24 medium, 12 high confidence. See `mapping-review.md` for the SME walkthrough. Highest-risk: GO-01 code choice, POS-01 polarity (`ALLSCHMEAL_SERVING_IS_YES` in `domain/fulfillment.ts`), POS-03 attendance factor, POS-09/11 site-group destinations, POS-23 "No" writes nothing.
- **GO-02 (FamilyHub online payments date) is a flagged stub** returning mock success.
- FH-04 is deliberately listed under both FamilyHub and POS to exercise the shared-question rule (our assumption, noted in the mapping sheet).
- Due-date semantics use the defaults in `feature-notes.md` (unconfirmed).
- The server-render smoke test needs a test-only workaround for persona switches (React's server renderer reads zustand's initial state); the browser runs use live state.
- Chart styling on the Reports page is plain CSS bars (no `recharts`), by choice.
- The Reports detail table is a new generic `ui/DataGrid.tsx` modelled on the Usage `SchoolieFeedbackGrid` (there is no shared generic grid in the repo). The Onboarding list still uses its own table styled like the Reports directory; say if it should move onto the same grid.
- Customer-facing text and tooltips are plain English drafts, not reviewed copy.

## Review rounds (2026-12-01)
- **List page:** collapsible Filters card (Reports style), chips below it, table styled like the Reports directory, pinned Actions column, "Settings" gear button.
- **Reports page:** collapsible Filters, "Key Metrics" KPI section (incl. average completion), the detailed report grid (generic `ui/DataGrid.tsx`: download menu, column picker, search, sortable columns) directly under it, then a collapsible "Breakdowns" section with four cards: Pipeline (where open work is waiting), Workload (open and needs-attention per implementer), Data Exchange & settings health, and Time to milestones (average days from creation).
- **Seed data:** about 60 districts and 59 records (28 in flight across every pipeline step, 26 completed or closed, 5 cancelled), deterministic; bulk records drop the long simulated adapter responses to keep browser storage small.
- **Question Settings:** wider list with no inner scroll and a pinned editor, section chips with counts, fulfillment-type colors (automated blue, manual amber, informational gray, control purple), read-only definition as muted fields with "(Read-only)" in the title, collapsible sections, one inline live preview under the help text (the two preview cards were removed), and first-draft "Review:" / "flag for implementation review" text stripped from the internal instructions at load time (`cleanInstructions` in `domain/questions.ts`, tested). Follow-up: search above the section chips; the read-only definition is back on white and written as plain labelled text (`domain/labels.ts`: "A date", "Only when EL-06 is Yes", "Goes to: System Settings · ONLINEFRE | ONFRELAST") instead of form-like fields.
- **Action layout (house rules from review):** no pinned footers anywhere. Drawer buttons and the checklist action buttons sit at the end of the content, primary (purple) action first. Export, Audit History and Open Checklist/Fulfillment are faint icon-only buttons in the top right (same look as the Insights download icon; the details PDF uses the shared `ExportMenu`). One Back button per screen, returning to the Onboarding list; the Settings Hub link shows only on the list. Checklist page for Customer Support: titled "Checklist Review" only once there is something to review, otherwise "Onboarding Checklist" with a "Waiting on <district>" explanation and a colored status chip.
- **Per-answer review (biggest change, 2026-12-01):** the review workflow moved from the whole checklist to each answer (see spec §4). Customer Support can answer for the district. The checklist roll-up is Not Started / In Progress / Completed. Settings are queued per approved answer and can be applied per answer. New `domain/checklist.ts` (roll-up), `domain/workload.ts` and the **Workload** screen (header button on the list), a Progress section on View Details (answers approved, settings applied, manual tasks, imports), internal instructions attached to their question, Add/Edit drawer with Cancel on the left and Save on the right. The seed now has 5 records with answers in mixed review states. The persisted store version was bumped to 2 (old browser data resets cleanly).

## Jira alignment (2026-12-02)
Stories and epics were updated in Jira to match the build; three stories were created (NXT-79558 Question Settings, NXT-79559 Workload, NXT-79560 Email the Customer). See `jira-changes/CHANGE-LOG.md`. The `source/` exports were left as the pre-change originals, with a note at the top.

## What to review first (suggested order)
1. Open Settings Hub → **Demo – Onboarding** and try each persona in the "Viewing as" box (Customer Support, Tech Support, view-only, District Director, Administrator, district view-only).
2. As Customer Support: the preset views, Add New, row menu, View Details (+ Export PDF), Riverbend USD (Pending Review) review/approve, Oakmont ISD fulfillment (one failed operation to retry), Data Exchange, Reports (+ Export CSV), Question Settings.
3. As District Director: Lakeside ISD checklist (fresh Draft, all three modules).
4. `mapping-review.md` with the SME.
5. "Reset demo data" at the top of the page restores the starting records.

## Baseline (pre-existing; do not fix, do not add to)
Typecheck 93 `error TS`; ESLint 130 problems (117 errors, 13 warnings).

## Review round: report, breakdowns, email, internal instructions (2026-12-02)
- Report grid: "Completed / Target Date" (completion date, else the customer due date shown in italics with "(target)"); Duration is whole days since creation for open records.
- Breakdowns: five rows by default with Show more; "Data Exchange imports" card (not configured / configured / ran successfully, by import; Adult Import added to the mock requirements); milestone labels now "All answers submitted / approved".
- Workload: "Contact" became "Email", using the Reports "Send Message" layout (UI only; recorded in audit history, nothing sent). Phone-call logging was dropped.
- Checklist: internal instructions are an info icon at the end of the question that opens a modal; an approved answer shows "Approved: apply pending", "Apply failed", "Approved: manual task pending" or "Applied".

## Final review round (2026-12-02)
- Statuses: the Configuration status column was removed from the list, report and View Details. Columns are now Overall, Checklist (Not Started / In Progress / Completed) and Data Exchange. Settings progress still shows in View Details > Progress and on Fulfillment, and still gates completion.
- Checklist: removed the "view only" and "answer on behalf of the district" notices.
- Data Exchange screen restyled to match the other screens (collapsible Filters card, same table, clickable import name, Verify button). Associate/link-a-configuration removed everywhere. Type is File / API / Export. Mock imports reduced to Student, Adult, DC Direct Certification, DC SNAP, Payments Export. Saved-data version bumped to 3.
- List: fixed a double scrollbar (screen-reader text in the Modules column escaped the scroll area). Row menu actions have leading icons.

## SME review changes (2026-12-09)
- **Add New district list:** only districts that can be onboarded are listed (`availableDistricts` / `districtUnavailableReason` in `domain/lifecycle.ts`): no onboarding other than Cancelled, and the district's *Implementation complete* flag is No. A hint under the dropdown explains missing districts. The duplicate check stays in `createRecord` as a safety net. Mock catalog: new `implementationComplete` field; 20 new districts with no onboarding (8 available, 12 already live). With the seed, Add offers 15 districts.
- **Modules:** all checked by default on Add (Edit keeps the record's modules).
- Verified: 684 tests pass (2 new); typecheck 93 (baseline, 0 in onboarding); ESLint on onboarding files clean. No store version bump needed (the catalog is not persisted).
- **List row actions:** Edit and View Details are icons before the ellipsis (house convention) and left the menu; the menu keeps Open Checklist, Open Fulfillment, Open Data Exchange, Audit History, Complete, Close, Cancel. The Checklist and Data Exchange status pills open their screens (`StatusChip` takes an optional `onClick`). Overall Status stays plain (product owner: Fulfillment stays in the menu).
- **Browser click-through:** `clickthrough-config-checklist.mjs` updated (Add list rule, modules default, row icons, pill click): 16/16 pass, no console errors. `clickthrough-happy-path.mjs` fails from its Data Exchange step on: **pre-existing**, it still clicks the "Associate" button removed on 2026-12-02. Its closed-record check was updated for the row icons but cannot run until the Data Exchange step is rewritten.
- **Checklist layout:** the grace period question (EL-03) is one row with two labelled fields (Academic year, Grace period end date). Fixed a width bug: `inputCls` sets `w-full`, which overrode the intended `w-*` widths, so the grace-period fields, number/percentage, charge-limit amount and the "Viewing as" select all stretched; they now use `max-w-*`. Checklist dropdowns narrowed to `max-w-xs`. Dotted underline removed from the list's Modules count (hover still lists modules).
- **Row menu fix:** the menu renders into `<body>` (portal); the sticky Actions column was painting over it after the row icons widened the column.
- **Request change (was "Return"):** the reviewer's push-back button is renamed **Request change** (single and bulk) with an amber outline (`btnWarning`), because reviewers read the grey "Return" as Submit. Dialog: "Request a change", field "Message to the district". The internal status stays Returned for Correction; the district view is unchanged (product owner: fine as is). Approved answers still cannot be reopened (product owner: keep it simple).
- **District fields (real names from the product owner):** *Implementation complete* and *Is demo district* (Yes/No; prototype `implementationComplete`, `isDemoDistrict`). Add New also hides demo districts (4 mock demo districts added). **Complete Onboarding** has a checkbox "Also mark implementation complete for <district>" (unchecked each time); when ticked, a simulated district write is stored (`implementationMarked` in the store, merged over the catalog by `withImplementationFlags`) and audited as "District marked Implementation complete". Verified in the browser; config click-through 16/16, no console errors; 103 tests.
- **View Details polish:** Phases folded into Configuration (Checklist and Data Exchange status chips); modules on one comma-separated line in Configuration with license warnings under it; Configuration, Progress and Settings configured collapse from their header (`SectionCard` `collapseKey`, remembered in sessionStorage); standard date format; "Implementation completed" renamed "Onboarding completed". PDF follows the same layout. Verified in the browser.
- **Help requests (new):** Ask for help per question (optional note, optional email to the Lead Implementer, unchecked by default), Help requested box and filter chip, Resolve with optional reply (staff), auto-close on submit, Workload count, excluded from past due. Rules in `domain/lifecycle.ts` (`requestHelp`, `resolveHelp`), counts in `domain/checklist.ts`; access `canRequestHelp` / `canResolveHelp`. Seed: two requests on Lakeside ISD. Saved-data version 4 (browser demo data resets once). 4 new tests (107 total). Walked through in the browser as District Director and Customer Support, no console errors; config click-through 16/16.
- **Data Exchange:** grid button renamed **Mark verified**.
- **Help polish (review):** in the Ask for help dialog the note box comes before the email checkbox; text says "on your next call" (no implementer name); Ask for help sits left of the status chip; help and reply boxes fit their content (max-w-lg); module column widened 14rem to 16rem. `ConfirmDialog` gained `afterReason`.
- **Workload:** help requests moved to their own narrow **Help** column and **Help requested** pill; "Waiting for my review" is reviews only again. Fixed Idle showing "-1d" (the screen rounds "now" down to the minute): idle days never go below 0.
- **Workload "Settings and imports" pill** now includes imports not yet verified, matching the Imports open column and NXT-79559 AC5 (rule `hasSettingsOrImportsWork` in `domain/workload.ts`, tested). No Jira change needed.
