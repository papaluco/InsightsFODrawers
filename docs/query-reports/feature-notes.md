# Query Reports and Queriosity — Feature Notes for Claude Code

These notes apply only while working on Query Reports (SchoolCafé), Queriosity (Insights), SC Admin and the Global dashboards. They add to the project CLAUDE.md; they don't replace it. If anything here conflicts with the project CLAUDE.md, stop and ask.

Before working on anything related to this feature, read:
1. `docs/query-reports/feature-brief.md`, the source of truth. Its **Decision log** wins over anything else in it.
2. `docs/query-reports/plan.md`, the prototype plan. Its section 9.1 holds the PO's answers (Dec 11, 2026), which win over the rest of the plan.
3. `docs/query-reports/reference/` (screenshots). `sc-custom-reports-*` is the SchoolCafé look to match. `old-configurator-*` is what we are **replacing**; do not copy its design. `insights-*` is the Reports Directory and the Insights look.

## Ground rules
- **Say "Sites", never "schools"**, in every label, message and piece of sample data shown to users.
- **Naming:** "Query Reports" in SchoolCafé, "Queriosity" in Insights, and the mode toggle reads "Visual | SQL".
- **SchoolCafé secondary screens are drawers, not modals** (save, distribute, parameters, history, column settings…). Confirmations of destructive actions are the only dialogs.
- **SchoolCafé Query Reports never show Chart or Pivot.** There is no premium flag. The only charts in SchoolCafé are the internal Global dashboards in SC Admin.
- **Fake data only.** No real names, real people or real PII anywhere: fictional district, vendor and person names, `example.org` emails, 555 phone numbers. Real US ZIP codes are allowed (they are not personal data) so the customer map looks right.
- **Ask before deviating from the brief or the plan.** If they are ambiguous, or conflict with each other or with the code, stop and ask rather than guessing.
- **This is a prototype for developers to re-implement.** Write clear, spec-traceable code; comment rules with the brief section or decision number, e.g. `// Brief: Query safety, layer 3`.
- **Rules live in pure TypeScript** (`src/features/queryReports/engine/`, `access/`), separate from React. Components render facts; they don't decide them.
- **The UI talks to Supabase only through `src/features/queryReports/service/`**, so production can swap it for the real API.
- **Don't change existing features or pages** beyond what the brief and the plan call for (nav items, the Reports Directory source type in Prompt 3, two new System Settings groups).
- Run lint, typecheck and tests before reporting a prompt complete. The repo has pre-existing lint and typecheck errors: don't fix them unless asked, don't add new ones, and report counts for new and touched files only.

## Permission model (Query Reports resource)
| Permission | Allows |
| --- | --- |
| View | Run saved reports, View Configuration, Recently Run Reports, Email Now |
| Create | + New, build and save new reports, Clone. **Also edit and delete reports the user owns** (Visual mode only) |
| Edit | Change **anyone's** saved report in the district (edit pencil), and use **SQL mode** |
| Delete | Delete anyone's reports in the district |

Customer Support (Global) has all four in every district. Everything is checked in one place: `src/features/queryReports/access/access.ts`.

| Persona | Scope | Query Reports | SC Admin / settings |
| --- | --- | --- | --- |
| District View-only | Own district | View | None |
| District Editor | Own district | View, Create (fixes and deletes their own saved Visual reports; no SQL mode; can't change others') | None |
| District IT | Own district | View, Create, Edit, Delete | District admin: PDF title and subtitle in Settings → System Settings → Reports |
| Customer Support (Global) | One, several or all districts | All four; sees Hidden columns | SC Admin: Data Dictionary (read-only), Health, Templates, Global dashboards; edits Queriosity switches |
| Platform admin (Global) | All districts | All four | SC Admin: Data Dictionary (all modules), Health, Smart parameters, PDF template layout, Global dashboards; edits Queriosity switches |
| Module PM, Data Exchange (Global, Platform team) | All districts | View | SC Admin: Data Dictionary (Data Exchange only), Health |

- **SC Admin and ⚙ are for CyberSoft roles only.**
- **Column visibility:** Hidden columns (keys, audit fields) are visible to CyberSoft roles only. Blocked columns are never visible to anyone. PII columns need the PII viewer toggle.
- **PDF title and subtitle** are set by district admins in Settings → System Settings → Reports, not in SC Admin.
- **Queriosity switches** live in Settings → System Settings → Queriosity, per district, editable by CyberSoft roles, off by default. They are mirrored in the prototype bar for demos.

