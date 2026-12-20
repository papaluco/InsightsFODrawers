# Query Reports and Queriosity: prototype plan

Dec 11, 2026 · read-and-plan session, no code written · **updated with the PO's answers (Dec 11, 2026)**

Sources read: `feature-brief.md` (all 953 lines, Decision log first), all 33 screenshots in `reference/`, `data/SystemDB_Scemas.xlsx` (6,306 columns, 686 foreign keys), `data/data-dictionary-seed-system.json` (707 tables, 809 relationships), and the codebase (routing, nav, Insights Reports Directory, Onboarding and Goals primitives, Supabase client, migrations, settings, mock users).

The PO's answers to the 15 questions are recorded in section 9.1 and folded into every section below. A few smaller points are still open (section 9.2); none of them blocks Prompt 1.

---

## 1. The feature on one page

**The problem.** Custom Reports can only report on views the developers built. When a district asks for a column that isn't in the view, nobody adds it. Query Reports lets district users and Customer Care query a module database's base tables directly. A Data Dictionary decides what each user may see, and the existing distribution framework delivers the results.

**SchoolCafé Query Reports** is the 4th report type, beside Custom Reports, Managed View and Power BI. It is available to every district.
- **List page.** It looks the same as Custom Reports: breadcrumb, filters (Name, Module, Mode, Scheduled, Distributed, Owner), a grid with a star, the edit pencil and an actions menu, and the tabs **Query Reports | Templates**.
- **Workspace.** **+ New**, the edit pencil, Run or Clone opens a full-page overlay: header actions, a Module picker (System or Data Exchange), **Visual | SQL**, a Data panel, the configuration (Columns, Filters, Summarize, Options), a parameters bar, and results with **Table | Print**.
- **No Chart or Pivot in SchoolCafé Query Reports, ever.** There is no premium flag. The only charts in SchoolCafé are the internal Global dashboards in SC Admin.
- **Drawers for everything secondary:** column settings, filter, Save, Distribute, Email Now, View Configuration, Recently Run Reports, View History, Download full data.
- **Two modes.** Visual mode is for the 80–90% of users who can't write SQL. SQL mode needs the Edit permission. The Visual | SQL toggle converts the same report to SQL mode, one-way, after a warning. **View SQL** is read-only, with a Copy button.
- **One check for every query.** All queries pass the same safety check: read-only access, one SELECT only, the Data Dictionary check (blocked, hidden, PII), district (RegionId) scope, the row limit and a timeout, and a run log entry.

