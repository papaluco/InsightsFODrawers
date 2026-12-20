# Dynamic Query — Feature Brief & User Flows

Dec 7, 2026 · @Johnathon

## Vision

Dynamic Query is a single-screen SchoolCafé workspace where district users and Customer Care build, run, visualize, save and distribute queries against any module's data, without waiting on someone to build or extend a view.

- **The problem it solves:** Custom Reports depends on a small set of dev-built views. Users ask for a report with columns A, B and C, the view only has A and B, and nobody adds C. Districts have asked for this for five years.
- **Who it serves:** Customer Care is the main power user today, but Customer Care has asked that districts be able to build their own reports. District IT power users want raw SQL. The design serves both, not only Customer Care.
- **How it differs from Custom Reports:** live schema instead of fixed views; one screen instead of a stepper; governed by a Data Dictionary instead of view-by-view dev work.
- **How it differs from PrimeroEdge's version:** PrimeroEdge has a raw SQL text box, a results grid and save. Dynamic Query adds the builder, the Data Dictionary, PII and tenant enforcement, visualizations and distribution.
- **SchoolCafé vs Insights:** SchoolCafé is build it, run it, let it rip, with one report screen per type. Insights later adds AI interpretation of the results in a chat, on an integrated report screen, once the data lake exists.
- **What customers ask for, in order:** (1) building their own reports, (2) downloading their data, (3) visualizations, which are mostly CyberSoft's differentiator against competitors. 80–90% of district users can't write SQL, and Customer Care relies on one SQL expert, so Visual mode must let anyone click their way to a report.

## Decision log

Seventy-seven decisions are settled as of 2026-12-07. Anything not listed here is still open (see Open questions).