## Data Dictionary overrides (all "PM review required")
- **The seed loads unchanged.** `data/data-dictionary-seed-system.json` is never edited, and its `suggested` status counts as Approved for the prototype.
- **Where the overrides live.** They are in `src/features/queryReports/data/dictionaryOverrides.json`, loaded into `qr_app.dd_override` with `pm_review_required = true`. The engine merges them over the seed (`engine/dictionary.ts`).

| # | Table / column | Seed says | Override | Why |
| --- | --- | --- | --- | --- |
| 1 | `DE_ImportHeader.CreatedOn` | Hidden (audit) | Visible, "Run started", meaning Date | It's the only run timestamp; Data Exchange flows need it |
| 2 | `DE_ImportHeader.UpdatedOn` | Hidden (audit) | Visible, "Run finished", meaning Date | Duration = finished − started |
| 3 | `DE_ImportHeader.ImportId` | Hidden (no known link) | Show as name → `DE_Import.ImportName`, plus a hand-added link | Import name (student vs adult) |
| 4 | `DE_ImportHeader.Status` | Visible int, no link | Show as name → `DE_ImportStatus.ImportStatus`, plus a hand-added link | Readable run status |
| 5 | `DE_ImportHeader.RegionId` | Hidden (no known link) | Show as name → `PR_Region.Name`, meaning District, plus a hand-added link | District name on runs |
| 6 | `DE_ImportHeader.ProcessingMethodId` | Hidden | Show as name → `DE_ProcessingMethod.ProcessingMethod` | File vs API |
| 7 | `DE_Import` (table) | Needs review, Support only | Global, District + Support | Import names visible to districts |
| 8 | `DE_SISImport` (table) | Needs review, Support only | Global, District + Support | SIS provider visible to districts |
| 9 | `DE_Config` (table) | Chained via `DE_APIProviderRegion` | Regional (it has its own `RegionID`) | Simpler, correct scoping; file imports have no provider region |
| 10 | `DE_Config.RegionID`, `ImportID`, `ConfigTypeID` | Visible raw IDs | Show as name (District, Import, Import or export) | Decision 31: districts never see raw IDs |
| 11 | `DE_Config.ConfigID` | Visible primary key | Hidden | Decision 31 |
| 12 | `DE_UserImport` (table) + `ImportKeyId` link | Needs review, Support only, no link | Chained through `DE_ImportHeader`; hand-added link `ImportKeyId → DE_ImportHeader.Id` | PII staging rows belong to an import run |
| 13 | `DE_VendorRegion.VendorId`, `NF_User.UserStatusId` | Suggested links | Accepted | Vendor and user status names |
| 14 | Meaning tags | None in the seed | Date, Site, Site type, District, Vendor on the columns the flows use | Smart parameters and cascading filters |
| 15 | Friendly names and descriptions | None in the seed | For the 32 mirrored tables and the columns the flows use | The Data panel needs readable names |

- **Engine rule, not an override:** a "Show as name" column whose lookup table isn't mirrored (for example `PR_Site.USDASiteTypeId`) behaves as Hidden, because the name can't be shown.
- **Also for the PM review:** the seed tags some other raw IDs and primary keys as Visible (for example `DE_ImportStatus.ImportStatusID`). Only the ones the flows use are overridden.
- **Source of truth:** `dictionaryOverrides.json` (120 rows once expanded); this table summarizes it.

## Query safety in the prototype (production gap)
- **What the prototype does.**
  - The parse, allowlist, Data Dictionary and region-scoping checks run **in the browser** (`engine/`, with `node-sql-parser` in T-SQL mode).
  - The database executes only through `public.qr_run_query`, owned by the SELECT-only role `qr_reader`.
  - Someone holding the anon key could call that function with their own SQL and read fake rows from other fake districts. They cannot write anything.
- **What production must do.** All five layers run **on the server**: ScriptDom (required), a read-only login with DENY on blocked tables, the Data Dictionary checks, the devs' RegionId sanitizer, the row limit, a timeout, and the run log. Nothing checked in the browser is trusted on its own (brief: Query safety).

## Defaults in use (plan 9.2; change only if the PO says so)
- **District admin:** District IT also holds the right to set the PDF title and subtitle.
- **Module PMs** are part of the Platform team in SC Admin, limited to their module's Data Dictionary plus Health.
- **Students enrolled.** The brief's "Students served yesterday" isn't in the System database; the Global dashboard shows "Students enrolled" (`PR_District.NSLPStudentsCount`) instead.
- **SQL-mode parameters** are `@ParamName` placeholders, listed in a Parameters drawer using the same parameter object as Visual mode.
- **Map coordinates** come from a ZIP-to-coordinates lookup for the seeded ZIPs (`qr_app.zip_location`), a prototype stand-in.
- **Simulated delivery:** Email, Inbox, FTP and schedules write the run log, the export queue and an in-app inbox. FTP Test connection is fake. A "Run due schedules now" button stands in for the background job.
- **Row limit:** placeholder 10,000.
- **Timestamps** are stored as UTC and resolved in the district's time zone (to confirm against SchoolCafé).
- **Weeks** start on Monday.

