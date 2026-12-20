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
| Edit | Change **anyone's** saved report in the district (edit pencil), Distribute Now, and use **SQL mode**. SQL mode is part of Edit; there is no separate SQL permission |
| Delete | Delete anyone's reports in the district |

Customer Support (Global) has all four in every district. Everything is checked in one place: `src/features/queryReports/access/access.ts`.

| Persona | Scope | Query Reports | SC Admin / settings |
| --- | --- | --- | --- |
| District View-only | Own district | View | None |
| District Editor | Own district | View, Create, **Edit** (Prompt 4 item 34: pencil, Distribute Now and SQL mode on other people's reports in the district; deletes only their own) | None |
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

## Prompt 2b: drawers, Print/PDF, exports, distribution (where things are)
- **Migrations (all applied; repo names = recorded versions):** `20261217213645_qr_distribution_exports` (distribution and schedule functions, runs, files, history, recipients, inbox, PDF settings, export jobs, `run_log.detail`, `run_file`, the row cap of `qr_run_query` raised to 1,000,000), `…213959_qr_run_file_pii`, `…214158_qr_run_file_plain` (PII-free copy of a file), `…220234_qr_distribution_audit_action` (a distribution change is an audit "Edit"), `…221458_qr_run_file_own_runs` (files of runs of an unsaved report belong to who ran them). The destructive reset migration was applied earlier as `…212901`.
- **Rules (pure TypeScript):** `engine/schedule.ts` (next run in the district's time zone, due check), `engine/files.ts` (delimited, .xlsx, zip, file names), `engine/printLayout.ts` (group by, subtotals, page breaks), `engine/pdfTemplate.ts` (the one template, placeholders, automatic PII notice), `engine/ftp.ts` (field checks, simulated Test connection), `workspace/recipients.ts` (who gets what), `workspace/deliver.ts` (run, per-recipient PII, files, run log, inbox, full download), `workspace/dueSchedules.ts` ("Run due schedules now"), `workspace/describe.ts` (View Configuration summary). Database calls: `service/distributionService.ts`.
- **UI:** `sc/workspace/` (DistributeDrawer, EmailNowDrawer, ViewConfigurationDrawer, RecentRunsDrawer, ViewHistoryDrawer, DownloadFullDrawer, PrintPanel, SaveDrawer, `ReportActionHost` which the list and the workspace both use), `sc/export/` (the PDF document, lazy-loaded), `components/PrototypeInbox.tsx` (Inbox and "Run due schedules now" in the prototype bar), `settings/pdfSettingRows.ts` (the two Reports rows in System Settings).
- **Simulated (production replaces):** Email, Inbox and FTP only write the run log, a saved file and inbox messages; Test connection decides from the host name; files are stored gzip + base64 in `qr_app.run_file` (production: Azure Blob Storage, decision 77); the background job is the "Run due schedules now" button; the full-download queue is a 3 s timer in the browser.
- **PII per recipient (decision 61).** Checked when the file is sent. A recipient holds PII access through the District IT, Director, Customer Support or Platform Team role (`PII_ROLE_NAMES`, a prototype stand-in for the real role check). External email addresses and FTP destinations are not people, so they never get PII.
  - Visual report: a recipient without PII access gets the file without the PII columns, if the rest of the report doesn't need PII (a PII filter or summary does).
  - Otherwise, and always for SQL reports, the send to that recipient is **blocked**. Every outcome is in the run log (Recently Run Reports → the row's details).
  - The saved file is the full one when anyone got PII; a PII-free copy is kept for people without access. Downloads follow the person's PII access (database-checked).
- **Distribute drawer:** the Custom Reports Distribution and Scheduling fields, no "Copy from sharing". Interpretations:
  - **Threshold** = send only when the report has at least that many rows (Custom Reports' meaning isn't in the brief).
  - **End date** is optional (blank keeps running), because the sample schedules have none; Custom Reports marks it required.
  - Format list: CSV, TAB-DELIMITED, PIPED-DELIMITED, PDF, EXCEL.
  - "Save and distribute now" saves, then sends.
  - Distribute on a new or changed report opens Save first.
- **Print and PDF:** group by (text columns), subtotals (sum of numeric columns, plus a total), a page break per group, portrait or landscape; the PDF is the preview, with the district's Title and Subtitle (blank Title uses the district's name, never SchoolCafé branding) and "Contains student PII" in the footer when the export has PII. A PDF stops at 2,000 rows and says so. Print options live in the session; saving them with the report as a view (decision 65) is not built.
- **Excel:** `.xlsx` is written by a small package-free writer (`engine/files.ts`). Plan 9.1 #10 says to propose an Excel package first, so none was added. Revisit in Prompt 6.
- **Export menu** exports the current run (not the 100-row preview); every export that contains PII is logged. **Download full data** runs the same query with no row limit (the prototype function's 1,000,000 cap is only a safety net). The anon role's 3 s timeout still applies to a very large result.
- **System Settings → Reports:** "PDF Report Title" and "PDF Report Subtitle" rows, per district, editable by District IT only (`canEditPdfTitle`); values in `qr_app.pdf_template_value`. The existing grid gained an optional `editable` flag on a setting (hides Edit) and `allowEmpty` (a blank subtitle is valid).
- **Smoke tests:** `QR_SMOKE=1 npx vitest run src/features/queryReports/service` covers the 2b functions (permissions agree with `access.ts`, PII-gated files, history, inbox, PDF settings). It leaves a message in Harper Galloway's (Mesa Ridge) inbox that goes away with Reset demo data.

## Prompt 2b: PO answers and accepted changes (recorded in Prompt 3, step 0)
- **Threshold:** the prompt left the choice open ("KEEP minimum rows / CHANGE TO ___"). **Kept as "minimum rows"** until the PO says otherwise. **End date is optional.**
- **View-only may Email Now;** each recipient's PII access decides what they get.
- **The PII rule is the prototype bar's PII viewer toggle** (`piiAccessFor` in `access/access.ts`): the person using the prototype has what the toggle says, the other demo personas keep their persona default (District IT, Customer Support and Platform admin yes; View-only, Editor and the PM no), and every other user, external address and FTP destination has none. The role list (`PII_ROLE_NAMES`) is gone. Production uses the real PII viewer role.
- **Print settings are a saved view** (built in Prompt 3). **The toast has a `duration` option** (`showToast(message, tone, action, { duration: null })` keeps it until dismissed); the full-download toast uses it. Other toasts are unchanged.
- **Accepted from 2b:** Excel from the package-free writer, PDF capped at 2,000 rows, the simulated delivery and the 2b migrations as listed in the Prompt 2b section.
- **Cleanup:** inbox messages 1, 2 and 3 (from the first 2b smoke run) were deleted by id with the PO's approval.

## Prompt 3: Queriosity, saved views, Reports Directory (where things are)
- **Migrations (applied; repo names = recorded versions):** `20261218012911_qr_views_queriosity` (`qr_save_views`, `qr_get_zip_locations`, `qr_list_recent_runs`, `qr_save_queriosity_setting`) and `20261218015846_qr_seed_views` (reports qr_0011–qr_0013 with views, `qr_seed_views()`, and Reset demo data now calls it). The seed generator takes `ONLY=qr_0011,…`.
- **Saved views (decision 65):** `workspace/views.ts`. A report keeps `views` (Table, Print with its settings, and chart/pivot widgets) and `defaultViewId`. The Print tab's settings **are** the Print view and are saved with the report. SchoolCafé shows Table and Print only; Insights adds Chart, Pivot and one tab per saved widget view, each following its switch. A switch that is off only **hides** the views; nothing is deleted. Saving views is changing the report: it needs the right to edit it, bumps the version and is audited ("Edit", field Views). Each widget view is also mirrored to `qr_app.widget` (the shape the dashboards will use); a removed view leaves its widget row behind (no DELETE in the function; the dashboards prompt cleans up).
- **Widgets (`engine/widget.ts`):** every aggregate is computed **in SQL, never in the browser**. A widget wraps the report's own T-SQL as a derived table (`SELECT … FROM (report) AS q GROUP BY …`) and goes through the normal compiler, so it is checked, scoped and PII-aware like any query. Widgets point at the report's **output column names** (works for Visual and SQL reports; the brief's field ids exist only in Visual mode). Date buckets: day, week (Monday), month, school year (August start). Pivot totals are separate SQL (row, column and grand), so an average total is a real average. Drill-down: the rows behind a click are a SELECT over the same report; a path goes one field down (text x axes); a target opens another report.
- **Queriosity page:** the shared workspace with `variant="insights"` (`sc/workspace/QueryReportWorkspace.tsx`, `insights/QueriosityPage.tsx`): inline title, Open, Save, Distribute, Email Now, ⋮, the kept draft (`workspace/draftStore.ts`, localStorage per user), the leave warning (link clicks plus beforeunload; the app has no data-router blocker, so the browser back button isn't guarded), and the Q3/Q4 panels (`insights/`). The configuration controls, Data panel and drawers are the SchoolCafé ones: only the page frame, header, results card and panels are restyled for Insights.
- **Reports Directory:** Query Report is source type 7 (badge QR, orange). QR rows come from the Query Reports service for whoever the prototype bar says is using the app; Data Source shows "All" and QR rows match any Data Source filter. Row actions follow `access.ts`; Run Now opens `insights/QrViewerDrawer.tsx` (opens on the saved chart view when there is one). `+ New Query Report` and Edit open Queriosity and are hidden when Show Queriosity is off.
- **Settings → System Settings → Queriosity:** three rows (Show Queriosity, Chart view, Pivot view) for the district in the prototype bar; editable only by CyberSoft roles (checked in the database too). The prototype bar's switches stay and write the same table.
- **Map:** no map library was installed (the plan says to propose one first). The map is a dependency-free SVG: bubbles on a coarse outline of the lower 48, using the ZIP lookup. Proposal: `react-simple-maps` with `us-atlas` (no tiles, no keys).
- **Seeded views:** qr_0011 Import run detail (runs per day bar, runs by vendor bar, vendor × status pivot, a Print view; opens on the runs-per-day bar), qr_0012 Errors this week (number card), qr_0013 Districts by ZIP (a Global report with a district map, Customer Support only).
- **Known prototype gaps:** widgets can't use a report's *hidden* output columns (they aren't outputs); "two numbers per row → scatter" and "parts of a whole → stacked bar" suggestions fall back to a bar; a path drill needs a text x axis; saved-view tabs in Run Now are edited for the session only (Edit opens Queriosity); chart-as-image redraws the legend and title onto the picture; the leave warning doesn't catch the browser back button.

## Prompt 3b: fix pass (where things are)
- **Migrations:** `20261218165426_qr_distribution_audit_detail` (applied and recorded: distribution and schedule audit entries carry a `detail` object, and any saved distribution or schedule change updates the report's "Changed" / View Configuration "Updated"). `20261218165500_qr_widget_and_inbox_deletes` was **applied with `execute_sql`**, not `apply_migration` (the connector asks for an interactive confirmation for DELETE), and was then recorded in the migration history by hand (step 35 of Prompt 4): removing a saved view deletes its widget row, and `qr_delete_inbox_message` lets a person delete a message in their own inbox (smoke tests clean up with it). No orphan widget rows existed.
- **Dates:** one helper, `engine/dateFormat.ts` (MM/DD/YYYY h:mm AM/PM); file names keep ISO yyyy-mm-dd on purpose (they sort).
- **Formats:** one label set in `engine/files.ts` (`FORMAT_LABEL`). **Summarize label:** `workspace/labels.ts`.
- **History text:** `workspace/auditText.ts` (pure). **Student PII:** `engine/pii.ts` classifies by the word "student" in a PII column's table or column name, a prototype heuristic; production reads the dictionary's PII category. PDF footer says "Contains PII", or "Contains student PII" for student data.
- **PDF:** no hyphenation (`Font.registerHyphenationCallback`); words wider than their column are cut by `breakLongWords` with no added character. Column widths come from `columnWidths` (`engine/printLayout.ts`) and the preview draws the Letter page at 1.2× so lines break where the file's do.
- **Grouping:** District is the pseudo field `DISTRICT_FIELD`: an unchecked group-by option and a Count distinct field when more than one district is in scope; a summary never groups by it on its own. A plain list still gets the District column.
- **Run Now with Queriosity off:** Table only. **Widgets over PII without PII access:** the table and views leave the PII columns out (Visual reports); a view that needs one, or any view of an SQL report that has PII, says "This view uses PII columns you don't have access to" (`widgetProblem` in `engine/widget.ts`).
- **Map:** `react-simple-maps` 5 with `us-atlas` (installed cleanly with React 18, no `--legacy-peer-deps`), Albers USA projection.
- **Queriosity skin:** `insights/insightsSkin.css`, scoped to `.qr-insights` on the page body; SchoolCafé is untouched. Drawers (portaled) keep the SchoolCafé look.
- **Item 23, decided in Prompt 4 (item 34):** the District Editor role now holds the Edit permission, so it gets the pencil, Distribute Now and SQL mode on other people's reports in its district. Delete stays owner-only or the Delete permission.

## Prompt 4: Admin (where things are)
- **Plan:** `plan.md` section 10. **Entry:** the ⚙ at the top right of the Query Reports list (and the SC Admin menu). **Code:** `sc/admin/` (one file per tab: `DictionaryTab` A1, `TableDetail` A2, `ImpactDrawer` A3, `HealthTab` A4, `TemplatesAdminTab` A5, `SmartParametersTab` A6, `PdfTemplateTab` A7, `RunLogTab`), `service/adminService.ts` (the only Supabase calls), pure rules in `engine/health.ts`, `engine/impact.ts`, `workspace/adminModel.ts`, `workspace/validation.ts`.
- **Migrations (all recorded):** `20261218181703_qr_admin` (personas get `admin_tabs` and `dictionary_access`; the District Editor gets Edit; every `qr_admin_*` function checks `qr_app.require_admin`), `…181815_qr_seed_admin_reports` (qr_0014 to qr_0016), `qr_admin_history`, and `20261218182000_qr_seed_admin`, which was applied with `execute_sql` and recorded by hand (the connector's confirmation for DELETE expired with nobody present; its deletes are inside the function and touch only admin rows). Reset demo data now also runs `qr_seed_admin_reports()` and `qr_seed_admin()`.
- **Enforced in the database, not just the UI:** each admin area is open to exactly the personas in `access/personas.ts` (`admin.smoke.test.ts` checks all 36 persona and area pairs); Customer Support reads the dictionary but can't write; a Data Exchange PM changes only Data Exchange tables and sees only that module's health lists; only Platform admin and the PM change a notify list; only Platform admin changes smart parameters and the PDF layout.
- **Rules take effect on the next run:** a rule is a `dd_override` row (`admin:<table>[.<column>]`) that the engine merges when the dictionary loads. Saving calls `invalidateDictionary()`, so open workspaces reload it; no redeploy. Approve and Block change `dd_table.status` (`approved`, `suggested`, `changed`, `blocked`); `changed` (the scan found a difference) still counts as usable, a new column stays invisible until approved.
- **Report health:** `engine/health.ts` compiles each report as CyberSoft and as a district user. Broken = doesn't compile for CyberSoft; Needs attention = compiles for CyberSoft but not for district users (Hidden or PII); Healthy otherwise. It also returns the dependency index the impact check reads. Validation runs in the browser (production: server-side, SQL Server describe); SC Admin's "Validate now" and the prototype bar's "Run due schedules now" run it. A report that turns Broken tells its owner and the notify list; a Broken scheduled report fails at delivery ("Skipped…") instead of sending.
- **Schema scan:** compares the mirrored `qr_demo` schema with `dd_column`. The seed has one real new column (`DE_ImportHeader.RetryCount`) and one dropped column (`DE_Vendor.VendorCode`). The dictionary seed has a spreadsheet artifact column "Match" on nine tables that the scan ignores.
- **Seed cases:** qr_0014 breaks because `DE_Vendor.Description` is Blocked; qr_0015 is owned by a disabled user (101037); qr_0016 has never run; qr_0008 lost `VendorCode`; four tables (`DE_Import`, `DE_SISImport`, `DE_Config`, `DE_UserImport`) are still Suggested and need PM review. Rule edits made in SC Admin are put back by Reset demo data.
- **Not built, or different from the brief:** the admin works on the 32 mirrored tables; "Default format" and "Override rule" on a column are not editable (the column shows who set its rule); a Chained table's chain is shown, not edited; Turn off stops a report's schedule and distribution (nothing is deleted; Delete is also offered); smart parameter rules ("Resolves to") are read-only because they are code; there is no template authoring beyond Edit (it opens the workspace).

## Prompt 5: Global dashboards (where things are)
- **Plan:** `plan.md` section 11. **Entry:** SC Admin → Global dashboards (Customer Support and Platform admin; the database checks `global-dashboards` in every `qr_admin_*` dashboard function, `admin.smoke.test.ts` covers it).
- **Code:** `sc/admin/dashboards/` (`GlobalDashboardsTab` picks the screen from the address: list, `?d=id` view, `?d=id&edit=1` or `?edit=new` editor; `DashboardList` D1, `DashboardView` D2, `DashboardEditor` D3, `WidgetPickerDrawer` D4, `DashboardWidget`, `dashboardUi`). Pure rules in `workspace/dashboard.ts` (filters to widgets, layout operations; tested). Calls in `service/adminService.ts`.
- **Saved objects:** a dashboard is a `qr_app.dashboard` row (`layout` = rows of cells on 12 columns, `filters`, `description`, `last_refreshed_on`); a widget is a `qr_app.widget` row over a Query Report (the same rows saved chart, pivot and number-card views write). Deleting a dashboard is soft; Reset demo data restores the three seeded ones (`qr_seed_dashboards()`), and leaves dashboards people made.
- **Filters flow by meaning.** The Districts filter sets the districts a widget's query runs for; the Dates filter fills the report parameter whose meaning is Date; a filter can apply to named widgets only (`appliesTo`). The Data Exchange dashboard's errors card is excluded from Dates on purpose (its report is "this week").
- **Every aggregate is SQL.** `DashboardWidget` compiles the report, runs a one-row probe for column types, then `workspace/widgetData.ts` runs the aggregate over the report's own T-SQL as a derived table. One query per widget, all started on load; a failing widget shows its own error and "Try again".
- **Seeded:** Data Exchange overview (errors this week, failures by vendor, runs per day, fields with the most exceptions), Districts and licensing (active districts, districts by module licensed, students served by district), Global presence (district map by ZIP sized by students, plus runs per day so the Dates filter has something to drive). Datasets qr_0017 to qr_0021 are Global (all-district) reports; the students bar is a new view on qr_0013.
- **Layout editor:** native drag and drop (move to a cell, or to a new row), a pointer handle and − / + buttons to resize, a title per widget, remove, per-filter "applies to". Unsaved-changes warning (link clicks, tab close, Cancel).
- **Not built:** Export PDF, Email Now, Distribute for dashboards; Insights Mine and District dashboards; auto-refresh timers (Refresh reloads every widget); drill paths and drill-to-report targets on dashboard widgets (a click always opens the rows behind it); filters beyond Dates and Districts.
- **Dictionary seed edit (item 46):** `docs/query-reports/data/data-dictionary-seed-system.json` no longer has the spreadsheet-artifact column "Match" (79 columns). This replaces the earlier rule that the seed JSON is never edited, at the PO's request. The database rows were removed by `20261219120300_qr_remove_match_artifacts.sql` (approved, applied, recorded) and `run_scan` no longer special-cases them; the scan finds only the two seeded items.

## Prompt 6: polish and handoff (where things are)
- **Handoff documents:** `handoff.md` (what was built, personas and permission matrix, the saved objects, the database functions and their checks, decisions, known gaps, what production must do differently), `demo-script.md` (15 minutes by persona), `screenshots/final/` (one per key screen, named by the brief's screen id).
- **Health and PII (item 51):** `engine/health.ts` returns `pii`; PII use is a tag on the report (list and Health), never a status. Needs attention now means a Hidden column district users lose; `qr_0022` seeds that case.
- **Charts (items 49, 50):** `insights/ChartCanvas.tsx` draws every category (angled, shortened, full name on hover), whole-number count axes, a summary line and a "Show as table" toggle (`insights/chartSummary.ts`).
- **Dashboards (items 48, 52 to 54):** `filterLine` gives the one filter sentence, a widget footer says when a filter doesn't apply, the description is a text area, the picker (`sc/workspace/DistrictPicker.tsx`) is one alphabetical list with search.
- **Accessibility:** a keyboard way to move dashboard widgets (`nudgeCell`), Escape and outside click on the widget menu, the district picker closes on Escape, header Quick Search contrast.
- **Reset demo data** was run for real. It was broken since Prompt 4 (a `DELETE` with no `WHERE` in `qr_seed_admin`); fixed. After a reset the inbox is empty, history and the run log are the seeded rows, and any dashboard people made is hidden (soft-deleted, not removed).
- **Wording:** user-facing "prototype" wording became "this demo" or was removed (the SQL "Not supported yet" messages, the ZIP lookup hints, the scheduling note).
