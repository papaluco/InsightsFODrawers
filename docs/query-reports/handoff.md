# Query Reports and Queriosity: handoff

For the developers who will build this for production, and for whoever writes the BRD next. It says what the prototype is, what each part does, who can do what, what is saved where, what was decided, and what a production build must do differently. Details and reasons for each decision are in `feature-notes.md`; the brief is `feature-brief.md`; the plan is `plan.md`.

**What this is.** A working prototype on a fake-data Supabase project. It shows the screens, the rules and the data model. It is not production code: the browser does work that production must do on the server (marked "Production" below), and delivery (email, SFTP, inbox) is simulated.

**Names.** "Query Reports" in SchoolCafé, "Queriosity" in Insights, "Visual | SQL" for the mode toggle, "Sites" never "schools". All data is fictional (districts, people, vendors, `example.org` emails, 555 phone numbers).

---

## 1. What was built, by area and screen

Screen ids are the brief's. Screenshots of each are in `screenshots/final/` (`screen-<id>-….png`).

### SchoolCafé Query Reports (`/sc/reports/query-reports`)
| Id | Screen | Notes |
| --- | --- | --- |
| 1 | Query Reports list | Filters, favorites, health badge and PII tag, row actions by permission |
| 2 | Templates list | CyberSoft templates; running one opens an unsaved copy |
| 3 | Workspace | Visual and SQL modes, Data panel, configuration, parameters, Table and Print views, results, export |
| 4 | Column settings drawer | Display name, hide, sort, transforms, "Convert date to text", "Format as" |
| 5 | Filter menu | Conditions, groups, parameters (label, smart default, required, depends on) |
| 6 | Save drawer | Name, description, module (locked once saved), owner |
| 7 | Distribute drawer | Email, Inbox, FTP/SFTP, format, headers, minimum rows, schedule (once or recurring) |
| 8 | Email Now drawer | One-off send; each recipient's PII access decides what they get |
| 9 | View Configuration drawer | Plain-English summary, saved views (name and type), SQL, parameters, distribution, schedule, health |
| 10 | Recently Run Reports drawer | Every run with who, rows, duration, outcome; download of the saved file |
| 11 | View History drawer | The audit trail in plain English ("Distribution turned on: CSV to Email and Inbox") |
| 12 | Download full data drawer | Queued full export with no row limit; a toast and an inbox message when ready |

### Queriosity (Insights, `/queriosity`)
| Id | Screen | Notes |
| --- | --- | --- |
| Q1 | Open panel | Search covers every report you can see and every template; starred, recent, draft with Discard |
| Q2 | Query page | The same workspace in the Insights look; Chart and Pivot tabs and one tab per saved view |
| Q3 | Chart settings panel | Type, X axis with date buckets, value, series, sort, Top N, drill, title, format, legend, Save as view |
| Q4 | Pivot settings panel | Rows, columns, value, totals; "Pivot as Excel" |
| — | Reports Directory | Query Report is source type 7; Run Now opens a drawer (Table only when Queriosity is off) |
| — | Settings → System Settings | Reports rows (PDF title and subtitle, District IT) and Queriosity switches (CyberSoft roles) |

### SC Admin (`/sc/admin`, CyberSoft roles only)
| Id | Screen | Notes |
| --- | --- | --- |
| A1 | Data Dictionary list | All tables and Review queue, filters, multi-select Approve and Block |
| A2 | Table detail | Columns, Relationships, Used by, History; rules apply on the next run |
| A3 | Impact check drawer | "Used by 14 reports, 3 schedules, 2 templates" before a risky change; Confirm notifies owners |
| A4 | Health dashboard | Cards, Scan now, Validate now, notify list, orphan actions |
| — | Run log | Every run, filterable, with the refusal reason |
| A5 | Templates | Publish, unpublish, versions, copies; Customer Support edits, Platform admin views |
| A6 | Smart parameters | Name, meaning, rule (read-only), depends on, active |
| A7 | PDF template | One layout with placeholders and a preview with a district's values |