## Fixed "today"
`QR_DEMO_NOW = 2026-12-09T14:15:00Z`: Wednesday, December 9, 2026, 8:15 AM Central (Cedar Valley), 9:15 AM Eastern (Harbor Point), 7:15 AM Mountain (Mesa Ridge). It is in `src/features/queryReports/engine/demoClock.ts` and is separate from Goals' `DEMO_TODAY` and Performance Comparison's `DEMO_AS_OF_DATE`.

## Working style
- Work one prompt at a time. Don't start the next prompt until asked.
- Commit at the end of each numbered step of a prompt.
- At the end of a prompt, summarize what changed (files), what was tested, and any open questions or deviations from the plan.

## Where things are (Prompt 1)
- **Supabase project:** "District and Boundaries" (the one in `.env`).
- **Migrations** (`supabase/migrations/20261211…`):
  - `…01` `qr_demo` schema: generated by `scripts/qr-seed/genSchema.mjs` from the dictionary seed.
  - `…02` `qr_app` schema.
  - `…03` fake data generator: deterministic, insert-only, runs once.
  - `…04` SELECT-only role, `qr_run_query` and the service RPCs.
  - `…05` (the repo file is `20261217200434_qr_reset_demo.sql`, the version Supabase recorded) Reset demo data. It was applied by hand; it holds the only destructive statements (`TRUNCATE` of the fake `qr_demo` tables), and the Supabase connector won't run those without an interactive confirmation. Don't re-apply it.
  - Migrations 01–04 were recorded by Supabase under their apply-time versions (`20261211174537`, `…174609`, `…200827`, `…200920`); the repo files keep the `20261211000001–04` names. Never `db push` over them.
- **Reference data** (dictionary seed, overrides, function catalog, smart parameters) is loaded with `node scripts/qr-seed/loadReference.mjs`.
  - Grant execute on `public.qr_load_reference(text, jsonb)` to `anon` for the load and revoke it after (see the script header).
  - Rerun it after editing `dictionaryOverrides.json`, `functionCatalog.json` or `smartParameters.json`.
- **Engine:** `src/features/queryReports/engine/`. `compiler.ts` handles SQL mode, `visual.ts` handles Visual mode (T-SQL that goes through the same compiler), and `scope.ts`, `functions.ts`, `smartParameters.ts` and `demoClock.ts` hold the rest.
- **Rules:** `access/access.ts` (permissions) and `access/personas.ts` (the six personas, matching seeded `NF_User` rows).
- **Supabase calls:** only in `service/queryReportsService.ts`.
- **Tests:**
  - `npx vitest run src/features/queryReports` runs the engine, dictionary and access unit tests.
  - `QR_SMOKE=1 npx vitest run src/features/queryReports/service` also runs the live checks against Supabase: scoped rows per district, the District name column, Flow 9, the row limit flag, the 3 s timeout and the read-only role.

## Prompt 1 deviations from the plan
- **32 mirrored tables, not 30.** The plan's table lists 32; its total was a miscount.
- **Fake data is generated inside Postgres** by a deterministic function, not by a Node seed file. The Supabase connector can't carry a multi-megabyte seed. The result is the same on every run (`setseed`).
- **Main-district volume:** 3,258 runs in the 90-day window (Cedar Valley 1,558, Harbor Point 1,016, Mesa Ridge 684) against "about 3,600". The other counts:
  - background districts: 6,139 runs;
  - thin history: 1,870 runs (SY 2025–26 plus the summer, so "This school year" has no gap);
  - 8,921 exceptions, 308 PII staging rows, 59 outage errors.
