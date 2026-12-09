# Onboarding (demo) — Feature Notes for Claude Code

These notes apply only while working on the Onboarding prototype. They add to the project CLAUDE.md; they don't replace it. If anything here conflicts with the project CLAUDE.md, stop and ask.

> STATUS (2026-12-09): the build is done and was revised after the SME review on 2026-12-09 (decisions below, marked "SME review, 2026-12-09"); committed and pushed to main. Jira was updated to match on 2026-12-02 and 2026-12-09, including a new story NXT-79989 (Ask for Help) (see `jira-changes/CHANGE-LOG.md`). Jira is the source of truth; the copies under `source/` are the pre-change exports. Source documents are in `docs/onboarding/source/`. Ground rules marked (CONFIRM) are still inferred from the Performance Comparison prototype.

Before working on anything related to Onboarding, read, in this order:
1. `docs/onboarding/source/` — the original BRD, epic/stories, UI spec, and JSON/Excel templates. These are the source of truth for requirements.
2. `docs/onboarding/spec.md` — the prototype spec (scope, rules, decisions) distilled from the source documents.
3. `docs/onboarding/discovery.md` — what already exists in this repo and where, what can be reused, and any gaps or contradictions found in the source documents.
4. `docs/onboarding/progress.md` — what is built, how it was verified, and what to review. `docs/onboarding/mapping-review.md` — the SME review sheet for the 45 question mappings (generated from `src/features/onboarding/data/mappingDecisions.json`).

## How this prototype is hosted
- In production, Onboarding is a **main-menu item**. This repo's primary purpose is a different product area, so here it is a **demo-only entry point**:
  - A new card on the Settings Hub (`src/pages/SettingPage.tsx`), labeled "Demo – Onboarding" (same pattern as the existing "Demo – JSON Payload Template" card, which navigates to `/settings/json-payload-demo`).
  - A new route registered in `src/components/Common/RoutesProvider.tsx`, e.g. `/settings/onboarding-demo`, rendering a new page component under `src/pages/`.
- Do not add Onboarding to the main navigation. (CONFIRM)

## Ground rules (CONFIRM each against the spec)
- **This is a prototype for developers to re-implement in production.** Write clear, well-named, source-traceable code. Comment non-obvious rules with their story/section.
- **Keep rules/logic in pure TypeScript**, separate from React components, so components render facts instead of deciding them.
- **UI does not import mock data directly.** Go through a small data service.
- **Don't change existing dashboard or settings behavior or mock data** beyond adding the demo card and route.
- Reuse existing components and patterns (drawers, cards, tables, form controls) before building new ones.
- **Roles and permissions are simulated, not absent.** There is no real auth in this repo, but every role/permission rule from the stories must be written as an explicit check in one place (a small pure-TS access module), so production devs can find it and wire in real authentication. See "Decisions" below.
- Out of scope: real backend or Supabase calls, real AI calls, real production authentication.
- Run lint, typecheck, and tests before reporting a phase complete.
- The repo has pre-existing lint and typecheck errors. Don't fix them unless asked, and don't add new ones: report counts for new and touched files only, and confirm they are zero.

## Decisions (from the product owner, 2026-12-01; these override the source docs where they differ)
- **Scope: build all four epics now** (Configuration, Checklist, Data Exchange Onboarding, Management & Reporting), plus the UI spec's screens.
- **Roles.** Two internal roles: Customer Support and Tech Support. **Tech Support can do everything Customer Support can** (treat as a superset; wherever a source doc says "Customer Support only", Tech Support is also allowed; e.g. cloning in NXT-73535). Implementation team members, the Data Exchange team and others are all in the Customer Support role; there is no separate "Implementation" role. Every "Customer Support"/"Implementation" rule in the docs means this role check.
- **Data Exchange.** The real Data Exchange process, including Files/API/Exports cloning, is already built in production and is **not prototyped**. Onboarding's Data Exchange screens (UI-12, UI-13) use **mock data only**, ideally realistic names and statuses supplied from real Data Exchange screenshots. The DE project flow and the onboarding configured/verified tracking are independent concepts.
- **Statuses.** Use the original Data Exchange statuses for Data Exchange onboarding: Configuration = Pending / In Progress / Configured; Verification = Not Verified / Verified. Do not invent a second vocabulary for the same idea.
- **Hosting** stays as above (demo card on the Settings Hub).
- **One list, not two.** UI-01 (Configuration grid) and UI-14 (Management Dashboard) merge into a single Onboarding list: District, Lead Implementer, Modules (count + tooltip), Overall Status, Checklist, Configuration, Data Exchange, Last Updated; header has Add New, Question Settings, link to Reports. Row actions in a menu (disabled with a reason tooltip when not applicable): View Details, Edit, Open Checklist/Review, Open Fulfillment, Open Data Exchange, View Audit History, Complete, Close, Cancel. **Preset views** (Jira-style quick filters: e.g. In progress, Needs attention, Completed, Cancelled) set the filters in one click. Metrics & Reporting (UI-15) stays a separate screen. Jira stories NXT-78504 and NXT-78534 will be regenerated after the build.
- **Onboarding is not go-live.** Onboarding = getting settings right and the customer trained; the district goes live whenever it chooses. Wrike and the existing onboarding project are untouched; this is a new, separate thing.