### Global dashboards (SC Admin → Global dashboards)
The brief's D1 to D4 were built as: **list** (brief D2), **dashboard view** (brief D3), **layout editor** and **widget picker** (brief D4). Add-to-dashboard from a report (brief D1) is not built; the picker adds saved views from the dashboard side instead.

### Demo scaffolding (not product UI)
The prototype bar (persona, district, PII viewer, Queriosity switches, Inbox, Run due schedules now, Reset demo data). In production these are real accounts, roles, a background job and no reset.

---

## 2. Personas and what each can do

| Capability | District View-only | District Editor | District IT | Customer Support (Global) | Platform admin (Global) | Module PM (Global) |
| --- | :-: | :-: | :-: | :-: | :-: | :-: |
| Permissions held | View | View, Create, Edit | View, Create, Edit, Delete | all four | all four | View |
| Run saved reports, View Configuration, Recent runs, Email Now | Yes | Yes | Yes | Yes | Yes | Yes |
| New, build, save, Clone | — | Yes | Yes | Yes | Yes | — |
| Edit anyone's report in the district (pencil), Distribute Now, SQL mode | — | Yes | Yes | Yes | Yes | — |
| Edit or delete reports they own | — | Yes (Visual) | Yes | Yes | Yes | — |
| Delete anyone's report in the district | — | — | Yes | Yes | Yes | — |
| Districts | Own | Own | Own | One, several or all | All | All |
| PII viewer by default | No | No | Yes | Yes | Yes | No |
| Hidden columns visible | — | — | — | Yes | Yes | Yes |
| Templates: edit, publish | — | — | — | Yes | View only | — |
| PDF title and subtitle (Settings → Reports) | — | — | Yes | — | — | — |
| Queriosity switches (Settings) | — | — | — | Yes | Yes | — |
| SC Admin: Data Dictionary | — | — | — | Read | Edit all modules | Edit Data Exchange |
| SC Admin: Health, notify list | — | — | — | View | Yes | Yes (own module) |
| SC Admin: Run log | — | — | — | Yes | Yes | — |
| SC Admin: Smart parameters, PDF template layout | — | — | — | — | Yes | — |
| SC Admin: Global dashboards | — | — | — | Yes | Yes | — |

Rules in one place: `src/features/queryReports/access/access.ts` (the UI) and `qr_app.persona` plus `qr_app.require_admin` (the database); `service/admin.smoke.test.ts` and `distribution.smoke.test.ts` check that they agree. Delete stays owner-only or the Delete permission. SQL mode is part of Edit; there is no separate SQL permission.

---

## 3. The saved objects (final JSON)

All three live in SchoolCafé's database (`qr_app`); Insights has none of its own.

### Query Report (`qr_app.query_report`)
```json
{
  "id": "qr_0011", "version": 1, "name": "Import run detail",
  "scope": { "level": "District", "regionIds": [101], "ownerUserId": 101003 },
  "module": "DataExchange", "mode": "Visual",
  "visual": {
    "baseTable": "dbo.DE_ImportHeader",
    "fields": [
      { "id": "f1", "label": "Run started", "source": { "table": "dbo.DE_ImportHeader", "column": "CreatedOn" } },
      { "id": "f2", "label": "Vendor", "source": { "table": "dbo.DE_Config", "column": "VendorName" } }
    ],
    "filters": { "op": "AND", "conditions": [ { "field": "f1", "operator": "between", "value": { "param": "DateRange" } } ], "groups": [] },
    "summarize": null, "sort": [ { "field": "f1", "dir": "desc" } ]
  },
  "sqlText": null,
  "parameters": [ { "name": "DateRange", "label": "Run dates", "type": "dateRange", "required": true, "default": { "smart": "Last30Days" }, "semantic": "Date", "dependsOn": [] } ],
  "views": [
    { "id": "v1", "type": "table", "name": "Table" },
    { "id": "v_runs_day", "type": "widget", "name": "Runs per day", "widget": { "id": "w_seed_day", "...": "see Widget" } },
    { "id": "v_print", "type": "print", "name": "Print", "settings": { "groupBy": "Vendor", "subtotals": false, "pageBreak": false, "orientation": "portrait" } }
  ],
  "defaultViewId": "v_runs_day",
  "dependencies": { "tables": ["dbo.DE_Config", "dbo.DE_ImportHeader"], "columns": ["dbo.DE_Config.VendorName", "dbo.DE_ImportHeader.CreatedOn"] },
  "health": { "status": "Healthy", "checkedOn": "2026-12-09T02:00:00Z", "issues": [], "pii": false }
}
```
Visual-mode SQL is generated from `visual` on every run; only SQL mode stores `sqlText`. `dependencies` and `health` are written by the validation, never by hand. `health.pii` is a tag, not a status.