**Insights Queriosity** is its own sidebar item next to Reports, in the Insights style (Tailwind cards and side panels, no grid library).
- It opens to an empty query at `/queriosity/query/new`. Saving is optional. **Open** slides in a panel with the unsaved draft, Starred, Recent and Templates.
- It uses the same builder as SchoolCafé, with **Table | Chart | Pivot | Print**. A saved chart or pivot is a **widget**, a named view of the report.
- **Queriosity switches.** The switches (Show Queriosity, Chart view, Pivot view) live in **Settings → System Settings → Queriosity**, per district. They are editable by CyberSoft roles and off by default, and they replace the premium flag. They are mirrored in the prototype bar for demos.
- Saved Query Reports appear in the Insights **Reports Directory** as source type **Query Report**, with the badge **QR** (distinct from PrimeroEdge's DQ). + New and Edit open Queriosity.
- Both products save to the same database, so anything made in one appears in the other, except what a product hides.

**SC Admin** is one area in SchoolCafé, in the SchoolCafé style, for **CyberSoft roles only** (Customer Support and the Platform team, which includes module PMs). It opens from ⚙ on the Query Reports list or from the "SC Admin" nav item.
- **Data Dictionary:** A1 list with a review queue, A2 table detail, A3 impact check. The Platform team edits all modules and module PMs edit their own; Customer Support has read-only access.
- **A4 Health dashboard:** everyone with SC Admin access.
- **A5 Templates:** Customer Support. **A6 Smart parameters:** Platform team. **A7 PDF template layout:** Platform team.
- **Global dashboards:** Platform team and Customer Support.
- **Not in SC Admin:** the district's own PDF **title and subtitle**. District admins set those in **Settings → System Settings → Reports**.

**Global dashboards (Phase 3 in the brief, prototype phase 5)** are internal CyberSoft dashboards in SC Admin.
- Topics: Data Exchange, districts, licenses, and a customer map by ZIP code.
- They are built on saved Query Reports with the shared **widget + dashboard engine**: a 12-column grid of rows, dashboard filters passed to every widget, and drill-down to the rows behind a click.
- Each widget generates its own aggregate SQL around its dataset, so totals are never cut off by the row limit.
- District-facing Insights dashboards use the same engine later. They are not in this prototype's build order.

**Proof of concept data:** the System database, which also holds Data Exchange. This plan uses only that database.

---

## 2. Where it fits in the codebase

### What exists today
- **One shell.** `RoutesProvider.tsx` mounts every page inside `LayoutMen.tsx`, which is the Insights sidebar (`SidebarMenu.tsx`), the header, and a `max-w-[1600px]` content area. Its sidebar items are Workspace, Insights, Reports, AI Assistant, Usage, App Health and Settings.
- **No SchoolCafé-style page or component exists in the repo.** Everything is Insights-style Tailwind; only the `primary` color `#665AD8` is the SchoolCafé purple. The SchoolCafé frame and UI kit are new (2.3).
- **Reports Directory.** `pages/ReportsPage.tsx` renders `components/InsightsReports/*`.
  - Its data is an in-memory mock (`services/insightsReportService.ts`).
  - The source types are an enum in `types/ReportTypes.ts` (Custom, ManagedView, PowerBI, Insights, Download, Distributed); the prototype has no DQ type.
  - Badges come from `utils/reportUtils.ts`.
- **System Settings.** Settings → System Settings (`components/Settings/System/*`, data in `data/mockSystemSettingsData.ts`) is a grid of settings filtered by **module**. A "Reports" module already exists there.
- **Supabase.**
  - `lib/supabase.ts` creates a browser client with the anon key from `.env`, which is committed and holds only the URL and the anon key.
  - Edge Functions under `supabase/functions/` use the service role on the server.
  - Migrations in `supabase/migrations/` create tables in `public` with no RLS.
  - Only `feedbackService.ts` calls Supabase from the browser.
- **Reusable pieces:**
  - Onboarding primitives (`Drawer`, `ConfirmDialog`, `Tabs`, `EmptyState`, `Notice`, `Pill`, `Field`, `SectionCard`), plus `DataGrid`, `FilterCard`, `SearchSelect` and the button and input class strings.
  - Goals `ActionMenu` and `layerFocus.ts`.
  - `InfoTip`.
  - `components/Common`: `MultiSelectDropdown`, `DragReorderSelect`, `CollapsiblePanel`, `Toast`, charts.
  - `components/Downloading`: CSV, PDF via `@react-pdf/renderer`, and the export menu.
  - `recharts`, `zustand`, `date-fns`, `react-datepicker`.
- **Persona pattern.** Onboarding's "Viewing as" bar (`OnboardingDemoPage.tsx` with `domain/access.ts`) is the model for the role switcher.

### 2.1 Routes and nav (decided)

| Nav item (main sidebar) | Route | Shell | Notes |
| --- | --- | --- | --- |
| **SC Reports** (with **Query Reports** under it) | `/sc/reports/query-reports` (tabs: Query Reports, Templates) | SchoolCafé frame | Workspace overlay at `/sc/reports/query-reports/new` and `/sc/reports/query-reports/:id`. The overlay is driven by the route, so refresh and back work |
| **Queriosity** | `/queriosity` → `/queriosity/query/new`; `/queriosity/query/:id` | Insights shell (existing `LayoutMen`) | Hidden when the district's Show Queriosity switch is off |
| **SC Admin** | `/sc/admin/:tab` (dictionary, health, templates, smart-parameters, pdf-template, global-dashboards); `/sc/admin/dictionary/:table`; `/sc/admin/global-dashboards/:id` | SchoolCafé frame | Shown only to CyberSoft personas; ⚙ on the Query Reports list opens the same page |
| Reports (existing, **not renamed**) | `/reports` | Insights | Prompt 3 adds the Query Report source type |

**SchoolCafé frame:** the `/sc/*` routes render **outside** `LayoutMen`, matching the `sc-custom-reports-*` screenshots.
- The frame has the purple header with Quick Search, the district name, an icon rail, and the Reports module menu: Custom Reports, Managed View Reports, Power BI Reports and **Query Reports** as the 4th item. The first three are disabled placeholders.
- A "Back to Workspace" link returns to the Insights shell.

### 2.2 Changes to existing code (only what the brief and the PO call for)
- `RoutesProvider.tsx`: add the routes above.
- `SidebarMenu.tsx`: add the three nav items. SC Admin shows for CyberSoft personas only.
- **Reports Directory (Prompt 3, decision 94):**
  - Add `ReportSource.QueryReport` and a **QR** badge in a color no other type uses.
  - Add "Query Report" to the Source Type filter. Data Source shows "All" for QR rows.
  - View Configuration drops the Sharing card for QR and shows the plain-English configuration and the SQL.
  - Run Now runs the query and opens the existing viewer drawer.
  - Edit and **+ New Query Report** open Queriosity.
  - The container merges QR rows from the Query Reports service with the existing mock rows. The existing mock data stays as it is.
- **Settings → System Settings:** add rows. Their values come from `qr_app`, not the existing mock, so no existing setting changes.
  - **Queriosity** (new module): Show Queriosity, Chart view, Pivot view, per district, editable by CyberSoft personas only. Added in Prompt 3.
  - **Reports** (existing module): PDF report title and PDF report subtitle, per district, editable by district admins. Added in Prompt 2, where the Print/PDF export needs them.
  - The exact wiring into the System Settings grid and drawer is decided when that prompt reads those components.

### 2.3 New code (`src/features/queryReports/`)

```
engine/        pure TS, no React: dictionary access, query model, Visual→model, T-SQL emitter,
               Postgres emitter, SQL-mode parse/translate, scoping, safety checks, function catalog,
               smart-parameter resolver, widget SQL generator, demo clock. Fully unit-tested.
access/        personas and permissions in one module (can(persona, action, object)).
service/       queryReportsService.ts, the ONLY code that talks to Supabase (RPCs and qr_app tables),
               so production devs can swap it for the real API.
workspace/     shared workspace state (zustand) and hooks used by BOTH skins.
sc/            SchoolCafé frame, ui/ kit, list page, workspace overlay, drawers.
queriosity/    Insights skin: query page, Open panel, chart and pivot panels.
admin/         SC Admin tabs (SchoolCafé skin).
dashboards/    widget renderer, dashboard view and edit mode (shared engine; SchoolCafé skin for Global).
```

**The SchoolCafé UI kit (`sc/ui/`) is new**, built in Tailwind from the screenshots:
- outlined Material-style fields with floating labels and a red `*` for required;
- uppercase purple buttons;
- uppercase tabs with an underline;
- the collapsible Filters panel with RESET and APPLY;
- the grid with a ★ column, sortable headers, YES/NO badges, and pencil and ⋮ actions;
- yes/no radio groups, the toggle with an info icon, chip multi-selects;
- a right-side `ScDrawer`.

It reuses `layerFocus.ts` for focus and Escape handling.

**One workspace, two skins.** Q2 behaves "exactly as" SchoolCafé screens 3–5, so the workspace state, the Data panel model, the column, filter and summarize logic and the engine are written once.

**Dependencies:**

| Status | Packages |
| --- | --- |
| Approved now | `node-sql-parser` (T-SQL build only) and **CodeMirror 6** (`@codemirror/lang-sql` with the MSSQL dialect, autocomplete and lint markers) |
| Approved later | An Excel writer and a lightweight map library. Specific packages to be proposed to the PO when we get there |

---

## 3. Data plan on Supabase

### 3.1 Schemas and roles

| Schema | Holds | Exposed to the browser API (PostgREST)? |
| --- | --- | --- |
| `qr_demo` | Mirror of the System tables below, with **real table and column names** (quoted PascalCase, e.g. `qr_demo."DE_ImportHeader"."CreatedOn"`) | **No.** The browser reaches it only through the query RPC |
| `qr_app` | Saved objects, the Data Dictionary, the run log, settings | Yes. Plain tables, no RLS; the anon key can read and write them |
| `public` | RPC functions only (`qr_run_query`, `qr_reset_demo`) | Yes, `EXECUTE` only |

**Roles:**
- `qr_reader` (NOLOGIN) has `USAGE` on `qr_demo` and `SELECT` on the mirror tables only.
  - Column-level grants leave out blocked columns (for example `NF_User.Password`).
  - Blocked tables are not mirrored.
- `qr_run_query` is `SECURITY DEFINER` and owned by `qr_reader`, so whatever it executes runs with SELECT-only rights.
- `anon` and `authenticated` get `EXECUTE` on the RPC and no grants on `qr_demo`.
- No service key goes in the browser.

### 3.2 Query RPC

`public.qr_run_query(p_sql text, p_row_limit int, p_params jsonb) returns jsonb`. The steps:
1. It rejects input that is not a single statement starting with `SELECT` or `WITH` (defense in depth).
2. It runs `SELECT jsonb_agg(t) FROM (<p_sql> LIMIT p_row_limit + 1) t` with bound parameters.
3. It returns the rows, column names and types, `truncated`, and the duration.

**Timeout.** It comes from the API role's statement timeout (Supabase `anon` defaults to 3 s), because a `SET statement_timeout` on the function doesn't time the statement that called it. Phase 1 verifies this.

**Row limit.** The prototype uses a constant (placeholder 10,000) for "the system-defined row limit".

The run log is written by the service right after each run.

### 3.3 Mirrored System tables (30, fake rows only)

| Area | Tables (real names) | Why |
| --- | --- | --- |
| Districts | `PR_Region`, `PR_District`, `State` | RegionId is the tenant. District name, ZIP (map) and student counts |
| Sites | `PR_Site`, `PR_SiteType`, `PR_SiteTypeType` | Site and Site type smart parameters and cascading filters |
| Users | `NF_User`, `NF_UserStatus`, `NF_Role`, `NF_UserRole` | Owners, recipients, "Run by"; PII columns for the masking demo |
| Licenses | `PR_SCLicense`, `PR_SCLicenseModules`, `PR_SCLicenseStatus`, `PR_SCLicenseTypes` | Global "districts and licensing" dashboard |
| Import definitions | `DE_Import`, `DE_ConfigType`, `DE_Config` | Import catalog (Student, Adult, Direct Certification, SNAP, Site, Payments export) and each district's configured imports |
| Import runs | `DE_ImportHeader`, `DE_ImportStatus`, `DE_ProcessingMethod`, `DE_FileFormat` | One row per run: status, errors, exception count, file vs API, file format |
| Exceptions | `DE_ImportException` | Chained table (reached through `DE_ImportHeader`), the key QA case |
| Vendors and API providers | `DE_Vendor`, `DE_VendorRegion`, `DE_APIProvider`, `DE_APIProviderRegion`, `DE_APISource`, `DE_SISImport` | Flow 9 ("most common SIS provider"), runs by vendor |
| Schedules | `DE_ImportExportSchedule`, `DE_SchedulerFrequency`, `DE_IntervalType` | Scheduled imports per district |
| PII demo | `DE_UserImport` | Adult-import staging table with six PII columns (fake people) |

All 30 keep their full real column lists. SQL Server types map to Postgres as follows:

| SQL Server | Postgres |
| --- | --- |
| `int`, `smallint`, `tinyint` | `integer`, `smallint`, `smallint` |
| `bit` | `boolean` |
| `varchar(n)` | `varchar(n)` |
| `varchar(MAX)` | `text` |
| `datetime`, `datetime2`, `smalldatetime` | `timestamp` |
| `uniqueidentifier` | `uuid` |
| `decimal` | `numeric` |
| `date`, `time` | `date`, `time` |

Primary and foreign keys follow the workbook. A deterministic generator script (`scripts/qr-seed/`, fixed random seed) writes the seed SQL.

### 3.4 Fake data

**Three full districts**, each in a different time zone:

| RegionId | District | Time zone | Sites | School year 2026–27 |
| --- | --- | --- | --- | --- |
| 101 | Cedar Valley Unified | America/Chicago | 28 (Elementary, Middle, High, Central Kitchen) | Aug 12, 2026 – May 27, 2027 |
| 102 | Harbor Point Public Schools | America/New_York | 14 | Sep 8, 2026 – Jun 18, 2027 |
| 103 | Mesa Ridge School District | America/Denver | 9 | Aug 5, 2026 – May 21, 2027 |

**About 40 background districts (decided).**
- They have fake names and **real US ZIP codes** spread across states, so the map looks right.
- Each has region, district, license and import-run rows only (no sites or users), at about 1–2 runs a day: roughly 5,000 extra runs over the 90 days.
- **Only Global personas see them.** District personas are scoped to their own district.

**Current window, the 90 days to demo "today":**
- About **3,600 import runs** across the 3 full districts: Cedar Valley about 1,800, Harbor Point about 1,100, Mesa Ridge about 700.
- About 60% File and 40% API; about 70% student imports, 15% adult, the rest Direct Certification, SNAP, Site and Payments export.
- Status mix: about 88% Success, 6% Completed with exceptions, 5% Error, 1% Cancelled.
- One injected story: a 4-day API outage for one vendor in late November.
- About 8,000 `DE_ImportException` rows.

**Thin prior school year (decided).** SY 2025–26 (each district's dates, like the table above) gets about 10% of the current volume for the 3 full districts: roughly 1,500 runs, about 3 a district a week. "Last school year" and the year-rollover QA case then return data.

**Names:**
- Fictional vendor and provider names ("Northstar SIS", "Bridgeway Campus", "PayLane"), no real company names.
- Fictional people from a generated name pool, with `example.org` emails and 555 phone numbers, about 40 users per full district.
- CyberSoft users live in a fake internal region.

### 3.5 Scoping (no RLS)

The engine wraps **every table reference** in the query (4.4):
- A **Regional** table is filtered on `"RegionId" = ANY(:regions)`.
- A **Chained** table gets an `EXISTS` along its Data Dictionary `regionPath`.
- A **Global** lookup table is not wrapped.

`:regions` is the user's district, or the districts a Global user picked (one, several or all, including the background districts).

### 3.6 Saved-object tables (`qr_app`)

Every saved object has an id, a version and a scope (Mine, District, Global or Template). Visual and widget SQL is never stored; only SQL-mode text is.

| Table | Holds |
| --- | --- |
| `query_report` | The brief's Query Report object (id, version, name, description, product, scope, owner, module, database, mode, `visual`, `sql_text`, `parameters`, `views`, `default_view_id`, `pdf_template_id`, `template_origin`, `dependencies`, `health`, created and updated by and on, soft delete) |
| `query_report_favorite` | User and report (★) |
| `template` / `template_version` | Draft or Published, current version, a snapshot per published version |
| `widget` | The brief's Widget object |
| `dashboard` | The brief's Dashboard object |
| `distribution`, `schedule` | Distribute drawer fields (**the FTP password is never stored**) and scheduling |
| `run_log` | Every run: report, widget or dashboard; user; regions; trigger; status (including Blocked, with the reason); times; rows; truncated; executed SQL; error; `contains_pii`; file reference |
| `export_job` | Download full data queue: status, format, fake file link, ready time |
| `audit_log` | Entity, action, actor, time, before and after (View History) |
| `dd_table`, `dd_column`, `dd_relationship` | The seed (all 707 tables) plus a `mirrored` flag |
| `dd_override` | Hand-set values that win over the seed, with who, when, why, a lock, and a **PM review required** flag (3.7) |
| `dd_review_item`, `dd_scan` | Simulated schema-scan findings and the last scan time |
| `module_map` | Table → module (System or Data Exchange) |
| `function_catalog` | One row per function, plus its Postgres template |
| `smart_parameter` | A6 |
| `pdf_template`, `pdf_template_value` | One CyberSoft layout (A7, Platform team); each district's title and subtitle (Settings → System Settings → Reports) |
| `queriosity_settings` | Per district: show_queriosity, chart_view, pivot_view (all false by default). Shown in Settings → System Settings → Queriosity and mirrored in the prototype bar |
| `notify_list` | Per admin area: chosen user ids |
| `district_calendar` | Each district's time zone and school-year dates (prototype configuration) |

Queriosity's unsaved draft lives in `localStorage` per user.

### 3.7 Data Dictionary seed and overrides (decided)

- **The seed loads as is.** All 707 tables go in; `status: suggested` counts as Approved for the prototype. The source JSON file is not edited.
- **Overrides fix the Data Exchange gaps.** They are seeded into `dd_override`, each flagged **PM review required**, and they are listed in `docs/query-reports/feature-notes.md`, created in Prompt 1:

| Gap in the seed | Override |
| --- | --- |
| `DE_ImportHeader.CreatedOn` is Hidden, and it is the table's only run timestamp | Visible, friendly name "Run started". Duration = `UpdatedOn − CreatedOn` |
| Import names aren't reachable | Add link `DE_ImportHeader.ImportId` → `DE_Import.ImportID`, shown as `ImportName`. `DE_Import` becomes Global (district + support) |
| SIS providers are Support only | `DE_SISImport` becomes Global (district + support) |
| `DE_ImportHeader.Status` has no link | Add link → `DE_ImportStatus.ImportStatusID`, shown as `ImportStatus` |
| `DE_ImportHeader.RegionId` is "ID with no known link" | Show as name → `PR_Region.Name` (the scope column itself) |
| `DE_Config` is tagged Chained even though it has its own `RegionID` | Regional |
| No Meaning tags | **Date, Site, District, Site type, Vendor** at minimum, on the columns the flows use |
| No friendly names | Friendly names for the 30 mirrored tables and the columns the flows use |

- **Modules (decided).** The Module picker shows **System** and **Data Exchange**: `DE_*` tables are Data Exchange; `PR_`, `NF_`, `SYS_` and `State` are System. Both come from the System database.
- **Data panel scope (decided).** The Data panel and SQL mode offer only the 30 mirrored tables. SC Admin's Data Dictionary shows all 707.

---

## 4. Query engine

### 4.1 One model, two emitters (Visual mode)

```
Visual configuration (stored JSON, fields point at dictionary entries)
        │  build()  ← Data Dictionary (joins, show-as-name lookups, types, region paths)
        ▼
QueryModel (from, joins, select expressions, where tree, group by, having, order, top/percent, distinct)
        ├── emitTSQL(model)              → shown in View SQL (read-only + Copy), View Configuration,
        │                                  and used when the toggle converts the report to SQL mode
        └── emitPostgres(model, scope)   → executed via qr_run_query
```

- **Joins** come from dictionary relationships (including hand-added override links): the shortest path from the base table, with foreign keys preferred over suggested links. When there is more than one path, the user picks the link.
- **Show as name** columns get an automatic `LEFT JOIN` to the lookup's display column.
- **District name column.** When a Global user has more than one district in scope, a District name column is added automatically.
- **Calculated columns** are expression nodes built from `function_catalog` entries, which give each function's T-SQL form and Postgres template. Examples:

| T-SQL | Postgres |
| --- | --- |
| `LEN` | `length` |
| `ISNULL` | `coalesce` |
| `IIF` | `CASE` |
| `DATEADD` | interval arithmetic |
| `DATEDIFF(day, …)` | date subtraction |
| `DATEPART` | `extract` |
| `CHARINDEX` | `strpos` (arguments swapped) |
| `TOP n` | `LIMIT n` |
| `TOP n PERCENT` | a count-based limit |

- **`GETDATE()` / `SYSDATETIME()` resolve to the demo clock** in the district's time zone.
- **Types.** `bit` comparisons (`IsActive = 1`) become boolean comparisons using the dictionary type.
- **The formula editor** parses Excel-style formulas into the same expression nodes, checked against the catalog.
- **Widgets.** The widget SQL generator wraps the dataset model and adds the aggregate, GROUP BY, top N and dashboard filters.

### 4.2 SQL mode: T-SQL in, Postgres out

1. Parse with `node-sql-parser` (`database: 'transactsql'`). A parse failure means rejection.
2. Run the safety checks on the AST (section 5).
3. Rewrite the AST:
   - resolve names case-insensitively against the dictionary and emit them canonical and quoted;
   - turn `[brackets]` into quoted identifiers and `N'..'` into `'..'`;
   - remove `WITH (NOLOCK)`, with an info note;
   - map functions through the catalog;
   - turn `TOP` into `LIMIT`;
   - fix `bit` comparisons;
   - bind `@ParamName` placeholders;
   - wrap table references for scope (4.4).
4. Emit Postgres, plus a post-pass for the catalog templates.
5. The editor shows the user's T-SQL. The executed Postgres goes to the run log and to a "Prototype: executed SQL" disclosure.

**Risk:** node-sql-parser's coverage of T-SQL and the fidelity of its Postgres output. Phase 1 starts with a spike: about 40 test queries with golden outputs.

### 4.3 What SQL mode will NOT support in the prototype

These are rejected with "Not supported in the prototype". That message is different from "Blocked":
- recursive CTEs; `PIVOT`/`UNPIVOT`; `CROSS APPLY`/`OUTER APPLY`; `GROUPING SETS`/`ROLLUP`/`CUBE`;
- `DECLARE`, variables (other than `@Param` placeholders), temp tables, table variables, `TRY/CATCH`, control flow;
- `FOR XML`/`FOR JSON`, `OPENJSON`, `STRING_SPLIT`, `STRING_AGG ... WITHIN GROUP`;
- `CONVERT` style codes beyond 101, 103, 110, 112 and 120, and `FORMAT` with culture arguments or complex patterns;
- `COLLATE`, user-defined functions, sequences, full-text predicates;
- window functions beyond `ROW_NUMBER`, `RANK`, `DENSE_RANK` and `SUM`/`COUNT`/`AVG ... OVER (PARTITION BY ... ORDER BY ...)`; frame clauses only if the spike shows they translate;
- any T-SQL the parser can't read.

**Supported:** a single SELECT with joins, WHERE, GROUP BY, HAVING, ORDER BY, TOP, DISTINCT, CASE, subqueries, `UNION`/`UNION ALL`, non-recursive CTEs, the catalog's scalar functions, and the window functions above.

### 4.4 Scoping, applied to every table reference

Every FROM or JOIN item, including those inside subqueries, CTEs and each side of a UNION, is replaced by a scoped derived table that keeps the user's alias:

```sql
-- Regional
(SELECT * FROM qr_demo."DE_ImportHeader" WHERE "RegionId" = ANY($regions)) AS h
-- Chained (DE_ImportException → DE_ImportHeader, from regionPath + relationships)
(SELECT x.* FROM qr_demo."DE_ImportException" x
  WHERE EXISTS (SELECT 1 FROM qr_demo."DE_ImportHeader" p
                WHERE p."Id" = x."ImportKeyId" AND p."RegionId" = ANY($regions))) AS e
-- Global lookup: unchanged
```

A table with no Regional, Chained or Global scope is rejected for district users. `SELECT *` is expanded to the columns the user may see.

---

## 5. Query safety in the prototype

| Brief layer | Production | Prototype stand-in |
| --- | --- | --- |
| 1 Read-only login | Read-only login with DENY on blocked tables | `qr_reader` role (SELECT on mirror tables only, column grants leave out blocked columns; blocked tables not mirrored) and an RPC owned by `qr_reader` |
| 2 Parse, then allowlist | **ScriptDom on the server (production only)** | `node-sql-parser` (T-SQL) **in the browser**: exactly one statement; SELECT or a non-recursive WITH only; rejects INTO, writes, DDL, EXEC/`sp_executesql`, WAITFOR, OPENROWSET/OPENQUERY/OPENDATASOURCE, three- and four-part names, `sys.*` and `INFORMATION_SCHEMA`; functions must be in `function_catalog` |
| 3 Data Dictionary check | Server check | Tables must be in the dictionary, mirrored, approved and allowed for the user's audience. **Blocked** columns are rejected for everyone. **Hidden** columns are allowed for CyberSoft personas; for district personas they are rejected in the output but allowed in JOIN, WHERE and ORDER BY. **PII** columns are rejected without PII viewer. Columns are traced through aliases, derived tables and CTEs. The editor underlines problems as you type |
| 4 Scope and limits | Devs' sanitizer, row limit, timeout | The engine's per-table wrapping (4.4), `LIMIT limit+1`, the API role timeout |
| 5 Log the run | Run log | `qr_app.run_log`, including blocked attempts |

**Decided: the checks stay in the browser for the prototype, with no Edge Function.** The data is fake and the database role can only SELECT.
- Someone holding the anon key could still call `qr_run_query` with their own SQL and read fake rows from other fake districts. They could not write anything.
- `feature-notes.md` documents this as a production-only requirement: the checks run on the server with ScriptDom, and nothing checked in the browser is trusted.

The brief's 8 QA cases become **unit tests on the engine** in phase 1.

---

## 6. Mock users, role switcher, settings

**A prototype bar** on every Query Reports, Queriosity and SC Admin page, following Onboarding's PersonaBar. It contains:
- **Viewing as** (persona);
- **District** (district personas only: one of the 3 full districts);
- **PII viewer** (toggle);
- **Queriosity switches** for the current district (a mirror of Settings → System Settings → Queriosity, writing the same `queriosity_settings` row);
- **Demo clock** (section 7);
- **Reset demo data**.

Personas are stored with `zustand` (persisted). Every rule lives in `access/access.ts`.

**Query Reports permissions (decided).** The resource has the standard four permissions:

| Permission | Allows |
| --- | --- |
| View | Run saved reports, View Configuration, Recently Run Reports, Email Now |
| Create | + New, build and save new reports, Clone |
| Edit | Change any saved report in the district (edit pencil), and use SQL mode |
| Delete | Delete reports |

Owners get no extra rights; permissions decide.

| Persona (fictional name) | Scope | Query Reports | SC Admin and settings |
| --- | --- | --- | --- |
| District View-only | Own district | View | None |
| District Editor | Own district | View, Create (Visual mode only; can't change a report once saved). See 9.2 | None |
| District IT | Own district | View, Create, Edit (SQL mode), Delete | District admin for Settings → System Settings → Reports (PDF title and subtitle)? See 9.2 |
| Customer Support (Global) | Picks one, several or all districts | All four in every district; sees Hidden columns and raw IDs; saves for a district and sets a district owner | SC Admin: Data Dictionary (read-only), Health, Templates, Global dashboards. Edits Queriosity switches |
| Platform admin (Global) | All | All four | SC Admin: Data Dictionary (all modules, edit), Health, Smart parameters, PDF template layout, Global dashboards. Edits Queriosity switches |
| Module PM, Data Exchange (Global, part of the Platform team) | All | View | SC Admin: Data Dictionary (Data Exchange module only, edit), Health. Notified of changes in the module |

---

## 7. Fixed "today", time zone, school year

- **`QR_DEMO_NOW = 2026-12-09T14:15:00Z`**, a Wednesday: 8:15 AM in Cedar Valley (Central), 9:15 AM in Harbor Point (Eastern), 7:15 AM in Mesa Ridge (Mountain).
  - It sits on the same day as Goals' `DEMO_TODAY` and is separate from Performance Comparison's `DEMO_AS_OF_DATE`.
  - It lives in `engine/demoClock.ts` and is mirrored into the seed generator, so no run is later than "now".
- **Stored timestamps are UTC** (to confirm, 9.2). They display and resolve in the district's time zone (`district_calendar`). For Global users each row's times show in its own district's zone.
- **Smart parameters resolve in the district's time zone and school-year calendar:**
  - Today, Yesterday, This week and Last week (weeks start Monday; to confirm);
  - Last 7 days, Last 30 days, This month, Last month;
  - This school year (SY 2026–27), Last school year (SY 2025–26, now seeded thinly).
- **Demo clock override** in the prototype bar, for the QA cases near midnight and at the school-year rollover. It is off by default.

---

## 8. Build order

Each phase ends with lint, typecheck and tests (zero new errors in new and touched files) and a summary of changed files, tests and deviations.

| # | Phase | Delivers | Done when |
| --- | --- | --- | --- |
| 1 | **Foundation** | `feature-notes.md` (rules, decisions, seed overrides, the browser-checks gap); add `node-sql-parser` and CodeMirror 6; migrations (`qr_demo`, `qr_app`, roles, RPC, reset); seed generator and seed (3 full districts, about 40 background districts, prior year); dictionary load and overrides; module map; function catalog; engine (model, both emitters, SQL-mode parser and translator, scoping, safety checks, smart parameters, demo clock); `access.ts` and personas; prototype bar; nav items and empty routes; SchoolCafé frame and UI kit skeleton; Query Reports service | The 8 QA cases and about 40 translator golden tests pass; an RPC smoke test returns scoped rows for each district; T-SQL coverage spike reported |
| 2 | **SchoolCafé Query Reports** | Screens 1–12: list and Templates, workspace (Visual and SQL with the one-way toggle, Data panel, configuration, parameters, Table and Print, read-only View SQL with Copy, export), all drawers, favorites, run log, simulated distribution, email, full download; PDF title and subtitle in Settings → System Settings → Reports | Flows 1–8 work as each persona; Flow 9 works for Customer Support |
| 3 | **Queriosity + Reports Directory** | Q1–Q4, Insights-style drawers, saved views (widgets), Chart and Pivot behind the switches, draft handling; Settings → System Settings → Queriosity; QR source type in the Reports Directory | A report saved in one product opens in the other; switches hide features without deleting anything |
| 4 | **Admin** | A1–A7 with the decided access, impact check, simulated schema scan and nightly validation, health statuses, notify lists, template versions, PDF layout preview | Hiding a used column shows its impact, flags the reports that use it, and notifies their owners |
| 5 | **Global dashboards** | Widget and dashboard engine (D2–D4 in SC Admin), drill-down, the Data Exchange overview, districts and licenses, the customer map (map library proposed to the PO first) | The brief's four-widget Import runs example works end to end, with Show generated SQL on each widget |
| 6 | **Polish and handoff** | Excel export (package proposed to the PO first), WCAG 2.1 AA pass, empty states, a spec-traceability pass, known gaps in `feature-notes.md` | Handoff document reviewed |

---

## 9. Decisions and open points

### 9.1 PO answers (Dec 11, 2026)

| # | Topic | Decision |
| --- | --- | --- |
| 1 | SchoolCafé frame | SchoolCafé pages run in their own frame (header, icon rail, module menu) matching `sc-custom-reports-*`, outside the Insights layout |
| 2 | Nav | Add "SC Reports" (Query Reports under it), "Queriosity" and "SC Admin". The existing Reports item stays as is; Prompt 3 adds the Query Report source type to it |
| 3 | Charts in SchoolCafé | Never Chart or Pivot in SchoolCafé Query Reports. No premium flag; the Queriosity switches replace it. The only SchoolCafé charts are the internal Global dashboards in SC Admin |
| 4 | Permissions | View: run, View Configuration, Recently Run Reports, Email Now. Create: + New, build and save new, Clone. Edit: change any saved report in the district, and SQL mode. Delete: delete. Owners get no extra rights. Customer Support has all four in every district |
| 5 | SC Admin access | CyberSoft roles only. Data Dictionary: Platform team (all modules) and module PMs (their modules) edit; Customer Support read-only. Health: everyone with SC Admin. Templates: Customer Support. Global dashboards: Platform team and Customer Support. PDF title and subtitle: district admins, in Settings → System Settings → Reports |
| 6 | Where checks run | In the browser for the prototype; no Edge Function. The gap goes in `feature-notes.md` as production-only (ScriptDom on the server) |
| 7 | Background districts | About 40, Global only, fake names, real US ZIP codes |
| 8 | Prior school year | Add a thin SY 2025–26 |
| 9 | Queriosity switches | Home: Settings → System Settings → Queriosity, per district, editable by CyberSoft roles. Mirrored in the prototype bar |
| 10 | Dependencies | node-sql-parser and CodeMirror 6 now. An Excel writer and a lightweight map library later, with the specific packages proposed first |
| 11 | View SQL | Read-only with Copy. The Visual \| SQL toggle converts the same report to SQL mode, one-way, with a warning. No separate "Edit as SQL" copy |
| 12 | Hidden columns | Visible to CyberSoft roles only. Blocked columns are never visible to anyone |
| 13 | Seed overrides | Add them: run timestamp visible, import names and SIS providers visible, Status linked to its lookup, Meaning tags (Date, Site, District, Site type, Vendor at minimum). Each marked "PM review required" and listed in `feature-notes.md` (3.7) |
| 14 | Modules | The Module picker shows System and Data Exchange, both from the System database |
| 15 | Data panel | Only the 30 mirrored tables. SC Admin's Data Dictionary shows all 707 |

### 9.2 Still open (none blocks Prompt 1)

These are small follow-ups that came out of the answers, plus points from the first draft that weren't covered. Each has the default I'll use unless you say otherwise:

| Point | Default |
| --- | --- |
| **District Editor persona.** With decision 4, Create without Edit means an Editor can build and save new Visual reports but can't change them after saving, and can't use SQL | Keep it that way (View + Create, no Delete), since it shows the permission split. Alternatively, View + Create + Edit + Delete and drop the IT persona's distinction |
| **District admin for the PDF title and subtitle.** None of the six personas is a "district admin" | District IT also holds the district admin right for Settings → System Settings → Reports |
| **Module PMs in SC Admin.** Decision 5 lists Customer Support and the Platform team | Module PMs count as part of the Platform team, limited to their module's Data Dictionary plus Health |
| **"PM review required" in the seed** | Recorded on the override rows seeded into `dd_override`; the source JSON file stays unchanged |
| **"Students served yesterday"** (decision 84's headline card) isn't in the System database | Use "Students enrolled" (`PR_District.NSLPStudentsCount`) and note the gap |
| **SQL-mode parameters** aren't defined in the brief | Detect `@ParamName` placeholders and list them in a Parameters drawer (label, type, smart default, required), using the same parameter object as Visual mode |
| **Map coordinates** | A static ZIP-to-coordinates lookup for the seeded ZIPs (a frontend constant, labeled as a prototype stand-in) |
| **Simulated delivery** | Email, Inbox, FTP and schedules write `run_log`, `export_job` and an in-app inbox list. FTP "Test connection" is a fake success or failure. A "Run due schedules now" demo button stands in for the background job |
| **Row limit** | Placeholder 10,000 until the real system value is known |
| **Timestamps** | Stored as UTC. To confirm how SchoolCafé stores `datetime` |
| **Week start** for This week and Last week | Monday |

### 9.3 Approach notes

- **Record the seed issues in the dictionary itself.** The Data Dictionary fixes live in `dd_override` with a reason, not in the seed file. The prototype then shows why the PM review matters, and the seed stays untouched.
- **Write the workspace once.** Build the shared workspace and engine first and treat the Queriosity skin as presentation only.
- **Start the SQL-mode work with the parser spike.** Run it before any UI in phase 1, so any T-SQL gaps narrow the "supported" list on day one.

---

## 10. Prompt 4 plan (Admin), written Dec 18, 2026

Scope: step 0 fixes 24–35, then SC Admin A1–A7, report health and the run log. Everything below follows the brief's "Screens: Admin" and "Report health"; deviations are listed at the end.

### 10.1 Step 0 (fixes and decisions)
24 Queriosity off keeps Query Reports in the Reports Directory with Run Now (Table only); only Edit and "+ New Query Report" hide. 25 Open panel search covers all visible reports and all templates. 26 Chart and pivot headers show the rows the view used and drop the "Preview" badge. 27 Legends: dark gray text, colour only in the swatch; chart text and colours checked for WCAG AA with a pure contrast function and a test. 28 View Configuration lists saved views. 29 Section label "SUMMARIZE", toggle "Group and total the rows". 30 Template icon in the Open panel. 31 Date-range parameters are labelled "Run dates" or the field's name. 32 Map bubble-size legend and tooltip. 33 Pivot export "Pivot as Excel". 34 District Editor gets the Edit permission (`access.ts`, `personas.ts`, `qr_app.persona`, tests, feature-notes). 35 Migration `20261218165500` recorded (done before this prompt started).

### 10.2 Database (one migration, `qr_admin`, plus a seed function called by Reset demo data)
- `qr_app.persona` gains `admin_tabs` and `dictionary_access`; every `qr_admin_*` function checks them (`qr_app.require_admin(ctx, tab)`), so the UI is not the only gate. Module PMs can change only their module's tables.
- `dd_table` gains `reviewed_by`, `reviewed_on`. Rule edits are `dd_override` rows (`admin:<table>[.<column>]`, `locked`), merged by the engine on the next load, so no redeploy. Approve and Block change `dd_table.status` and resolve review items.
- `query_report` gains `turned_off`. Health (`health` jsonb) and the dependency index (`dependencies`) are written by the validation run.
- Functions: dictionary list, save rules, set table status, impact, scan (compares the mirrored `qr_demo` schema with `dd_column`), review queue, health summary and lists, save health, reassign owner, turn off, notify lists, run log, templates admin, smart parameters, PDF template.

### 10.3 Pure TypeScript (engine and workspace)
`engine/health.ts` (compile a report as a district user and as CyberSoft: Healthy, Needs attention, Broken, with reasons and the dependency index), `engine/impact.ts` (what a rule change does to each report: Broken or Needs attention), `workspace/adminModel.ts` (dictionary rows, filters, counts, review queue). Nightly validation runs in the browser with the same engine (production: server, SQL Server describe); the prototype's "Run due schedules now" runs it first, and a Broken report skips its send and notifies its owner.

### 10.4 UI (`sc/admin/`, SchoolCafé grid, drawer and filter kit; no new pop-ups except small confirmations)
Entry: the admin icon at the top right of the Query Reports list. Tabs by persona: Data Dictionary (A1 list with All tables | Review queue, filters, multi-select Approve and Block; A2 full-page table detail with Columns, Relationships, Used by, History; A3 impact drawer), Health (A4 cards and lists, Scan now, Validate now, notify list picker, orphan actions Reassign owner, Turn off, Delete), Run log, Templates (A5), Smart parameters (A6), PDF template (A7). Health status is shown in the report lists.

### 10.5 Seed cases
A report that breaks after a column is blocked, a report owned by a disabled user, a report never run, and review-queue items (a new column found by the scan, plus tables still Suggested that need PM review).

### 10.6 Deviations from the brief (reasons in the report)
The admin works on the 32 mirrored tables (the other 675 aren't in the prototype). Validation compiles in the browser. "Turn off" stops a report's schedule and distribution (the brief says Delete; Delete stays available). The scan compares the mirrored schema with the dictionary; there is no source system to scan.

---

## 11. Prompt 5 plan (Global dashboards), written Dec 19, 2026

Scope: step 0 fixes 36–46, then SC Admin → Global dashboards (D1–D4 of the brief, using the three saved objects and their JSON). Decisions made here, all within the brief:

- **No new library.** The layout editor uses native drag and drop (move a widget to another cell or row) and pointer dragging on a handle (resize across the 12 columns). The brief's row-and-cell layout (`layout.rows[].cells[{span, widgetId}]`) is kept, so drag and drop changes only how it is edited.
- **Same engine as Run Now.** A dashboard widget is a row of `qr_app.widget` over a Query Report. Its data comes from `workspace/widgetData.ts` (the aggregate runs in SQL over the report's own T-SQL, scoped and checked like any query). `workspace/dashboard.ts` (pure) turns the dashboard's filters into each widget's query context: the District filter sets the districts, the Date filter fills any date parameter whose meaning is Date, and a filter can apply to named widgets only (`appliesTo`).
- **Parallel and isolated.** Every widget loads on its own (one query each); a failing widget shows its own error and a Retry, and the others keep going.
- **Database.** `dashboard` gains `description` and `last_refreshed_on`. `qr_admin_*` functions for list, get, save (optimistic version), clone, delete (soft), view picker and "refreshed" all check `qr_app.require_admin(ctx, 'global-dashboards')`, so only Customer Support and Platform admin pass. Reset demo data restores the three seeded dashboards (`qr_seed_dashboards()`).
- **Seeded datasets.** Four Global (all-district) Query Reports with saved chart, pivot and card views feed the dashboards: import runs, exceptions by field, licensed modules by district and enrollment. The map comes from the existing "Districts by ZIP".
- **UI.** `sc/admin/dashboards/` in the SchoolCafé grid and drawer kit: list (D1), view (D2), editor (D3), view picker drawer (D4). The canvas uses the Insights chart components. Unsaved-changes warning on leave (link click, browser unload). Delete asks first in the small confirmation dialog.
- **Not in this prompt:** Export PDF, Email Now and Distribute for dashboards, Insights Mine and District dashboards, auto-refresh timers (a Refresh button reloads every widget), filters beyond District and Dates.

---

## 12. Prompt 6 plan (polish and handoff), written Dec 20, 2026

Last build prompt. Order: step 0 fixes 47–54, then the polish passes, then the handoff documents and the final screenshot set.

- **Step 0.** 47 the owner message follows the report's health (Broken says it no longer works). 48 the dashboard list shows the same "last refreshed" as the view (the seed carries the demo time). 49 and 50 chart category labels are all drawn (angled or shortened, full name on hover and in a data table) and count axes use whole numbers. 51 PII is a tag, not a health status (`engine/health.ts` returns `pii`; the lists and Health show a PII tag; a Hidden column still needs attention, so one seeded report shows that case). 52 one filter line, "Dates apply to N of M widgets.", and a widget footer that says when a filter doesn't apply. 53 the district picker is one alphabetical list with search. 54 the dashboard description is a multi-line box.
- **Accessibility.** No new library (an axe install would need asking). A small Playwright audit script (scratch, not shipped) walks every key screen as each persona and reports unnamed buttons, links and fields, low-contrast text (WCAG AA, using `insights/contrast.ts`), missing focus styles and keyboard traps; what it finds is fixed and listed in handoff.md. Charts get a text alternative: a title plus a summary line (`insights/chartSummary.ts`, pure and tested) and a "Show as table" toggle.
- **States and wording.** Every list, grid, drawer and widget gets a loading, empty and error state (audited screen by screen). One wording pass: formats, health statuses, permissions, buttons and toasts use the same names everywhere; technical text (raw ids, "prototype" jargon, SQL error text) leaves user-facing screens.
- **Clean-up.** No TEMPORARY code, unused files or debug logging (grepped). Reset demo data is run for real and checked: inbox, history, run log, dashboards and dictionary rules come back to the seeded state. Stray dashboards are soft-deleted by the seed (no delete statements, so no approval is needed).
- **Handoff.** `handoff.md`, `demo-script.md` and `screenshots/final/` (one per key screen, named by the brief's screen id).