- **`qr_app` isn't exposed through PostgREST.** The browser reaches it through RPCs. Prompt 2 adds the saved-object RPCs, or `qr_app` gets added to the exposed schemas (a dashboard setting).
- **Timeout:** the `anon` role's `statement_timeout` (3 s) applies to every browser call. The query function can't set its own (Postgres doesn't time the calling statement from inside a function).
- **SQL Server's case-insensitive LIKE** is kept with ILIKE. `=` on text is case-sensitive in the prototype.
- **GETDATE() returns the demo clock in UTC,** matching the stored UTC timestamps (SQL Server's GETDATE is server-local).
- **Formula editor:** the `formula` calculated column takes a T-SQL expression over `[Field label]` references. The Excel-style syntax (`IF([Status]="A", …)`) needs a parser and is built with the formula editor in Prompt 2.
- **District name column:** added automatically in Visual mode only. SQL-mode users write their own joins.
- **The prototype bar's Queriosity switches** can be flipped as any persona, as a demo convenience; each change is logged with the persona's user id. Settings → System Settings → Queriosity (Prompt 3) enforces CyberSoft roles.
- **Reset demo data** (prototype bar) calls `public.qr_reset_demo()` after a confirmation. **It is granted to `anon` for the prototype only; production must never expose a reset to the anon key.** It takes about 2.7 s through the API against the `anon` role's 3 s statement timeout, so a slow database can make it fail (the transaction rolls back and nothing is lost). It regenerates `qr_demo` and the seeded settings; the saved-content part (`20261217212901_qr_reset_saved_content.sql`) is applied (see "Prompt 2a" below).
- **Not built yet:** the demo clock override button from plan section 6.
- **CodeMirror 6** is approved but not installed yet; it arrives with the SQL editor in Prompt 2.

## Known prototype gaps
- **Browser-side safety checks**: see "Query safety in the prototype" above.
- **PII is rejected anywhere in a query** for non-PII viewers (filters too, so a filter can't probe PII), not masked.
- **Hidden columns are allowed in joins, filters and counts** for district users; only output is checked, traced through aliases. `COUNT(x)` doesn't expose `x`'s values; `MIN`/`MAX`/`SUM`/`AVG` do.

## Prompt 2a: SchoolCafé core (where things are)
- **Saved objects:** `supabase/migrations/20261217210000_qr_saved_objects.sql` (functions `qr_list_reports`, `qr_get_report`, `qr_save_report`, `qr_clone_report`, `qr_delete_report`, templates, favorites, run log) and `…220000_qr_seed_content.sql` (10 reports, 5 templates). Both applied. Permissions are enforced in SQL from `qr_app.persona`, a mirror of `access/access.ts`; keep the two in step. The service wrapper is `service/reportsService.ts`.
- **Reset also restores saved content.** `20261217212901_qr_reset_saved_content.sql` (applied through the connector; the repo file was `…230000` until Prompt 2b step 0). Its TRUNCATE/DELETE sit inside `qr_app.qr_clear_saved_content()`, so the connector accepted it. Never `db push` over it.
- **UI:** `sc/QueryReportsListPage.tsx` (screens 1–2), `sc/workspace/*` (screens 3–5), `sc/ui/*` (SchoolCafé form, drawer and grid kit). Workspace logic is pure TS in `workspace/` (model, data panel, draft, format, hooks) and `engine/` (`visual.ts`, `formula.ts`, `parameters.ts`).
- **Interpretations to confirm:**
  - SQL-mode reports can be cloned only with the Edit permission.
  - View History and Distribute Now go with edit rights.
  - A saved report's module is locked; only new reports can change module (with the warning).
  - Visual→SQL can go back only while the report is unedited and unsaved.
  - Excel-style formulas are translated to T-SQL (`engine/formula.ts`); `[Value]` means the current column.
  - "Date/time format" is a transform in the chain; "Format as" is a display setting.
  - SQL-mode parameters are `@Name` placeholders.
  - Preview rows are unordered; the browser back button isn't guarded.
- **Email Now, Distribute Now, View Configuration, Recently Run Reports, View History and Print** show "Coming in 2b".

## Prompt 2a: PO answers and accepted changes (recorded in Prompt 2b, step 0)
- **Edit pencil:** an owner with Create gets the pencil on their own Visual reports (Create includes editing your own).
- **View History** needs only the ability to view the report. **Distribute and Distribute Now** need Edit, or ownership with Create (`canDistributeReport`, mirrored in `qr_app.can_distribute_report`).
- **Cloning an SQL report** needs Edit. **The module is locked on saved reports;** Clone is the way to change modules.
- **"Date/time format" is now "Convert date to text"** (a transform: the output is text in a fixed pattern). **"Format as"** stays a display setting (the value stays a date). Both carry info text in the column settings drawer.
- **The list's Run auto-runs** (`?run=1`); the edit pencil opens without running (`?edit=1`).
- **Accepted from 2a:** saved reports lock the module; SQL → Visual only while unedited and unsaved; the "Group and total the rows" label; filters are limited to tables reachable from the base table.
- **Test cleanup** targets the ids a test created, never a filter. (A 2a cleanup by id range also hit the templates; they were restored.)