### Widget (`qr_app.widget`; also embedded in a report's `views`)
```json
{
  "id": "w_gd_fail_vendor", "version": 1, "type": "bar", "queryReportId": "qr_0017",
  "mapping": { "x": { "field": "Vendor" }, "y": { "aggregate": "COUNT", "label": "Failures" } },
  "filters": [ { "field": "Status", "operator": "equals", "value": "Error" } ],
  "sort": [ { "by": "y", "dir": "desc" } ], "top": null,
  "drill": { "mode": "rows", "path": [], "target": null },
  "format": { "title": "Failures by vendor", "numberFormat": "number0", "showLegend": true }
}
```
`type` is card, bar, line, table, pivot or map (`mapping.pivot = { rows, columns, values, totals }`, `mapping.map = { zipField, value, labelField? }`). Mapping fields point at the report's **output column names**. Every aggregate is computed in SQL over the report's own T-SQL wrapped as a derived table; nothing is added up in the browser.

### Dashboard (`qr_app.dashboard`)
```json
{
  "id": "d_0001", "version": 1, "name": "Data Exchange overview", "description": "…",
  "product": "Global", "scope": { "level": "Global", "regionIds": [], "ownerUserId": 1001 }, "module": "DataExchange",
  "filters": [
    { "name": "DateRange", "label": "Dates", "type": "dateRange", "semantic": "Date", "default": { "smart": "Last30Days" }, "appliesTo": ["w_gd_runs_day", "w_gd_fail_vendor"] },
    { "name": "District", "label": "Districts", "type": "multiSelect", "semantic": "District", "default": "all", "appliesTo": "all" }
  ],
  "layout": { "columns": 12, "rows": [
    { "cells": [ { "span": 4, "widgetId": "w_gd_errors" }, { "span": 8, "widgetId": "w_gd_fail_vendor", "title": "Optional title on this dashboard" } ] },
    { "cells": [ { "span": 7, "widgetId": "w_gd_runs_day" }, { "span": 5, "widgetId": "w_gd_exceptions" } ] }
  ] },
  "refresh": { "autoMinutes": 15, "cacheMinutes": 5 }, "pdf": { "templateId": "cybersoft-default", "orientation": "landscape" },
  "lastRefreshedOn": "2026-12-09T14:15:00Z"
}
```
A filter flows into a widget by **meaning**: District sets the districts the query runs for; Dates fills the report parameter whose meaning is Date; `appliesTo` can name widgets. `refresh` and `pdf` are stored but not used yet.

---

## 4. Database functions and what each checks

All are `public.qr_*` (65), called through the Supabase RPC. **Prototype auth:** each takes a context `{ persona, userId, regionId, at, piiViewer }` from the browser and enforces the permission model against it; production derives the context from the signed-in user. Errors carry SQLSTATE `QR403` (forbidden), `QR404`, `QR409` (conflict), `QR422` (invalid).

