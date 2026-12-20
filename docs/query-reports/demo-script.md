# Demo script: Query Reports, Queriosity, SC Admin and Global dashboards (15 minutes)

Run the prototype with `npm run dev` and open `/sc/reports/query-reports`. The yellow **prototype bar** at the top switches who you are ("Viewing as") and the district. "Today" is fixed at **Wednesday, December 9, 2026, 8:15 AM Central**. Click **Reset demo data** (confirm) before you start, and again afterwards if you want a clean slate. Times are approximate; the whole walk is about 15 minutes.

The Queriosity switches start as seeded: Cedar Valley has Show Queriosity and Chart view on, Pivot view **off**; Harbor Point has all three on; Mesa Ridge has them off. Turn **Pivot view** on in the bar for Cedar Valley when you reach the pivot step (the saved pivot tab and the Pivot tab appear), or demo the pivot as District IT in Harbor Point.

---

## 1. District Editor (3 min): build and fix your own reports
*Viewing as **District Editor**, district Cedar Valley Unified. You are Jordan Brightwater.*

1. **List (screen 1).** Point out the Name, Module, Mode, Scheduled and Distributed columns, the star, and the health badge on a report. The ⋮ menu lists only what you may do.
2. Open **Failed imports, last 30 days**: click its name (it runs). **Point out:** the result grid, "Preview" versus a full Run, **Export** (Excel, CSV, Tab-delimited, Pipe-delimited, PDF), **View SQL** (read-only, with Copy).
3. Click the **edit pencil** on **Active Sites by Site type** (yours). **Point out:** Module is locked on a saved report; the **Data panel** on the left (friendly names, PII tag, no raw ids); the **Visual | SQL** toggle. Click a column chip to open **column settings** (screen 4) and show "Convert date to text".
4. Click **+ Filter** (screen 5). **Point out:** "Use parameter" with a smart default, and that the parameter label is "Run dates", never the value.
5. Turn on **Group and total the rows** (the section is called Summarize). Point out Count, and that "District" is an unchecked group-by only when a Global user has several districts in scope.
6. Click **Print**: group by, subtotals, page breaks, orientation. Click **Save** (screen 6); cancel.
7. **Now Editor can also fix other people's reports:** go back to the list and open the ⋮ menu of **Adult import staff roster** (owned by District IT). The pencil and **Distribute Now** are there; the **Delete** entry is not (Delete is owner-only, or needs the Delete permission).

## 2. District View-only (1.5 min): run, don't change
*Viewing as **District View-only** (Riley Ashdown).*

1. The list has no **New** button and no pencil. Run **Import runs by vendor (last week)**.
2. Open **View Configuration** (screen 9): the plain-English summary, saved views (name and type), SQL, parameters, distribution, scheduling, health. **Recently Run Reports** (screen 10). **View History** (screen 11): changes in words ("Distribution turned on: CSV to Email, Inbox and SFTP").
3. **Email Now** (screen 8) is available to View-only. **Point out:** each recipient's PII access decides what they get.
4. Run **Adult import staff roster**. **Point out:** the **PII** tag on the report in the list. (As District Editor, Reports → **Run Now** on the same report shows "3 columns hidden: you don't have PII access" above the table.)

## 3. District IT (3 min): everything in your district, SQL mode, distribution
*Viewing as **District IT** (Morgan Calloway). The PII viewer box is ticked.*

1. Open **Adult import staff roster**: the PII columns show. Switch **PII viewer** off in the bar and run again: PII is rejected, not masked. Switch it back on.
2. In the workspace, click **SQL** (one-way for a saved report; for a new report you may switch back while it is unedited). Show the editor's autocomplete from the Data Dictionary and the underlined blocked or hidden fields.
3. **Distribute** (screen 7): Email, Inbox, SFTP; format; "Minimum rows"; schedule (Mon and Wed 7:00 AM). **Point out:** a recipient without PII access.
4. **Distribute Now** from the list ⋮, then **Run due schedules now** in the bar to stand in for the background job. Open the **Inbox** in the bar to see the message.
5. **Settings → System Settings → Reports**: District IT sets the PDF title and subtitle (only District IT can edit these).
6. **Queriosity** (left nav): open **Import run detail** (Q2). Click **Open** (Q1): the search finds reports *and* templates. Click the **Runs per day** tab (Q3 chart settings) and **Vendor by status** (Q4 pivot). **Export** on the pivot offers "Pivot as Excel".
7. **Reports** (the Reports Directory): the **QR** rows; **Run Now** opens a drawer; with **Show Queriosity** off in the bar, the report stays listed and Run Now shows the Table only, and Edit and "+ New Query Report" disappear.