| Area | Decision |
| --- | --- |
| Distribution | Dynamic Query becomes the 4th report type beside Custom Reports, Power BI and Managed View reports. Every entry point produces a dataset; scheduling, execution and delivery reuse the existing distribution framework unchanged. |
| Parameters | Reuse the Custom Reports parameter engine, including smart parameters (this year, last week, all sites). |
| Data source | No dependency on dev-built views. Queries hit base tables in each module database, directly or through a replica; the dev team decides which per table. |
| Databases | Every query targets one module database (Production, Accountability, System, Data Exchange, and so on). Cross-database joins are parked: each module has what it needs for its own reporting. |
| Data lake | No dependency on the Insights data lake. Design the target database as a pluggable data source so the data lake can be added later. |
| Platform | All module databases are SQL Server. |
| Data Dictionary | A dynamic schema with a rules layer decides what is visible, hidden, PII, resolved to a name or blocked. It is not a pseudo view. |
| Data Dictionary ownership | The Platform team and product managers own tagging; each PM manages their own module. Devs do not do this work. |
| New schema | New tables and columns stay hidden until someone approves them in a review queue. |
| IDs | District users never see raw IDs (site, user, district); IDs resolve to names through lookup tables. Customer Care can see raw IDs. |
| PII | Follow the Custom Reports pattern: flag PII and check the running user's PII viewer role at run time, now at column level. |
| Tenant scope | District users are locked to their RegionId. Global (CyberSoft) users pick one, several or all districts. State-level multi-tenant is out of scope. |
| Flows | Two ways to build on one screen: a visual builder and a SQL editor. Builder to SQL is one-way. |
| No stepper | The builder is not a wizard or stepper. Everything happens on one screen, with no click-throughs. |
| Raw SQL | Users can paste SQL from devs or others and run it directly. |
| AI | AI is optional behind a feature flag. Nothing depends on it. |
| AI in SchoolCafé | The AI guides the user, writes the query from the schema and runs it. |
| AI in Insights | Same engine, plus a chat that interprets the results. |
| Users | Customer Care is the main power user. Districts must be able to build their own reports. |
| Product placement | Both. SchoolCafé Reports gets Custom Reports parity with no visualizations. Insights gets the premium version: visualizations plus personal and district boards, later on the data lake. |
| Distribution formats | The distribution framework sends PDF and tab- or other-delimited files. Charts go out as PDF, data as a delimited file. |
| Visualizations | Chart and Pivot are built behind an on/off flag: off in SchoolCafé Reports, on in the Insights premium version. |
| Chained tables | Tables with no RegionId (for example Item → Menu → District) are scoped through their chain to RegionId. The Data Dictionary records each table's chain. |
| Row limits | Reuse the row-limit injection Custom Reports already does. Tell the user when results are cut off at the limit. |
| Sharing | No sharing feature. Access follows roles and permissions. Customer Care publishes the global CyberSoft templates. |
| Run log | Keep a log of query runs. No Freshdesk ticket is required. Usage tracking and reporting is a separate feature conversation. |
| SQL editor for districts | District users get the SQL editor through the Edit permission. RegionId is enforced by the devs' existing sanitizer, plus our own checks for dangerous SQL. |
| Permissions | One resource with the standard four. View runs saved reports, Create builds and saves, Edit opens the SQL editor, Delete removes reports. Templates and the Data Dictionary get their own resources. |
| Saved report visibility | Everyone in the district whose role has View sees the district's saved reports. |
| Row limit | Use the system-defined row limit already in place; no new number is set here. |
| Licensing | Premium is switched on per district through a system setting, off by default in SchoolCafé. Any Insights setting will be decided later. |
| Boards | A new Insights Reports dashboard with Mine and District views (one or both). The existing Insights dashboards are left alone. |
| Naming | The feature is called Query Reports. The mode toggle reads Visual \| SQL. |
| Query safety | Requirements, not implementation: every query passes the five layers in Query safety. Required tools: ScriptDom on the server, node-sql-parser in the browser. |
| Phasing | Four phases. Foundations (Data Dictionary, Query safety) are the first stories of Phase 1, not a separate phase. |
| Downloads | Reports and dashboards download as PDF, and data as delimited files. PDFs support a custom header and footer, on downloads only. |
| Module Reports page | One Reports page per module: pick a template or your own report, it loads in place, and you can save a copy to customize. |
| Coexistence | Query Reports and dashboards live alongside Custom Reports and Power BI reports. Nothing is retired or replaced. |
| Time zone and school year | Smart parameters resolve in the district's time zone and school-year calendar. |
| PII exports | PII is checked per recipient, every export containing PII is logged, and the PDF footer prints "Contains student PII" automatically. |
| Performance | Replica load, timeouts, concurrency, caching and performance testing are owned by the dev team, outside this project. |
| Report health | Dependency tracking, impact checks, schema scans, nightly validation, health status and notifications, managed from an admin health dashboard. Module PMs are notified of changes in their module. |
| Mobile | Its own epic: Query Reports and dashboards appear in the mobile Reports section with the other report types. |
| Print layout | In scope: a Print tab with rows grouped under headings, subtotals and page breaks. It's the PDF layout. Saved reports keep a list of views. |
| Usage reporting | Later: a usage dashboard built on the dashboard engine, fed by the run log. |
| PDF templates | One CyberSoft HTML template with placeholders, as in Custom Reports and Power BI. Districts set their own values (title and subtitle text) so exports show the district's name, never SchoolCafé branding. |
| Notify lists | Admin notifications go to a configurable list of chosen users, not hard-coded recipients. |
| Accessibility | ADA compliance is required, measured against WCAG 2.1 AA. |
| Orphaned reports | Shown on the admin health dashboard: never run, owner disabled or deleted, district decommissioned. |
| Drill-down | In scope, generic and configuration-only: rows behind a click by default; optional drill paths and drill-to-report. |
| Menu placement | SchoolCafé: 4th item in the Reports module menu. Insights: Queriosity, its own sidebar item next to Reports. Prototype: "SC Reports" and "Insights Reports" in the main menu. |
| Success metrics | Defined later, in the BRD. |
| Function catalog | Visual mode offers every practical T-SQL scalar function by category, from one data-driven catalog that also feeds autocomplete, the allowlist and the AI. |
| Smart parameters and cascading filters | Carried over from Custom Reports, driven by column meanings and relationships in the Data Dictionary. Filters narrow each other. |
| AI for Customer Care | When AI ships, it is on by default for CyberSoft's own Customer Care users; districts follow the feature flag. |
| Full data export | "Download full data" ignores the row limit, which applies to on-screen display only. The user is told it's a big download; the export is queued, runs in the background and is saved to Azure Blob Storage. The user gets a toast with a link, an inbox message and an email from a template, and a download tracker on the report screen. Reuses the existing Insights reports pattern. |
| Long-running queries | Cancel button, option to run in the background with a notification, and a "data as of" timestamp for replica data. |
| Change history | Standard audit trail: every add, edit and delete of a report, template or dashboard is logged, with View History on each. |
| Packaging | SchoolCafé Query Reports are available to every district. Insights visualizations and dashboards are premium. |
| PrimeroEdge | Out of scope. A possible future full port once SchoolCafé is live in production. |
| Dashboard edit rights | Users own their Mine dashboards. District dashboards need the district Edit permission. Global dashboards (Data Exchange, licensing) get a dedicated role. |
| Launch scope | Start fresh, no carried-over templates. Proof of concept on the System team and Data Exchange databases: imports and exports, districts and licensing, global presence. Front office follows, then other modules. |
| Map widget | A map widget type showing districts by ZIP code, for the global presence dashboard, alongside headline cards such as students served yesterday. |
| Data Dictionary seed | The rule-generated seed for the System database is accepted as is for the prototype. A PM review of its tags is required before production. |
| Page shape (SchoolCafé) | Query Reports matches the other three report pages: a list page with filters, favorites and an actions menu. + New, or opening a report, launches a full-page overlay with the workspace (configurator on top, results below). |
| Drawers, not modals | Secondary screens (save, distribute, parameters, history) open in drawers, following the SchoolCafé pattern. |
| No Add New button | The page opens ready to build. Save creates the report. Distribute requires a save first. |
| Admin entry | A settings icon in the top right, visible to the Customer Support role, opens the admin page. |
| One database for both products | Insights has no database of its own: reports, widgets, dashboards and the Data Dictionary are saved in SchoolCafé's database. Anything made in one product appears in the other, except where a product hides something (such as visualizations in SchoolCafé). |
| No sharing | No Sharing step or Shared flag. Saved reports are visible to district users whose role has View. |
| Report groups | Not in scope. Running several reports under one shared distribution is parked for a later decision. |
| Insights analysis page | Building and exploring in Insights happens on its own sidebar item, separate from the Reports Directory. It opens ready to query with nothing saved; Save is optional. It holds the full builder with Table, Chart, Pivot and Print, and later the AI features. Dashboards are not part of it. Named Queriosity. |
| Reports Directory | Query Report becomes a new source type (badge QR, distinct from PrimeroEdge's DQ), run and managed like the other types. Data Source shows "All". View Configuration drops the Sharing card. + New and Edit open the analysis page. |
| No charts in SchoolCafé | SchoolCafé Query Reports show Table and Print only, for every role, like the other report types. SchoolCafé uses the widget engine only for the internal Global dashboards in the admin module. |
| Global dashboards live in SchoolCafé admin | Internal Global dashboards (Data Exchange, districts, licenses, customer map) live in the SchoolCafé admin module, for CyberSoft staff only, built on pre-configured queries with the same widget and dashboard engine. District-facing charts and dashboards live in Insights. |
| Queriosity settings | A Queriosity section in the district system settings with yes/no switches: Show Queriosity, Chart view, Pivot view (more can be added, such as SQL mode or AI). Set by CyberSoft, off by default. Turning a switch off hides the feature without deleting anything saved. Pricing and licensing are decided later from real usage; these switches replace a single premium flag. |
| Template publishing | No review step. Anyone with the Customer Support role creates, edits and publishes templates directly, as today. |

## User flows

Every flow runs on one screen and ends in the same place: a result set the user can read, chart, save, schedule or publish. The user never has to choose between "just run SQL" and "narrow it down" before starting: both are on the screen, and the user moves between them with one toggle.

&#91;embedded content: Dynamic Query flow · 4 entry points, 1 check, 4 outcomes\]

However a query starts, it passes the same rules check before it returns data, and every saved or scheduled report is checked again against whoever runs or receives it.

These are the SchoolCafé flows. Screen numbers refer to Screens: SchoolCafé Query Reports. Queriosity flows in Insights will be added when that page is designed.

### Flow 1: Quick answer, nothing saved

1. On the Query Reports list (screen 1), click **+ New**. The workspace (screen 3) opens empty, in Visual mode.
2. Pick the module.
3. Check fields in the Data panel and add filters. If AI is on, type the question instead; the AI fills the same controls so the user sees what it chose.
4. The preview updates as the configuration changes. **Run** executes the full query.
5. Export if needed, then close. Closing warns that the query isn't saved.

### Flow 2: Paste and run (Customer Care, district IT)

1. **+ New**, pick the module, switch to **SQL**.
2. Paste the query and click **Run**.
3. Query safety checks run first. A blocked query says which column or statement and why, for example "SiteId is hidden; use Site name".
4. Results show as in Flow 1.

### Flow 3: Save and reuse every week

1. Build the query (Flow 1 or 2).
2. On the date filter, turn on **Use parameter** with the smart default Last week (screen 5).
3. **Save** (screen 6): name, description, owner.
4. Each week, find it on the list (★ or search) and choose **Run**. The workspace opens in the saved state with the configuration collapsed. Adjust parameters and run.
5. The **Print** tab gives the PDF layout with the district's header and footer.

### Flow 4: Schedule and distribute

1. Open a saved report and click **Distribute** (screen 7). A new report is saved first.
2. Fill in Distribution (format, Email, Inbox, FTP) and Scheduling (once or recurring, days, time).
3. At each run, PII and district access are checked against each recipient.
4. Every run appears in **Recently Run Reports** (screen 10), with the file available to download again.

### Flow 5: Email Now

1. From the actions menu or the workspace header, choose **Email Now** (screen 8).
2. Pick recipients, subject, message and format, then Send. The report runs, the file is saved, and the recipients get a link.

### Flow 6: Customer Care builds for a district

1. A Global (Customer Support) user opens **+ New** and picks the district in the District control.
2. They build and test against that district's data, then **Save**, setting the owner to a district user when the report is theirs.
3. The report appears on that district's Query Reports list.
4. A report useful to every district becomes a CyberSoft template from the **Templates** tab (screen 2).

### Flow 7: Start from a template

1. Open the **Templates** tab and pick a template.
2. **Run** it as is, or **Clone** it. The clone opens in the workspace as the user's own saved report, ready to change.

### Flow 8: Download full data

1. In the workspace, open **Export** and choose **Download full data** (screen 12).
2. Confirm. The export runs in the background with no row limit.
3. A toast with a link, an inbox message and an email arrive when the file is ready. The run is listed in Recently Run Reports.

### Flow 9: Usage question across districts (internal)

Example: "What's the most common SIS provider, and how many imports run a day?"

1. A Global user opens **+ New**, sets District to All and the module to Data Exchange.
2. Fields: SIS provider, District (shown as a name), Import runs. Summarize: Count by SIS provider.
3. A District name column is added automatically whenever more than one district is in scope.
4. Saved queries like this one feed the internal Global dashboards in the SchoolCafé admin module.

Proposed acceptance test for v1: a question like this takes under a minute.

## Visual mode capabilities

Visual mode covers everyday report building, including joins, Top N, summaries and transformations, without writing SQL. Anything beyond this list goes to SQL mode.

| Capability | How the user does it | SQL it generates |
| --- | --- | --- |
| Joins | Pick fields from related tables; the Data Dictionary knows how tables link | JOIN … ON from dictionary relationships |
| Filters | Conditions with AND/OR groups and smart parameters | WHERE |
| Summarize | Count, count distinct, sum, average, min, max, grouped by fields | GROUP BY and aggregates |
| Filter a summary | "Sites with more than 100 exceptions" | HAVING |
| Sort and Top N | Sort by any column, keep the top or bottom N rows | ORDER BY, TOP |
| Map values | "If A, Apple; if B, Banana; otherwise Other" | CASE WHEN |
| Buckets | Number ranges such as 0–99, 100–499, 500+ | CASE WHEN on ranges |
| Text | Trim, upper or lower case, combine columns, left or right characters, replace | TRIM, UPPER, CONCAT, LEFT, REPLACE |
| Dates | Extract a part (month, weekday), days between dates, add days | DATEPART, DATEDIFF, DATEADD |
| Numbers | Round, math between columns | ROUND, arithmetic |
| Blanks | "If blank, show …" | COALESCE |

- **Two ways to add a calculated column:** point-and-click transforms (the table above), and a formula editor with Excel-style formulas such as IF(\[Status\]="A", "Apple", "Other") for power users.
- **Both draw on the function catalog below.** Anything outside the catalog is rejected, so Query safety still holds.
- **Display formatting is a column setting, not a transform:** date style, number format and currency change how a value looks, not the query.
- **SQL mode only:** UNION, subqueries, CTEs, window functions (running totals, rank) and pivoting in SQL.

### Function catalog

Visual mode offers every built-in T-SQL scalar function where practical, the way Custom Reports did, organized into menus by category.

- **Included categories:** text (string), date and time, math, conversion (CAST, CONVERT, TRY\_CONVERT, FORMAT), logical (IIF, CHOOSE, CASE), and blanks (ISNULL, COALESCE, NULLIF).
- **Excluded:** functions that read or change server state or security: system, metadata, security, configuration, cursor, cryptographic and rowset functions. Aggregates live in Summarize, not in the catalog.
- **One catalog, four uses.** The catalog is a data table (function, category, arguments and their types, return type, plain-English description, example). It drives the Visual mode menus, formula-editor autocomplete, the Query safety allowlist, and the AI's list of allowed functions. Adding a function is a row, not code.

### Smart parameters and cascading filters

Smart parameters from Custom Reports carry over, driven by the Data Dictionary instead of hard-coded column names.

- **Columns get a meaning in the Data Dictionary,** such as Site, Date or District. When a dataset contains a Site column, the user is offered the Site smart parameters automatically, including site type or group, for example "All elementary schools".
- **Filters cascade:** picking a module limits the available data; picking a district limits the Site list; picking a site type limits the Site list to that type.
- **Relationships come from the dictionary,** for example Site → Site type through its foreign key, so no filter is hard-coded.

## Visualizations

Chart and Pivot are built in but sit behind an on/off flag: off in SchoolCafé Reports, on in the Insights premium version. When on, every result set can be shown three ways, Table, Chart or Pivot, and the view the user leaves it on is saved with the report. This is closer to the quick visuals in Power BI or Metabase than to Excel Power Pivot: there's no separate data model to build, because the query *is* the model.

### How it works

1. The query returns a result set.
2. The Chart tab looks at the column types and suggests a chart.
3. The user can change the chart type, X axis, Y value, series and aggregate (sum, count, average, min, max).
4. The Pivot tab cross-tabs the same result set: rows, columns and values, the part of Power Pivot people actually use.
5. Save stores the query **and** its chosen view. A report can keep several named views, for example "Table" and "Weekly trend".

### Suggested chart by result shape

| Result shape | Suggested chart | Example |
| --- | --- | --- |
| A date and a number | Line | Meals served per day, last 30 days |
| A category and a number | Bar, sorted | Exceptions by site |
| Two categories and a number | Grouped bar or heat map | Meals by site and meal type |
| Parts of a whole | Stacked bar | Free, reduced and paid share by site |
| A single number | Number tile | Total imports run this week |
| Two numbers per row | Scatter | Participation rate against enrollment by site |

### Rules

- **Charts run on the result set, in the browser.** No new backend is needed beyond the query itself. A React charting library fits the SchoolCafé stack.
- **Big results get a nudge to summarize.** Past a row cap (to be set by the devs), the Chart tab asks the user to add a Summarize step instead of trying to plot every row.
- **Governance carries through.** Hidden columns never reach the chart. PII columns appear masked for non-PII viewers, the same as in the table.
- **AI, when on,** picks the chart and writes a one-line title for it. In Insights, it also explains what the chart shows.

### Where charts go after they're saved

- **Revisit:** open the report and it lands on its saved chart with fresh data (Flow 3).
- **Distribute:** the distribution framework sends PDF and delimited files, so a scheduled report can send its chart as a PDF and its data as a delimited file.
- **Boards (Insights premium only):** users build widget-style personal boards and district boards from saved charts and tables, refreshed on open. Once the Insights data lake is ready, boards can draw on it too.

## Query safety

Every query, from Visual or SQL mode, must pass five server-side layers before it returns data. These are requirements: the devs decide how to build them, except for the two parsers named here, which are required. Nothing checked in the browser is trusted on its own.

1. **Read-only login.** Each module database is queried through a login that can only read, with DENY on blocked tables such as passwords and tokens. Even if a check below misses something, the query can't change data.
2. **Parse, then allowlist.** The server must parse the SQL with Microsoft's ScriptDom T-SQL parser (required). Anything that fails to parse is rejected. Only one SELECT statement is allowed (CTEs included). Everything else is rejected: INSERT, UPDATE, DELETE, MERGE, SELECT INTO, DDL, EXEC and dynamic SQL, multiple statements, WAITFOR, OPENROWSET, OPENQUERY, OPENDATASOURCE, linked-server and cross-database names, and system objects (sys.\*, INFORMATION\_SCHEMA).
3. **Data Dictionary check.** Every table and column the query touches is checked against the dictionary. Blocked tables are rejected. Hidden columns are rejected in district users' output. PII columns are rejected or masked for users without PII viewer, traced to their source column so an alias can't hide them.
4. **Scope and limits.** RegionId must be applied to every table reference, including inside subqueries, CTEs and UNIONs, following the table's chain when it has no RegionId of its own. The system row limit and a query timeout must also be applied. How is up to the devs, as long as every QA test case below passes.
5. **Log the run.**

In the browser, the SQL editor must use node-sql-parser (T-SQL mode, required) for instant feedback, such as underlining a hidden column as you type. That's a convenience only: the server repeats every check.

**Allowlist, not blocklist:** the rule is "one SELECT over approved tables", not "block known bad words". A blocklist misses tricks nobody thought of. An allowlist only lets through what we approved.

### QA test cases

Each of these must be blocked or correctly scoped for a district user:

- A UNION or JOIN that reaches another district's rows
- A subquery or CTE over a table without RegionId (a chained table)
- A hidden column under an alias (`SELECT SiteId AS x`)
- A PII column for a user without PII viewer, directly and through an alias
- Two statements separated by `;`, or keywords hidden in comments
- `EXEC`, `sp_executesql`, `WAITFOR DELAY`
- A three- or four-part name reaching another database or server
- `SELECT INTO`, or any write

Sources: [ScriptDom is now open source](https://techcommunity.microsoft.com/blog/azuresqlblog/scriptdom-net-library-for-t-sql-parsing-is-now-open-source/3804284) · [Parsing T-SQL with ScriptDom](https://devblogs.microsoft.com/azure-sql/programmatically-parsing-transact-sql-t-sql-with-the-scriptdom-parser/) · [node-sql-parser](https://npmjs.com/package/node-sql-parser)

## Dashboards

A dashboard is a saved setup, not a hand-built screen: a layout, a set of widgets, and filters across the top. Build the engine once, and every new dashboard (Data Exchange, licenses, districts, Insights Mine and District) is a new setup, not new code.

### Three saved objects

| Object | What it holds | Built by |
| --- | --- | --- |
| Query Report (dataset) | SQL or Visual-builder definition, module, parameters. Returns raw rows. | Visual or SQL mode (already designed) |
| Widget | One Query Report + visualization type (card, bar, line, table, pivot, map) + field mapping (value, aggregate, group by) + formatting | Chart and Pivot views, or the widget settings panel |
| Dashboard | Layout (rows and columns), widgets placed in it, dashboard filters, scope (Mine, District or Global) | Dashboard edit mode, or a template |

These three definitions are the contract between phases. Agreeing on them first lets each phase build on the last without rework.

### How widget calculations work

Each widget generates its own query from its settings. The engine wraps the dataset as a subquery, adds the aggregate and GROUP BY, and injects the dashboard filters. SQL Server does the math over every row and returns only the small summary. The row limit applies to what comes back, so totals are never cut off.

Example, one Import runs dataset feeding four widgets:

| Widget | User picks | Engine generates | Rows back |
| --- | --- | --- | --- |
| Card: Runs today | Count of RunId, today | SELECT COUNT(RunId) | 1 |
| Bar: Runs per day | Count by day | GROUP BY CAST(StartTime AS date) | 7 |
| Bar: Runs by vendor | Count by Vendor | GROUP BY Vendor | about 15 |
| Table: Slowest runs | Columns, sort by duration, top 20 | TOP 20 ORDER BY duration | 20 |

- Users never write widget queries; they come from point-and-click settings.
- Generated SQL wraps a dataset that already passed Query safety.
- A dashboard runs one query per widget, in parallel, on load.
- Later optimization: small datasets (under the row limit) can be aggregated in the browser instead.

### Where visualizations live

On a Query Report, visualizations are a view of the results: Table | Chart | Pivot on the same screen, not a separate page. A saved chart *is* a widget, so it can be placed on any dashboard.

### Drill-down

Drill-down works on every widget with no hard coding, because the engine only adds the clicked values as filters.

- **Default, no setup:** clicking a bar, point or card opens the rows behind it: the widget's dataset, filtered to the clicked values plus the current dashboard filters.
- **Drill path (optional):** set in widget settings, for example District → Site → Day. Each click goes one level deeper.
- **Drill to another report or dashboard (optional):** map the clicked fields to that target's parameters.

### Downloads and distribution

Every Query Report and dashboard can be downloaded and distributed through the existing distribution framework. Query Reports live alongside Custom Reports and Power BI reports; nothing is retired.

- **Formats:** PDF for reports and dashboards; delimited files for data.
- **Custom header and footer on downloads only,** not on the page. This is the top request. It's built the way Custom Reports does it: an HTML template with placeholders (such as report name, run date, parameters used and page number) filled in at render time. There is one CyberSoft template, and each district fills in its own title and subtitle.
- **Distribution sends the same PDF,** header and footer included.
- **Print tab:** a view beside Table (and Chart and Pivot in Insights) with rows grouped under headings, subtotals per group and page breaks. It's what the PDF prints, with the district's header and footer.

### Module Reports page

Each module (for example Back Office) gets one Reports page. The user picks a report from a list, it loads in place, and they never leave the page.

- The list shows **CyberSoft templates**, pre-built and pre-configured for that module, plus the district's own reports.
- Users can run a template as is, or **save a copy** and build their own from it.
- A template can be a Query Report or a dashboard.

## Screens: SchoolCafé Query Reports

Query Reports follows the Custom Reports pattern: the same header, filter panel, grid, star, edit pencil and actions menu, and drawers for everything secondary. Only the configuration screen is new: a full-page overlay replaces the stepper.

| # | Screen | Opens from |
| --- | --- | --- |
| 1 | Query Reports list | Reports menu → Query Reports |
| 2 | Templates list | Templates tab on screen 1 |
| 3 | Workspace (full-page overlay) | + New, the edit pencil, Run, or a template's Clone |
| 4 | Column settings drawer | A column chip in screen 3 |
| 5 | Filter menu | + Filter or a filter chip in screen 3 |
| 6 | Save drawer | Save in screen 3 |
| 7 | Distribute drawer | Distribute in screen 3, or Distribute Now |
| 8 | Email Now drawer | Actions menu or screen 3 |
| 9 | View Configuration drawer | Actions menu or screen 3 |
| 10 | Recently Run Reports drawer | Actions menu or screen 3 |
| 11 | View History drawer | Actions menu or screen 3 |
| 12 | Download full data drawer | Export menu in screen 3 |

### 1. Query Reports list

Same layout as Custom Reports. Breadcrumb Reports › Dashboard, title **Query Reports**, **+ New** at the top right, and ⚙ (admin page) beside it for the Customer Support role. Tabs: **Query Reports | Templates**. Report Parameters, Custom Formats and Global Templates management move to the admin page; Report Groups and Sharing are dropped.

**Filters** (collapsible panel, Reset and Apply):

| Filter | Type | Values |
| --- | --- | --- |
| Name | Text | Contains |
| Module | Dropdown | Modules the user can see |
| Mode | Dropdown | All, Visual, SQL |
| Scheduled | Dropdown | All, Yes, No |
| Distributed | Dropdown | All, Email, Inbox, FTP, SFTP |
| Owner | Dropdown | Users in the district |

**Grid** (export icon above it; default sort Name ascending):

| Column | Content |
| --- | --- |
| ★ | Favorite toggle |
| Name | Report name, with ⚠ when the report is broken (tooltip names the problem) |
| Module | Module |
| Mode | Visual or SQL |
| Scheduled | YES or NO badge |
| Distributed | Methods in use (Email, Inbox, FTP, SFTP) |
| Owner | Owner's name |
| Last run | Date and time, or blank |
| Action(s) | Edit pencil (opens screen 3; Edit permission), and the actions menu |

**Actions menu:** Run, View Configuration, View History, Recently Run Reports, Email Now, Distribute Now (only when distribution is set up), Clone, Delete. Items follow permissions: View sees Run, View Configuration, Recently Run Reports and Email Now.

### 2. Templates list

Same grid with columns ★, Name, Module, Description, Version, Updated. Actions: Run, View Configuration, Clone. Customer Support also gets Edit, Publish and Delete. Clone opens screen 3 with a saved copy the user owns.

### 3. Workspace (full-page overlay)

One screen for building, running and editing. Close (✕) returns to the list and warns about unsaved changes.

```
✕  Weekly meal counts   [Unsaved changes]                  [Run] [Save] [Distribute] [Email Now] [⋮]
   Owner Johnathon · Changed Dec 8 · Distributed weekly, Mon 6:00 AM
   Module [Production ▾]                                                      [Visual | SQL]
┌ Data ────────────┐ ┌ Configuration ▾ ────────────────────────────────────────────────┐
│ 🔍 Search fields │ │ COLUMNS    [Site name] [Date ⇅] [Meals] [Status fx] [+]                   │
│ ▾ Meal counts    │ │ FILTERS    [Date: Last week ×] [Site type is Elementary ×] [+ Filter]     │
│   ☑ Site name    │ │ SUMMARIZE  Sum of Meals by Site name            OPTIONS Top [  ] ☐ Distinct │
│   ☑ Date         │ └───────────────────────────────────────────────────────────────────┘
│ ▸ Sites (linked) │   Parameters: Date [Last week ▾]  Site type [Elementary ▾]                  
└────────────────┘   [Table | Print]   42 rows · 0.8 s · data as of 6:02 AM  [View SQL] [Export ▾]
                      results grid
```

**Header**

| Element | Rules |
| --- | --- |
| Title | "New Query Report" until saved, then the report name |
| Status chips | Unsaved changes, CyberSoft template, View only |
| Meta line | Owner, last changed date and user, schedule summary. Hidden for a new report |
| Run | Runs with the current parameters. Becomes Cancel while running |
| Save | Shown for a new report or when there are unsaved changes. Opens screen 6. A template shows Clone instead |
| Distribute | Opens screen 7. Saves first if needed |
| Email Now | Opens screen 8 |
| ⋮ | View Configuration, Recently Run Reports, View History, Clone, Delete. Saved reports only |
| Module | Required. Picking it fills the Data panel. Locked once columns are chosen (changing it clears the configuration after a warning) |
| Visual \| SQL | Visual by default. Switching to SQL copies the generated SQL into the editor; switching back is not allowed once the SQL is edited |
| District | Global (Customer Support) users only: one district, several, or All. When more than one is selected, a District name column is added to the results. District users are always locked to their own district and never see this control |

**Configuration (Visual mode).** Expanded for a new report, collapsed for a saved one (Edit expands it). Hidden for View-only users, who see parameters and results only.

| Area | Rules |
| --- | --- |
| Data panel | Tables of the chosen module from the Data Dictionary, with linked tables nested under them. Search across fields. Only fields the user may see appear; PII fields show a PII tag and only for PII viewers. Checking a field adds a column |
| Columns | Chips in output order, drag to reorder. Badges: fx (transform), ⇅ (sort). Click opens screen 4. × removes |
| Filters | Chips. + Filter opens screen 5. Match all or any; groups allowed |
| Summarize | None, or group by chosen columns with Count, Count distinct, Sum, Average, Min, Max, and filters on the summary |
| Options | Top N (with Percentage), Distinct |

**Configuration (SQL mode).** A SQL editor with syntax highlighting, autocomplete from the Data Dictionary, and instant feedback from the browser parser (blocked or hidden fields underlined). The server checks everything again on Run.

**Parameters bar.** One control per parameter, with smart defaults. Cascading where defined. Required parameters must be filled before Run.

**Results**

| Element | Rules |
| --- | --- |
| Tabs | Table, Print |
| Status line | Row count, run time, data as of. If the system row limit was hit: "Showing the first N rows. Use Download full data for everything." |
| View SQL | Read-only generated SQL (Visual mode) |
| Export menu | Excel, CSV, delimited (current rows); PDF (Print layout with the district's header and footer); Download full data (screen 12) |
| Table | Sortable columns, using the display names and formats |
| Print | Group by, subtotals per group, page break per group, portrait or landscape. What the PDF prints |
| Preview | Visual mode refreshes a preview as the configuration changes; Run executes the full query |

**States**

| State | Header | Configuration | Actions |
| --- | --- | --- | --- |
| New | New Query Report | Expanded | Run, Save, Distribute, Email Now |
| Saved, Edit permission | Name, meta | Collapsed, Edit expands | Run, Distribute, Email Now, ⋮; Save after a change |
| Saved, View only | Name, meta, View only chip | Hidden | Run, Email Now, View Configuration, Recently Run Reports |
| Template | Name, CyberSoft template chip | Read-only | Run, Clone |

### 4. Column settings drawer

| Field | Type | Rules |
| --- | --- | --- |
| Display name | Text | Defaults to the dictionary's friendly name (the old Alt Name) |
| Transform | Menu | Trim, Map values (when, then, otherwise), Date/time format, If blank show, Formula (function catalog). One transform chain per column, applied in order |
| Format | Dropdown | By type: number, currency, percent, date style |
| Sort | None, Ascending, Descending | Sort order across columns set by drag in the drawer |
| Hide from output | Toggle | Keeps the column for filters or sorting without showing it |

### 5. Filter menu

| Field | Type | Rules |
| --- | --- | --- |
| Field | Search list | Any visible field, including ones not shown as columns |
| Operator | Dropdown | Filtered by data type with the existing business rule |
| Value | Input by type | Text, number, date, list, or Use parameter |
| Use parameter | Toggle | Turns the value into a parameter: label, smart default, required, depends on |

### 6. Save drawer

| Field | Type | Rules |
| --- | --- | --- |
| Name | Text, required | Unique within the district |
| Description | Text area | Up to 250 characters |
| Owner | Dropdown, required | Defaults to the current user. Changing it reassigns the report |
| Module | Read-only | From the workspace |

### 7. Distribute drawer

The Custom Reports Distribution and Scheduling fields, in one drawer with two sections. "Copy from sharing" is removed.

| Section | Fields |
| --- | --- |
| Distribution | Distribute this report (yes/no), Include headers, Custom file name and File name, Format, Threshold (toggle and value). Email: Users, Roles, External emails. Inbox: Users, Roles. FTP: Host, Port, Folder, FTP type, Username, Password, Test connection |
| Scheduling | Schedule (yes/no), Once or Recurring, Start date, End date, Days, Time |

PDF formats use the district's header and footer template. Each recipient's PII access is checked at send time.

### 8. Email Now drawer

To (user search, 3+ characters), External emails, Subject (defaults to "Email report – {name}"), Message, Format. Send runs the report, saves the file and emails the link.

### 9. View Configuration drawer

Read-only cards, as in Insights: Details (name, description, owner, module, mode, created, updated), Configuration (plain-English summary of columns, filters and summary, plus the SQL), Parameters, Distribution, Scheduling, Health. No Sharing card.

### 10. Recently Run Reports drawer

| Column | Content |
| --- | --- |
| Status | Success, failed, cancelled |
| Run date/time | Newest first |
| Trigger | Manual, Scheduled, Distribute Now, Email Now, Full download |
| Run by | User, or System for schedules |
| Rows | Row count |
| File | Download the saved file again |

### 11. View History drawer

The standard audit history: every add, edit and delete, with who, when, and what changed.

### 12. Download full data drawer

"This is a large download. We'll prepare it and notify you when it's ready." Format choice, then Confirm. The export is queued; the user gets a toast with a link, an inbox message and an email.

## Screens: Insights Queriosity

Queriosity is its own sidebar item in Insights, next to Reports, built in the Insights style (Tailwind, cards, side panels, no grid library). It is the full-featured builder: one page where district users build and explore queries without having to save, and see the results as a table, chart, pivot or print layout. The AI features come here later. Dashboards are not part of Queriosity. It reads and writes the same Query Reports and widgets as SchoolCafé.

| # | Screen | Opens from |
| --- | --- | --- |
| Q1 | Open panel | Open on Q2 |
| Q2 | Query page | Sidebar → Queriosity (opens empty), or Edit / + New Query Report in the Reports Directory |
| Q3 | Chart settings panel | Chart tab on Q2 |
| Q4 | Pivot settings panel | Pivot tab on Q2 |
| — | Save, Distribute, Email Now, View Configuration, Recently Run Reports, View History, Download full data | Same fields as SchoolCafé screens 6–12, in the Insights style |

### Q1. Open panel

Queriosity opens straight into an empty query page (Q2). **Open** in the header slides in a side panel for picking something to load:

| Area | Content |
| --- | --- |
| Search | Finds Query Reports by name |
| Unsaved draft | The user's last unsaved query, if any, with Discard |
| Starred | Starred Query Reports (name, module, last run) |
| Recent | Query Reports the user ran or edited recently |
| Templates | CyberSoft templates grouped by module, with a one-line description. Loading one opens it unsaved; Save creates the user's own copy |

### Q2. Query page

A full page with its own address (`/queriosity/query/new`, `/queriosity/query/{id}`), so it can be bookmarked, opened in a second tab and linked.

```
Queriosity › Weekly meal counts ✎   [Unsaved changes]       [Save] [Add to dashboard] [Distribute] [Email Now] [⋮]
Module [Production ▾]                                                                       [Visual | SQL]
┌ Data ─────────────┐ ┌ Configuration ▾ ─────────────────────────────────────────────────────┐
│ 🔍 Search fields  │ │ COLUMNS    [Site name] [Date ⇅] [Meals] [+]                                       │
│ ▾ Meal counts     │ │ FILTERS    [Date: Last week ×] [+ Filter]                                          │
│   ☑ Site name     │ │ SUMMARIZE  Sum of Meals by Site name, Date          OPTIONS Top [  ] ☐ Distinct   │
│   ☑ Date          │ └──────────────────────────────────────────────────────────────────────────┘
│ ▸ Sites (linked)  │   Parameters: Date [Last week ▾]                                       [Run]
└─────────────────┘   [Table | Chart | Pivot | Print]   42 rows · data as of 6:02 AM  [View SQL] [Export ▾]
                       ┌ chart ─────────────────────────────────────────────┐ ┌ Chart settings (Q3) ┐
                       │                                              │ │ Type  [Bar ▾]       │
                       └─────────────────────────────────────────────┘ │ X · Y · Series …    │
```

The configuration, Data panel, parameters, Visual | SQL, column settings and filters behave exactly as in SchoolCafé screens 3–5. Differences:

| Element | Rules |
| --- | --- |
| Title | Inline-editable. "Untitled query" until saved |
| Save | Optional. Saving makes it a Query Report, listed in the Reports Directory as source type Query Report |
| Unsaved work | Leaving with unsaved changes warns. The last unsaved query is kept as a draft and offered in the Open panel (Q1) |
| Add to dashboard | Comes later, with Insights dashboards (D1). Saves the query first if needed |
| Result tabs | Table, Chart, Pivot, Print. Chart and Pivot each follow their switch in the district's Queriosity settings |
| Saved views | Each chart or pivot set up here can be saved as a named view of the report (a widget). Views appear as extra tabs, for example "Weekly trend" |
| Export | Adds Chart as image and Chart as PDF to the SchoolCafé export options |

### Q3. Chart settings panel

A panel on the right of the Chart tab. The chart redraws as settings change.

| Field | Type | Rules |
| --- | --- | --- |
| Chart type | Picker | Number card, Bar, Line, Table, Map. A suggested type is preselected from the result's shape |
| X axis | Field | Any column. Dates offer a bucket: day, week, month, school year |
| Value | Field and aggregate | Count, Count distinct, Sum, Average, Min, Max. Calculated in the query, not the browser |
| Series | Field (optional) | Splits into one series per value |
| Sort and Top | Dropdowns | Sort by value or label; keep the top N |
| Drill-down | Dropdown | Show the rows behind a click (default), a drill path (for example District → Site → Day), or open another report or dashboard |
| Title, number format, legend | Inputs | Display only |
| Save as view | Button | Saves the chart as a named view of this report |

### Q4. Pivot settings panel

Rows, Columns and Values (field and aggregate), plus Show totals. Calculated in the query, so it is not cut off by the row limit.

## Screens: Dashboards (later)

Dashboards are not part of Queriosity. The internal Global dashboards (Data Exchange, districts, licenses, customer map) live in the SchoolCafé admin module. The district-facing Insights dashboard will live elsewhere in Insights; its location is still to be decided. Both use the screens below.

### D1. Add to dashboard

| Field | Type | Rules |
| --- | --- | --- |
| View | Dropdown | Which saved view (chart, pivot or table) to add |
| Dashboard | Dropdown | My dashboards, District dashboards (with Edit permission), or + New dashboard |
| Placement | Choice | New row at the bottom, or next to the last widget |
| Widget title | Text | Defaults to the view's name |

### D2. Dashboards list

Insights splits the list into **Mine** and **District**. Cards show the name, a small preview, owner and last updated. **+ New dashboard** creates an empty one and opens D4. The SchoolCafé admin module shows Global dashboards only, managed by the Global dashboards role. District dashboards need the district Edit permission to create or change.

### D3. Dashboard view

| Element | Rules |
| --- | --- |
| Filter bar | The dashboard's filters (for example Dates and Site). They apply to every widget unless a widget is excluded. Filters cascade |
| Widgets | Rows on a 12-column grid. Each widget shows its title, last updated, and a menu: View data, Open in Queriosity, Export |
| Drill-down | A click follows the widget's drill setting |
| Header actions | Edit (with permission), Export PDF (district header and footer), Email Now, Distribute, Refresh. Shows "Last updated" |

### D4. Dashboard edit mode

| Element | Rules |
| --- | --- |
| Add row | Pick a layout: 1, 2, 3 or 4 equal columns, or 2/3 + 1/3 |
| Add widget | Into an empty cell: from a saved view, from a Query Report (opens Q3 to set it up), or a new query in Q2 |
| Arrange | Move rows up or down, move a widget between cells, change a widget's width, remove |
| Widget settings | Opens Q3 for that widget |
| Filters | Add or remove dashboard filters, set defaults, choose which widgets each one applies to |
| Done / Cancel | Done saves the dashboard; Cancel discards the edits |

## Screens: Admin

One admin area in SchoolCafé serves both products, because Insights saves to SchoolCafé's database. It opens from ⚙ on the Query Reports list, in the SchoolCafé style (grids and drawers). Each tab follows its own permission.

| # | Screen | Who can use it |
| --- | --- | --- |
| A1 | Data Dictionary list | Platform team (all modules); module PMs (their modules) |
| A2 | Table detail (full-page overlay) | Same as A1 |
| A3 | Impact check drawer | Same as A1 |
| A4 | Health dashboard | Platform team, module PMs, Customer Support (view) |
| A5 | Templates | Customer Support |
| A6 | Smart parameters | Platform team |
| A7 | PDF templates | Platform team (CyberSoft default); district admins (their title and subtitle) |

The internal Global dashboards (D2–D4) also live in the admin module, under the Global dashboards role.

### A1. Data Dictionary list

Tabs: **All tables | Review queue**. The Review queue shows only new or changed tables and columns found by the schema scan, plus anything still Suggested.

**Filters:** Database, Module, Tenant scope, Status, Has PII, Name.

| Column | Content |
| --- | --- |
| Table | Friendly name, with the raw name underneath |
| Module | From the table prefix or set by hand |
| Tenant scope | Regional, Chained, Global, Needs review, Blocked |
| Audience | District + Support, Support only, None |
| Columns | Count, and how many are PII or Blocked |
| Status | Suggested, Approved, Changed (the scan found a difference) |
| Last reviewed | Who and when |
| Actions | Open (A2), Approve, Block |

Select several rows to **Approve** or **Block** them together. A table stays invisible to report builders until it is Approved.

### A2. Table detail

**Header:** friendly name, description, module, tenant scope, audience, status, and **Approve** / **Save**. For a Chained table, the chain to RegionId is shown and can be changed.

**Columns tab:**

| Field | Type | Rules |
| --- | --- | --- |
| Column | Read-only | Raw name and SQL type |
| Friendly name | Text | What users see in Visual mode |
| Description | Text | Shown as info text in the Data panel |
| Visibility | Dropdown | Visible, Hidden, PII, Show as name, Blocked |
| Show as | Table and column | For Show as name: the lookup's display column |
| Meaning | Dropdown | Site, Date, District, Site type, and so on. Drives smart parameters and cascading filters |
| Default format | Dropdown | Date style, number, currency, percent |
| Override rule | Toggle | Keeps a hand-set value when an automatic rule (for example "hide Created\* columns") would change it |

**Relationships tab:** foreign keys from the database (read-only), plus links added by hand. Suggested links can be accepted or rejected. Each link: child column, parent table and column.

**Used by tab:** every report, template, widget and schedule that uses this table, with a link to each.

**History tab:** the standard audit history.

### A3. Impact check drawer

Opens before saving a change that could break or expose something: hiding or blocking a column, marking it PII, changing tenant scope, or removing a link. It shows "Used by 14 reports, 3 schedules, 2 templates" with the list, and the effect of each. **Confirm** applies the change and notifies the affected owners; **Cancel** drops it.

### A4. Health dashboard

Summary cards across the top; clicking one opens its list below.

| Card | List shows | Actions |
| --- | --- | --- |
| Pending review | Tables and columns awaiting approval | Open in A2 |
| Schema changes | What the last scan found: new, changed or dropped tables and columns, and the reports each one affects | Open in A2 |
| Broken reports | Reports that no longer compile, with the reason | Open report, Notify owner |
| Needs attention | Reports using a column now hidden or PII-restricted for some users | Open report, Notify owner |
| Failed runs | Scheduled runs that failed in the last 7 days | Open Recently Run Reports, Notify owner |
| Orphaned reports | Never run, owner disabled or deleted, district decommissioned | Reassign owner, Delete |

**Last scan:** date and time, with **Scan now**. **Notify list:** the users who get health notifications for this area, chosen from a user picker.

### A5. Templates

| Column | Content |
| --- | --- |
| Name | Template name |
| Module | Module |
| Status | Draft or Published |
| Version | Current published version |
| Copies | How many district reports were cloned from it |
| Updated | Who and when |
| Actions | Edit (opens the workspace), Publish, Unpublish, Versions, Delete |

Anyone with the Customer Support role can create, edit and publish templates directly; there is no review step, matching how templates work today. Publishing a new version notifies owners of copies that a newer version exists. Copies are never changed automatically.

### A6. Smart parameters

The existing Custom Reports parameters (Report Parameters tab), extended with meanings.

| Field | Type | Rules |
| --- | --- | --- |
| Name | Text | For example Last week, This school year, All elementary sites |
| Applies to meaning | Dropdown | Date, Site, Site type, District, and so on |
| Resolves to | Rule | How the value is worked out, in the district's time zone and school-year calendar |
| Depends on | Parameter | For cascading, for example Site depends on Site type |
| Active | Toggle | Hidden from users when off |

### A7. PDF templates

There is one CyberSoft PDF template, as in Custom Reports and Power BI today. Districts don't design templates; they fill in their own values, so exports carry the district's name and never SchoolCafé branding.

| Field | Set by | Rules |
| --- | --- | --- |
| Header and footer layout | Platform team | One HTML template with placeholders |
| Placeholders | Platform team | Title, Subtitle, Report name, Parameters used, Run date and time, Page and page count, PII notice |
| Title | District | Text, typically the district's name |
| Subtitle | District | Text, for example the department |
| Preview | Both | Renders a sample page with the district's values |

The PII notice ("Contains student PII") is added automatically whenever an export contains PII, whatever the template says.

## Saved object definitions (draft)

Three saved objects carry everything: a Query Report holds the data, a Widget holds one visualization of it, and a Dashboard arranges widgets. The examples use the Data Exchange proof of concept.

### Rules for all three

- **Settings are stored; SQL is generated.** Visual-mode SQL and widget SQL are rebuilt from settings and the Data Dictionary on every run, never saved. A column rename then only needs the dictionary updated. Only SQL mode stores SQL text.
- **Fields point to Data Dictionary entries** (table and column), never to raw names typed by the user.
- **Every object has an id, a version number and a scope** (Mine, District, Global or Template). Each save increments the version. The audit log holds the full history behind View History.
- **Dependencies and health are computed on save and overnight,** for Report health. They are never edited by hand.

### Query Report

The dataset: what to query, how, and with which parameters. It also holds its views (Table, Print, and saved charts).

```json
{
  "id": "qr_0001",
  "version": 3,
  "name": "Import runs by vendor",
  "description": "SIS import runs per vendor for the selected dates",
  "product": "SchoolCafe",
  "scope": { "level": "Global", "regionIds": [] },
  "ownerUserId": 101,
  "module": "DataExchange",
  "database": "System",
  "mode": "Visual",
  "visual": {
    "baseTable": "dbo.DE_ImportHeader",
    "fields": [
      { "id": "f1", "label": "Vendor", "source": { "table": "dbo.DE_Vendor", "column": "Name" } },
      { "id": "f2", "label": "Run date", "source": { "table": "dbo.DE_ImportHeader", "column": "CreatedOn" } },
      { "id": "f3", "label": "Status", "calc": { "kind": "mapValues", "field": "f4", "map": { "S": "Success", "E": "Error" }, "otherwise": "Other" } }
    ],
    "filters": { "op": "AND", "conditions": [ { "field": "f2", "operator": "between", "value": { "param": "DateRange" } } ], "groups": [] },
    "summarize": { "groupBy": ["f1"], "measures": [ { "id": "m1", "label": "Runs", "fn": "COUNT" } ], "having": [] },
    "sort": [ { "field": "m1", "dir": "desc" } ],
    "top": 10
  },
  "sql": null,
  "parameters": [
    { "name": "DateRange", "label": "Run dates", "type": "dateRange", "required": true, "default": { "smart": "LastWeek" } },
    { "name": "District", "label": "District", "type": "multiSelect", "semantic": "District", "dependsOn": [] }
  ],
  "views": [
    { "id": "v1", "type": "table", "name": "Table" },
    { "id": "v2", "type": "print", "name": "Print", "settings": { "groupBy": ["f1"], "subtotals": ["m1"], "pageBreakPerGroup": false, "orientation": "portrait" } },
    { "id": "v3", "type": "widget", "name": "Weekly chart", "widgetId": "w_0001" }
  ],
  "defaultViewId": "v1",
  "pdfTemplateId": "district-default",
  "templateOrigin": null,
  "dependencies": { "tables": ["dbo.DE_ImportHeader", "dbo.DE_Vendor"], "columns": ["dbo.DE_Vendor.Name", "dbo.DE_ImportHeader.CreatedOn"] },
  "health": { "status": "Healthy", "checkedOn": "2026-12-09T02:00:00Z", "issues": [] }
}
```

- **mode** is Visual or SQL. In SQL mode, `visual` is null and `sql` holds `{ "text": "SELECT …" }`. "View SQL" copies the generated SQL into a new SQL-mode report; it never converts back.
- **calc** kinds: mapValues, buckets, formula (Excel-style, from the function catalog), and one per point-and-click transform.
- **parameters** carry smart defaults, a `semantic` meaning from the Data Dictionary, and `dependsOn` for cascading filters.
- **templateOrigin** is `{ "templateId", "version" }` on a copy, so it can show when a newer template exists.

### Widget

One visualization of one Query Report. A saved chart on a report and a dashboard tile are the same widget.

```json
{
  "id": "w_0001",
  "version": 2,
  "name": "Runs per day",
  "queryReportId": "qr_0002",
  "type": "bar",
  "mapping": {
    "x": { "field": "f2", "bucket": "day" },
    "y": [ { "field": "f0", "aggregate": "COUNT", "label": "Runs" } ],
    "series": { "field": "f5" }
  },
  "filters": [],
  "sort": [ { "by": "x", "dir": "asc" } ],
  "top": null,
  "drill": { "mode": "rows", "path": [], "target": null },
  "format": { "title": "Runs per day", "numberFormat": "#,##0", "showLegend": true }
}
```

- **type:** card, bar, line, table, pivot or map. A pivot uses `mapping.pivot = { rows, columns, values }`; a map uses `mapping.map = { zipField, value }`; a card uses a single `y`.
- **aggregate** is applied in the generated SQL (GROUP BY), never in the browser.
- **drill.mode:** rows (default: the rows behind a click), path (for example District → Site → Day), or target (`{ "kind": "report", "id", "paramMap" }` to open another report or dashboard).

### Dashboard

A layout of widgets with shared filters.

```json
{
  "id": "d_0001",
  "version": 5,
  "name": "Data Exchange overview",
  "product": "Global",
  "scope": { "level": "Global", "regionIds": [], "ownerUserId": 101 },
  "module": "DataExchange",
  "filters": [
    { "name": "DateRange", "label": "Dates", "type": "dateRange", "default": { "smart": "Last7Days" }, "appliesTo": "all" },
    { "name": "District", "label": "District", "type": "multiSelect", "semantic": "District", "default": "all", "appliesTo": "all" }
  ],
  "layout": {
    "columns": 12,
    "rows": [
      { "cells": [ { "span": 4, "widgetId": "w_0101" }, { "span": 4, "widgetId": "w_0102" }, { "span": 4, "widgetId": "w_0103" } ] },
      { "cells": [ { "span": 12, "widgetId": "w_0001" } ] },
      { "cells": [ { "span": 6, "widgetId": "w_0104" }, { "span": 6, "widgetId": "w_0105" } ] }
    ]
  },
  "refresh": { "autoMinutes": 15, "cacheMinutes": 5 },
  "pdf": { "templateId": "cybersoft-default", "orientation": "landscape" },
  "templateOrigin": null
}
```

- **scope.level:** Mine (the owner edits), District (district Edit permission), Global (the Global dashboards role), or Template.
- **filters** pass into every widget's query by parameter name; `appliesTo` can instead list specific widgets. Filters can cascade through `dependsOn`, as on Query Reports.
- **layout** is rows of cells on a 12-column grid, matching "three cards across, then a full-width chart". Drag-and-drop later changes only how this is edited, not its shape.
- **module** optionally locks the dashboard to one module's data, as for the Data Exchange dashboard.

## Roadmap

Design the whole thing once, then build it in four phases, each delivering something usable and each reusing the one before.

&#91;embedded content: Query Reports roadmap · 5 phases plus later\]

Phase 2 is the hinge: if the Chart view is built as the widget, the dashboard engine in Phase 3 is mostly layout and filters.

### Build-order rules

- Foundation stories open Phase 1. The Data Dictionary and Query safety are the first stories in the epic, not a separate phase. **Agree on the three saved objects first** (Query Report, Widget, Dashboard). Phases can ship separately without rework.
- **Internal dashboards before customer dashboards.** The Data Exchange dashboard is the first real test of the engine: Global scope, data already recorded, and the PO as its first user. Rough edges are found internally before districts see them.
- **One clickable prototype across Phases 1–3** before writing stories: builder, Chart view, then the Data Exchange dashboard on mock run data, with "Show generated SQL" on each widget so it doubles as the spec.
- **One epic per phase,** under one Dynamic Query initiative. Distribution internals are out of scope; they're already covered.
- **Mobile is its own epic,** after Phase 1. Saved Query Reports and dashboards join the mobile app's Reports section, beside management, Power BI, custom and distributed reports.
- **Usage reporting comes later,** built on the dashboard engine itself, with the run log as its dataset: which districts, how many users, which reports.
- **Prove it on what the PM owns first.** The prototype and first Global dashboards use System team and Data Exchange data (imports and exports, districts and licensing, a customer map, students served). The goal is to show the value so other module teams want in.

## Open questions

Two questions are still open.

- [ ] **Schemas:** get table, column, type, primary-key and foreign-key exports for each module database, plus which tables run on a replica. (System database received and seeded, which covers System team and Data Exchange; descriptions and row counts requested; other modules to follow)
- [ ] **Retention:** how long are exported files, the run log and cached dashboard results kept? Student data makes this a FERPA question.

### Next steps

- [ ] Collect 5–10 real questions from Johnathon, Customer Care and district IT power users. They become the acceptance scenarios and the first templates.
- [ ] Export the schema of one module database (table, column, data type and foreign keys only, no rows) to prototype the Data panel and Data Dictionary.
- [ ] Hold a separate conversation on usage tracking and reporting.
- [ ] Parked: transformations in queries (formatting dates, trimming text and similar).
- [ ] Brainstorm: configurable dashboards built on Query Reports (Insights Reports dashboard, plus Global dashboards for Data Exchange, licenses and districts).
- [ ] Later: threshold alerts on dashboard widgets, for example "tell me if Data Exchange errors pass 5% today".
- [ ] Parked: report groups, several reports run back to back under one distribution (one email, one FTP setup). Consider building it in the shared distribution framework so all four report types get it.
- [ ] Parked: an Insights usage dashboard at the Global level (which districts use Insights, how much, which features), for CyberSoft staff.

## Product review: gaps and recommendations

The review found 15 gaps. Four are high priority; three of those are ours to settle before Phase 1 stories, and replica load belongs to the dev team.

| Priority | Area | Gap | Recommendation |
| --- | --- | --- | --- |
| Low | Print layout (optional) | Some users may want a printed report with rows grouped under headings, subtotals per group and page breaks. Table view doesn't do that. | Accepted: Print tab (see Downloads and distribution). |
| High | Schema changes break reports | Hiding, renaming or dropping a column silently breaks saved reports, schedules and templates. | Accepted: see Report health, below. |
| High | Time zone and school year | "Today" and "last week" must use the district's time zone, not the server's. "This school year" must use the district's school-year dates. | Smart parameters resolve in the district's time zone and school-year calendar. Add QA cases near midnight and at year rollover. |
| High | Replica load | Ad hoc SQL and dashboards add load; one heavy query can slow everyone on that replica. | Owned by the dev team, outside this project: query timeouts, concurrent-run limits, dashboard caching, off-peak scheduling and performance testing. Listed here so it isn't missed. |
| High | PII in downloads and email | PDFs and files with student PII go out by download and email (FERPA). | Check PII against each recipient (already decided), log every PII export, and print "Contains student PII" in the footer automatically. |
| Medium | Success metrics | No business definition of done. | Track districts building their own reports, Customer Care custom-report tickets and runs per month, using Clarity and the run log. To be defined in the BRD. |
| Medium | Accessibility | Districts often require WCAG 2.1 AA or Section 508. | Required: ADA compliance, measured against WCAG 2.1 AA. Keyboard-usable builder and editor, a table alternative for every chart, color never the only signal, tagged PDFs. |
| Medium | Template governance | Templates reach every district with no review. Copies never get template fixes. | Decided: no review step; anyone with the Customer Support role publishes directly. Templates are versioned, and copies are told when a newer version exists. |
| Medium | Transformations (parked) | Custom Reports parity likely needs date formatting, trimming and calculated columns. | Accepted: see Visual mode capabilities and Function catalog. |
| Medium | Orphaned reports | A user leaves the district; their reports and schedules stay behind. | Accepted: shown on the admin health dashboard (see Report health). |
| Medium | Beta rollout | No rollout plan. | Pilot with district IT power users and Customer Care behind the flag, with a feedback channel. |
| Low | Drill-down | Users of Power BI-style tools expect to click a bar and see the rows behind it. | Accepted: see Drill-down under Dashboards. |
| Low | Cascading filters | A Site list should narrow to the chosen district, and so on. | Accepted: see Smart parameters and cascading filters. |
| Low | Help and onboarding | Blank-page problem for new users. | Empty states that point to templates, info text on fields, help articles at launch. |
| Low | Navigation and mobile | Placement in the SchoolCafé menu not decided; dashboards on phones not considered. | Decided: see Menu placement in the decision log. Mobile is its own epic (see Roadmap). |

### Report health

Every saved report, schedule and template knows which tables and columns it uses, is checked before it breaks, and tells its owner when it does. Accepted. It's managed from the admin health dashboard (item 8).

1. **Dependency index.** On save, record every table and column a report uses. Visual mode already knows them; SQL mode gets them from the ScriptDom parse. Templates and dashboard widgets are indexed the same way.
2. **Impact check in the Data Dictionary.** Before a column is hidden, blocked or marked PII, show "Used by 14 reports, 3 schedules, 2 templates" with the list. The admin confirms the change.
3. **Schema scan catches dev-side changes.** The scheduled schema scan (already planned) also finds dropped or renamed columns and flags every report that depends on them.
4. **Nightly validation.** Each saved report is compiled without being run (SQL Server can describe a query's result without executing it). Anything that no longer compiles is flagged before its next scheduled run.
5. **Health status on every report:** Healthy, Needs attention (uses a column now hidden or PII-restricted for some users), or Broken (won't compile). Shown in report lists and on the module Reports page.
6. **Notify instead of failing silently.** The owner, and the template author for templates, get a notice. A broken scheduled report skips its send and tells the owner, rather than sending empty or partial results.
7. **Renames repair themselves where possible.** Visual-mode reports point at Data Dictionary entries, not raw column names, so a rename only needs the dictionary updated. SQL-mode reports get a suggested fix, for example "ServiceDt is now ServiceDate".
8. **Admin health dashboard.** One admin page shows what's pending review in the Data Dictionary, schema changes the scan discovered, which reports each change affects, and broken or at-risk reports. The PM who owns each module is notified when a change is found in their module.
9. **Orphaned reports on the admin dashboard:** reports never run, reports whose owner is disabled or deleted, and reports for decommissioned districts.
10. **Notify list.** Each admin area has a Notify list of chosen users, for example the PM and the dev manager, instead of hard-coded recipients.