- **The UI spec (ChatGPT's draft) is a starting point, not a contract.** Challenge it, improve it, flag gaps. The existing repo UI is the design authority; reuse its components. The spec's "Needs Review" mapping flags were over-cautious (ChatGPT never saw the SME screenshots); clear them by checking against `source/sme-screenshots/`, and walk the mapping with the product owner. Jira will be regenerated from what is actually built.
- **UI-06 Question Settings: build it** (not in Jira on purpose; specs written 2026-12-01). Record it as a deviation.
- **Draft → Active:** parent becomes Active on first district save or submission (UI spec proposal, accepted).
- **Approval and Apply are two steps:** approval locks an answer; Customer Support then applies it.
- **Review is per question, not per checklist (2026-12-01).** Each answer is submitted, then approved or returned, on its own; an implementer may have 7 of 20 ready for review. The checklist as a whole is only Not Started / In Progress / Completed. Customer Support can answer on the district's behalf (it is often the Support person on a phone call); "Submit & approve" is the shortcut. There is no checklist configurator: the checklist is generated from the modules.
- **Workload screen:** an implementer (or a manager choosing one) sees what is waiting for their review, what waits on the customer, and settings, tasks and imports needing action.
- **Screens merged:** review + return/approve are on the checklist page itself (per answer); automated + manual fulfillment = one tabbed Fulfillment page. View Details is a read-only pure-HTML summary so nobody has to open Edit to see what is configured.
- **Persona switcher** ("Viewing as": Customer Support, Tech Support, District Director, view-only) with all permission rules in one access module.
- **Fulfillment:** per-destination adapters (System Settings, Site, FamilyHub, Program) build the real payload, stop at the write, and return a mock response; a way to force failures for demos. The one unresolved FamilyHub setting is a flagged stub.
- **Audit History:** adapt the package at `C:\GitHub\audit-history-reference\portable` (Tailwind 3 + lucide, compatible); extend with actor, scope and readable before/after.
- **Fulfillment/manual task statuses keep Pending / Completed / Failed.**
- **Gap defaults (accepted):** mock notification emails logged to history; modules changed after approval flag the checklist "Needs re-review" and reapply nothing; verification goes stale via a configuration revision counter; attachments skipped unless a question needs one.
- **Due date (new):** the configurator gets a "Customer due date" (date the district should finish the checklist; not in any source doc). **Needs Attention** preset = open records past their due date (and, as a secondary rule, no activity for 14 days; confirm). Go-live target dates (GO-01..03) are shown as information only.

- **Due date and Needs attention (confirmed 2026-12-02; two separate things):** the Customer due date is required on Add, pre-filled with the same day next month (the initial two weeks was too short, onboardings take months), editable on Edit, and stops counting as overdue once the district has submitted every answer. **Needs attention** is a separate rule: past due date while answers are outstanding, OR 14 days with no activity (kept), OR a failed setting or failed verification.
- **Statuses (2026-12-02):** the Configuration status column was removed everywhere. Overall, Checklist (Not Started / In Progress / Completed) and Data Exchange only; configuration progress still gates completion.
- **Data Exchange screen (2026-12-02):** no associate/link step; Configured = saved (cloned or manual); "Ran successfully" is derived from runs; types File / API / Export; mock imports Student, Adult, DC Direct Certification, DC SNAP, Payments Export; the import name stands in for opening the existing Data Exchange screen.

- **Add New (SME review, 2026-12-09):** one onboarding per district. The District dropdown lists only districts that can be onboarded (hidden, not grayed out, because there may be ~1,000): no onboarding other than Cancelled (Completed and Closed keep the district out), the district's existing *Implementation complete* field is No (implemented districts that never had an onboarding), and its *Is demo district* field is No. Complete Onboarding asks "Also mark implementation complete for <district>?" (checkbox, unchecked by default) and sets the district field only when ticked; never automatically, because implementation can continue on other products. Live districts still marked No will appear in Add until someone cleans up the flag (accepted). All modules are checked by default on Add. Prototype field names: `implementationComplete`, `isDemoDistrict`.

- **Help requests (SME review, 2026-12-09; new feature):** on any not-yet-approved question, the district (or Customer Support on its behalf) can **Ask for help**: an optional note ("What's unclear?"; blank = discuss on the next call) and an optional, unchecked-by-default "Email <Lead Implementer> now". The question shows **Help requested**; staff get a filter chip, a narrow **Help** column and a **Help requested** filter in Workload, and **Resolve** with an optional reply the district sees. It is a flag, not an answer status; it closes on Resolve or when the answer is submitted. Questions with help requested wait on us, so they do not count toward past due (the 14-day idle rule still applies).
- **Data Exchange:** the grid button is **Mark verified** (was "Verify", which read like a task elsewhere).

### Still open
- The question mappings are best guesses, not SME-approved (9 low, 24 medium, 12 high confidence). The SME walkthrough uses `mapping-review.md`.
- The one unresolved FamilyHub setting (GO-02) is a flagged stub; the product owner is getting conflicting answers.

## Working style for this feature
- Work one phase at a time (`docs/onboarding/phase-prompts.md`). Don't start the next phase until asked. (Exception: on 2026-12-01 the product owner authorized building all phases in one unattended run; ordinary one-phase-at-a-time applies again from now on.)
- If the spec is ambiguous, or the source documents conflict with each other or with the code, stop and ask rather than guessing.
- At the end of a phase, summarize what changed (files), what was tested, and any open questions or deviations from the spec.