| Group | Functions | Checks |
| --- | --- | --- |
| Query | `qr_run_query` | Runs as the SELECT-only role `qr_reader`; 3 s statement timeout; row cap |
| Dictionary load | `qr_get_dictionary`, `qr_load_reference` (not granted to the browser roles) | Reads the dictionary, overrides, calendars, inactive smart parameters |
| Reports | `qr_list_reports`, `qr_get_report`, `qr_save_report`, `qr_clone_report`, `qr_delete_report`, `qr_toggle_favorite`, `qr_save_views`, `qr_list_templates`, `qr_set_template_status` | View, Create, Edit, Delete as in section 2; names unique per district; version check on save; every write audited; publish notifies owners of copies |
| Distribution | `qr_get_distribution`, `qr_save_distribution`, `qr_list_due_schedules`, `qr_record_delivery`, `qr_list_runs`, `qr_get_run_file`, `qr_create_export_job`, `qr_set_export_job`, `qr_list_recipients`, `qr_list_district_users`, `qr_list_audit` | Edit, or ownership with Create; PII-gated file download; district scoping |
| Inbox and settings | `qr_list_inbox`, `qr_mark_inbox_read`, `qr_delete_inbox_message`, `qr_get_pdf_settings`, `qr_set_pdf_settings`, `qr_get_queriosity_settings`, `qr_save_queriosity_setting`, `qr_set_queriosity_settings` | Own inbox only; PDF title by District IT; switches by CyberSoft roles |
| Run log, health | `qr_log_run`, `qr_list_recent_runs`, `qr_save_health` (system job: any persona may trigger it; it writes health and the dependency index and tells owners) | Scoped to what the person can see |
| Maps, reset | `qr_get_zip_locations`, `qr_reset_demo` | Reset is for the prototype only |
| Admin (`qr_admin_*`, 29) | dictionary overview, impact, save rules, set table status, resolve review item, set relationship, scan, history; health, users, notify list and owner, reassign owner, set off, reports for validation; run log; templates and versions; smart parameters; PDF overview and save; dashboards (list, get, widget views, save, clone, delete, refreshed) | `qr_app.require_admin(ctx, tab)` against `qr_app.persona.admin_tabs`; dictionary writes also check `dictionary_access` (all, one module, read) |

`access.ts` and `qr_app.persona` are kept in step by hand; the smoke tests fail if they drift.

---

## 5. Decisions and accepted changes

The full list, with the PO's reasons, is in `feature-notes.md` (Prompt 1 deviations; 2a and 2b answers; Prompt 3, 3b, 4 and 5 sections) and the brief's **Decision log**. The ones a developer is most likely to ask about:

- **Query safety:** five layers; the prototype runs layers 1 to 4 in the browser (`engine/`, `node-sql-parser`) and the database only executes. Production runs all of them on the server.
- **Data Dictionary is the rules layer:** Visible, Hidden, PII, Show as name, Blocked; default deny; PII is rejected anywhere in a query for people without the PII viewer role (filters included). Overrides are rows (`dd_override`), merged when the dictionary loads, so a rule change applies on the next run.
- **Hidden columns** are CyberSoft-only; Blocked is never visible; district users never see raw ids.
- **SchoolCafé never shows Chart or Pivot;** Insights does, behind the Queriosity switches. A switch that is off hides views; nothing is deleted.
- **Templates** are copied, never linked; publishing a new version tells copy owners.
- **Distribution:** the PII check is per recipient at send time; a recipient without PII access gets the file without PII columns if the rest of the report allows it, otherwise the send to them is blocked; external addresses and FTP never get PII.
- **Health:** Healthy, Needs attention (a Hidden column district users lose), Broken (won't compile). PII use is a tag, not a status. A Broken scheduled report skips its send and tells its owner.
- **Dates** are MM/DD/YYYY h:mm AM/PM everywhere (file names keep ISO); formats are Excel (.xlsx), CSV, Tab-delimited, Pipe-delimited, PDF; the PDF never hyphenates and says "Contains PII" (or "Contains student PII" for student data).
- **Weeks** start Monday; the school year starts in August; "today" is fixed at Wednesday, December 9, 2026 (`engine/demoClock.ts`).
- **PM review required:** 15 dictionary overrides (the table in `feature-notes.md`) and the dictionary seed's tags generally.
- **Prompt 6 accessibility fixes** (below, section 7).

---

## 6. Known gaps and follow-on scope

- **Dashboards:** export (PDF), Email Now and Distribute for dashboards; Insights **Mine and District** dashboards and "Add to dashboard" from a report (brief D1); auto-refresh timers (a Refresh button reloads every widget); drill paths and drill-to-report on dashboard widgets (a click opens the rows behind it); filters beyond Dates and Districts.
- **Data Dictionary:** editable **overrides at scale** (only the mirrored tables are editable, rule changes are per column), "Default format" and the "Override rule" toggle on a column, editing a Chained table's chain, smart-parameter rules (read-only: they are code), template authoring beyond Edit.
- **Server-side validation and scan:** health is computed in the browser (production: SQL Server describes each query without running it, as a nightly job); the schema scan compares the mirrored schema with the dictionary (production: the real source schemas, including renames).
- **The other 675 tables** of the 707 in the dictionary are not in the prototype. 32 are mirrored.
- **Queriosity:** the browser back button isn't guarded on leave; widgets can't use a report's hidden output columns; chart-as-image redraws the legend onto the picture; saved views edited in Run Now are for the session only.
- **Delivery** is simulated: email, inbox, FTP (Test connection decides from the host name), the background job (a button), file storage (gzip + base64 in a table), the full-download queue (a timer).
- **Excel** is written by a small package-free writer; production should use a library.
- **Maps** use `react-simple-maps` with `us-atlas` and a ZIP-to-coordinates table.
- **Reports Directory** is a production page copied into the prototype; its own contrast and unnamed-button findings are in that page's files (`src/prototype/productionFiles.json`) and were not changed.

---

## 7. What production must do differently

- **SQL Server, not Postgres.** The engine emits T-SQL for display and Postgres to run (a translator in `engine/compiler.ts`). Production runs the T-SQL; drop the translator.
- **ScriptDom** (required) replaces `node-sql-parser` for parsing and for the dependency index; run it **on the server**, not in the browser.
- **A read-only login** with `DENY` on blocked tables, a **row limit** and a **timeout** on the server, and the **run log** written by the server (the prototype's `statement_timeout` for the anon role stands in).
- **RegionId wrapping.** Every table reference is wrapped so a query can only see the caller's districts (`engine/scope.ts` rewrites each table into a scoped derived table; chained tables scope through their chain). Production uses the developers' RegionId sanitizer on the server, and the caller's districts come from the signed-in user, never from the request.
- **Real authentication.** Replace the context object with the signed-in user's id, role and districts; remove `qr_reset_demo` and the persona switcher; the anon key must never reach `qr_run_query`.
- **The PII viewer role** comes from the real role check (`piiAccessFor` in `access.ts` is a stand-in driven by the demo toggle).
- **Validation and scan** as server jobs; **delivery** through the existing distribution framework; **file storage** in Azure Blob Storage; **time zones** resolved in the district's real time zone.
- **Dictionary seed:** PM review of every tag before production (the prototype treats "suggested" as approved). The seed file no longer contains the spreadsheet-artifact column `Match`.
- **Secrets:** FTP passwords are never stored by the prototype; production stores them in a secret store.

---

## 8. Quality notes (Prompt 6)

- **Accessibility audit** (a script that walked every key screen as each persona; not shipped): every button, link and field on SchoolCafé Query Reports, Queriosity, SC Admin and Global dashboards has an accessible name; text meets WCAG AA contrast; every one of the first 25 Tab stops on each screen shows a focus indicator; drawers move focus in, close on Escape and return focus; row menus and widget menus close on Escape. Fixed: Quick Search text contrast in the SchoolCafé header, the district picker (search, one alphabetical list, Escape), a keyboard way to move dashboard widgets (arrow buttons beside drag), a text alternative for every chart (title, summary line, "Show as table"), widget menu Escape and outside-click.
- **Charts:** every category is labelled (angled and shortened, full name on hover and in the data table); counts use whole-number ticks; series colours are at least 3:1 and chart text 4.5:1 against white (`insights/contrast.ts`, tested).
- **Tests:** unit tests for the engine, access, workspace and admin rules; `QR_SMOKE=1 npx vitest run src/features/queryReports/service` runs the live checks (permissions agree with `access.ts`, admin areas by persona, dashboards, distribution, views). The smoke tests clean up what they create.
- **Reset demo data** was run and checked: inbox empty, run log and history back to the seeded rows, three seeded dashboards, the seeded dictionary rule, review queue and health cases. Reset needed a fix this prompt (a `DELETE` without a `WHERE` in the admin seed, which the database rejects).