## 4. Customer Support (Global) (3.5 min): any district, templates, health, dashboards
*Viewing as **Customer Support (Global)** (Dana Kettering).*

1. In the workspace, the **District** control appears: pick several districts, or **All districts**. It is one alphabetical list with search. A **District** column is added to plain lists.
2. **SC Admin** (⚙ at the top right of the Query Reports list, or the shield in the left rail). **Data Dictionary** (A1): read-only for Customer Support. **Health** (A4): the banner leads with problems ("2 broken · 21 healthy"); click **Broken reports**: *Legacy vendor export* (a column no longer exists) and *Vendors and contract notes* (a column is blocked). **Needs attention**: *Vendors by date added* (a Hidden column district users lose). Click **Validate now** and show the wording does not change.
3. **Notify owner** on *Vendors and contract notes*, then switch to **District IT** and open **Inbox**: the message names the report and links to it.
4. **Templates** (A5): publish, unpublish, versions and copies. **Run log**: filter by Outcome = Blocked to see a refusal and its reason.
5. **Global dashboards**: the list shows last refreshed. Open **Data Exchange overview**.
   - Change **Dates** to *Last 7 days* and **Districts** to one district: widgets reload. The errors card does not move with the dates; its footer says so.
   - Click a bar in **Failures by vendor**: the rows behind it. Open a widget's ⋮ menu → **Open Run Now**.
   - Open **Global presence**: the district map sized by students (hover a bubble for district, ZIP and value).
6. **Edit** a dashboard: drag a widget by its handle (or use the arrow buttons), resize, retitle, **Add widget** (search the saved views, preview, place it). Leave with unsaved changes to see the warning; choose **Cancel** to discard.

## 5. Platform admin (4 min): own the rules
*Viewing as **Platform admin** (Alex Lockridge).*

1. **Data Dictionary → Review queue**: tables still Suggested need PM review, plus what the scan found (`RetryCount` new, `VendorCode` dropped). Click **Scan now** on Health.
2. Open **Vendors** (A2). In **Columns**, set **Status** to **Hidden** and click **Save**: the **impact check** (A3) lists the reports that use it ("Used by 2 reports…") and what happens to each. **Cancel** (or Confirm to notify the owners).
3. Set **Description** visibility back to Visible, save, run **Validate now**: *Vendors and contract notes* turns Healthy. Block it again: the impact check lists the report; Confirm; Validate now: it is Broken again and its owner is told.
4. **Relationships** and **Used by** and **History** tabs: accept a suggested link; see every report that uses the table; see who changed what.
5. **Smart parameters** (A6): "All Sites" depends on Site type; switch one off and see it leave the filter choices.
6. **PDF template** (A7): edit the layout, see the preview with a district's title and subtitle, and note the PII notice is automatic ("Contains PII", or "Contains student PII" for student data).
7. **Health → Orphaned reports**: *Never run*, *Owner disabled*. **Reassign owner**, **Turn off**, or **Delete** (a small confirmation).
8. Finish with **Reset demo data** to return everything to the seeded state.

---

## Things worth saying out loud
- **Fake data only**, and the browser does the safety checks; production does them on the server (see `handoff.md`, section 7).
- **Sites**, never "schools". **Query Reports** in SchoolCafé, **Queriosity** in Insights.
- **Nothing is deleted when a switch is turned off**, and **PII is a tag, not a problem**.
- Every page works with the keyboard: Tab, Enter, Escape closes a drawer or menu and returns you where you were.
