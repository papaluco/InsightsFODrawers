# Insights Goals — UI Prototype Spec

Source: Insights Goals BRD v1.0 (Nov 14, 2026), epic NXT-78508. This file condenses the BRD for a **UI-only** prototype. BRD section numbers are cited as (§x.x) so the dev team can trace every screen back to the requirement.

## 0. Prototype ground rules

- UI only. All numbers, statuses, intervals, trends, observations and history are **precomputed in mock data**. No calculation engine, no proration math, no permission checks, no API calls.
- The UI reads mock data through `goalsMockService.ts` (never imports mock files directly), so the dev team can swap the service for real APIs.
- "Today" is a fixed constant: **Wednesday, December 9, 2026** (`DEMO_TODAY`). All day counts ("Starts in 26 days", "9 days remaining") are written to match it.
- Current school year: **SY 2026–27** (Aug 17, 2026 – May 28, 2027). Also show SY 2025–26 (past) and SY 2027–28 (future).
- SY 2026–27 calendar facts the mock data uses: Labor Day Mon Sep 7, 2026 (4-day week); Thanksgiving week Nov 23–27, 2026 (operating Mon–Tue only); winter break Dec 21, 2026 – Jan 1, 2027 (no operating days); spring break Mar 15–19, 2027 (no operating days).
- Comment components with the story key they belong to (NXT-78505, 78511, 78516, 78517, 78518, 78519, 78520).

## 1. Terminology (applies to all UI text)

- Say **Sites**, never "schools", in every label, statement and message. A site scope can include non-school locations (central office, warehouse). The BRD says "schools"; the prototype corrects this.
- Lifecycle state labels: **Draft, Scheduled, Active, Achieved, Not Achieved, Unable to Evaluate, Cancelled** (§8.1).
- Data labels: **Awaiting Data**, **Pending** (future interval), **In Progress** (unfinished interval), **Prorated**, **Excluded — no operating days** (§7.2–7.4).
- Measurement patterns: **Recurring interval** and **Final result** (§7.1).
- Scope: **Individual** ("Each site must meet the target") and **Combined** ("Selected sites must meet it together") (§5.4).
- Target conditions: **At least**, **At most**, **Within a range** (§5.5).
- Revision badge: **Revised** (§8.3).
- Explanatory text (what Awaiting Data means, why a goal is Unable to Evaluate, what recalculation means) goes behind an **info icon tooltip** (reuse `InfoTip`), not as permanent text on the page.
- Use the `insightsFavorable / insightsUnfavorable / insightsNeutral` tokens for good/bad. Never rely on color alone: every state also has a label or icon (§15.2).

## 2. Screens

### 2.1 Dashboard entry (NXT-78505, §4.1)
A **Goals** button in the Insights dashboard header action group, same style as Compare. Opens the Goals overlay the same way Compare opens Performance Comparison.

### 2.2 Goals page (NXT-78505, §4.2)
- Full-screen overlay matching Performance Comparison: "Back to Insights", icon tile, title **Goals**, subtitle.
- School-year selector (defaults to SY 2026–27). This is a simple approximation for switching mock years only; production uses its existing school-year picker.
- Filters: **Status** (multi), **KPI** (multi), **Sites** (reuse site picker; matches goals containing any selected site). Filters combine. "Clear filters" never changes the school year.
- Actions: **Add Goal**, **Clone Goals** (needs a selection), **Clone All Goals**, **Bulk Update** (needs an eligible selection).
- Selection mode: checkboxes on cards, used by Clone and Bulk Update.
- Card grid, all statuses shown by default.
- States: loading (skeleton cards), no goals for this year (with Add Goal), no results for these filters (with Clear filters), retrieval error (with Retry). Add a demo-only state switcher so all four can be shown.

### 2.3 Goal cards (NXT-78511, §9)
Every card: KPI, generated statement, site label + count, Individual/Combined, baseline, target condition with units, progress (variant-specific), start–end dates, timing label, lifecycle chip, Revised badge when applicable, actions menu (View details, Edit, Clone, Cancel Goal, as eligible).

**No generic percent-complete bar.** Progress depends on the variant:

| Variant | Progress display |
|---|---|
| Final result, rate | Actual vs target for the measurement window, gap where meaningful. Before the window: "Measurement starts May 3, 2027", never a zero actual. During the window: actual marked **Partial**. |
| Final result, cumulative total | Running total vs target, remaining amount, marked Partial until the window ends. |
| Final result, endpoint (inventory) | "Measured on Dec 18, 2026" plus latest snapshot value and date. |
| Range target | Actual shown against the band (e.g. 10–14 days), inside/outside indicator. |
| Recurring, combined or single site | "13 of 15 evaluated weeks met · 87% achieved · 80% required" plus "1 awaiting data". |
| Recurring, individual | "3 of 5 sites meeting requirement so far", never a combined actual. Flag sites that can no longer meet it. |
| Draft | Configuration only, no achievement. Show what's missing. |
| Completed / Cancelled | Final outcome and relevant end or cancellation date. |

Timing labels use calendar days: "Starts in X days", "X days remaining", "Ends today", "Ended Nov 6, 2026", "Cancelled Oct 15, 2026" (§9).

### 2.4 Add / Edit guided setup (NXT-78516, §4.3, §5)
Steps, one decision at a time, with Back/Next:
1. KPI and measure (Waste: dollars or percentage)
2. Sites (reuse site picker)
3. Individual or Combined (only when more than one site)
4. School year and goal dates (smart-date presets with resolved dates shown, or custom)
5. Measurement pattern: Recurring interval (cadence) or Final result (measurement window or endpoint)
6. Baseline and target: historical actual shown first ("Last school year's Lunch participation was 29.4%", period visible, change-period control), then condition + value(s)
7. Success requirement (recurring only): Every interval, or At least __% of intervals
8. Purpose ("Why is this goal important?") + review + **Save Draft** / **Activate Goal**

Always visible: a **goal statement that grows** as answers are given, using explicit values ("increase from 29.4% to at least 30%"). Edit reuses the same flow, prefilled. Changing an earlier answer flags the later answers it invalidates. Warn before discarding unsaved changes. Editing an Active/Scheduled goal with a material change shows a recalculation warning before saving (§8.3). Baseline unavailable shows "Unavailable", never 0 (§6.2).

The historical-context and baseline step is **designed for Goals**. It does not copy the Benchmark configuration UI (a large KPI-by-site grid that doesn't fit this flow). It shows one KPI's history for the selected sites and lets the user pick the baseline period. The prototype's design is the intended UI; only the data behind it comes from existing Benchmark historical-actual logic.

### 2.5 Details drawer (NXT-78517, §4.4, §10, §11)
Opens from a card without leaving the page; closing preserves year, filters and selection. Sections, top to bottom:
1. Summary: statement, status, timing, target, baseline + period, current result, recurring success / site achievement, data refresh time
2. Definition: the saved questions and answers; **Edit** opens the guided flow
3. Sites breakdown (multi-site, expandable inline): Individual shows per-site baseline, actual, target, success, achievement; Combined shows contribution to the group gap, **no per-site pass/fail**
4. Interval results (recurring, expandable): dates, actual, target (prorated where applicable), result, data status, closure exclusions. Individual goals: pick a site first
5. Trend chart: actuals with target line or band; individual goals pick one site (no overlay of all sites); trend label Improving / Stable / Worsening, or "Not enough data to assess a trend"
6. Calculated observations: remaining gap, required remaining performance, successes still needed, top contributing sites
7. Original vs Current (revised goals only)
8. History (collapsed, newest first)

Drawer actions: Edit, Clone, Cancel Goal (as eligible).

### 2.6 Clone (NXT-78518, §12)
- Single clone: opens guided setup prefilled as a new goal.
- Batch (Clone Goals / Clone All Goals): review list with deselect, destination year (default: same year for Clone Goals, next year for Clone All), per-goal resolved dates, custom dates flagged for review, baseline suggestion, invalid copies flagged. Finish with **Save All as Drafts** or **Activate All**, then a results summary with links to the new goals.

### 2.7 Bulk Update (NXT-78519, §13)
Designed for Goals rather than copied from the Benchmark bulk-update screen; the BRD's reference to the Benchmark model covers behavior (method, preview, per-item results), not layout. Selected Draft/Scheduled/Active goals with compatible measures. Range goals and completed/cancelled goals are ineligible and flagged. Choose increase/decrease and method (percentage points for % measures; dollars or relative % for $ measures). Preview table current → proposed. Recalculation note for activated goals. Results summary listing successes and failures.

### 2.8 Cancel (NXT-78520, §8.4)
Confirmation dialog naming the goal, explaining that evaluation stops, the record stays and it's excluded from achievement totals. Optional reason. Available for Draft, Scheduled, Active.

## 3. Mock goal catalog

Use these goals. Pick real site IDs and names from `DEMO_SITES` / `siteRegistry.ts` by site type. Generate supporting detail (intervals, per-site rows, trend points, observations, history entries) that agrees with the numbers below.

### SY 2026–27

| # | Goal | State | Key display facts |
|---|---|---|---|
| G1 | Lunch participation, **Final result**, at least 30% during May 3–28, 2027. All sites, Combined. Goal dates Aug 17, 2026 – May 28, 2027. Baseline 29.4% (SY 2025–26). (BRD §14.1) | Active | Card: "Measurement starts May 3, 2027". Drawer trend shows monthly context Aug–Nov (28.9, 29.6, 30.2, 29.8%) labeled as context, not part of the result. 170 days remaining. |
| G2 | Lunch participation, **Recurring monthly**, at least 60% in at least 80% of eligible months. 5 Elementary sites, **Individual**. Aug 17, 2026 – May 28, 2027 (10 eligible months, 8 needed per site). (§14.2) | Active | Completed months Aug (partial) – Nov. Sites A, B, D: 4 of 4 met. Site C: 3 of 4 (below 80% so far, still achievable). Site E: 1 of 4 (can no longer reach 8 of 10). Card: "3 of 5 sites meeting requirement so far · 1 site can no longer meet it". |
| G3 | Same 5 Elementary sites and target as G2, **Combined**. (§14.3) | Active | Combined monthly: Aug 61.2% (partial), Sep 62.5%, Oct 59.4%, Nov 60.8%. 3 of 4 met, 75% achieved, 80% required. Needs 5 more of 6 remaining. Breakdown shows contributions weighted by volume; Site E contributes most to the gap even though Site C has the lowest %. |
| G4 | Revenue, **Recurring weekly**, at least $1,000 per week in at least 80% of eligible weeks. 1 High site. Aug 17 – Dec 18, 2026 (18 eligible weeks, 15 needed). (§14.4) | Active | 16 completed weeks: 13 met, 2 not met, 1 awaiting data (Nov 30 week). Labor Day week target $800 (Prorated, 4 operating days). Thanksgiving week target $400 (Prorated, 2 operating days), met with $455. Current week In Progress, last week Pending. 9 days remaining. |
| G5 | A la Carte, **Recurring weekly**, at least $500 in at least 80% of 12 weeks. 1 Middle site. Aug 17 – Nov 6, 2026. (§14.5) | Unable to Evaluate | 10 evaluated, 8 met, 2 awaiting data. 10 needed. Explain via info tooltip: the 2 missing weeks could change the outcome. Ended Nov 6, 2026. |
| G6 | Waste (**percentage**), **Final result**, at most 8.0% during Oct 1–30, 2026. Middle sites, Combined. Baseline 8.6% (Oct 2025). | Achieved | Actual 7.1%. Ended Oct 30, 2026. |
| G7 | MPLH, **Recurring monthly**, at least 16.0 every month. 1 High site. Aug 17 – Nov 30, 2026. | Not Achieved | Aug 16.4 (partial), Sep 16.8, Oct 15.6, Nov 16.2. 3 of 4 met, every month required. Ended Nov 30, 2026. |
| G8 | Breakfast participation, **Final result**, at least 29.5% (originally 30%) during Nov 2, 2026 – Jan 29, 2027. Elementary sites, Combined. (§14.6) | Active, **Revised** | Current 29.1%, Partial (through Dec 8). History: created Oct 14, activated Oct 20, target revised Dec 1 (30% → 29.5%) with recalculation. Drawer shows Original vs Current. |
| G9 | Revenue, **Final cumulative result**, at least $50,000 from Jan 4 – May 28, 2027. 1 Middle site. | Scheduled | "Starts in 26 days". Baseline $47,320 (same window SY 2025–26). |
| G10 | Inventory Value, **Final endpoint**, at most $25,000 on Dec 18, 2026. 1 Central Office site. | Active | "Measured on Dec 18, 2026". Latest snapshot Nov 30: $26,850 ($1,850 above target). 9 days remaining. No benchmark exists for this KPI; that's fine. |
| G11 | Inventory Turnover Rate, **Recurring monthly**, **within 10–14 days** every month. 1 Central Office site. Aug 17 – Dec 18, 2026. | Active | Aug 12.1, Sep 13.4, Oct 13.9, Nov 11.8. 4 of 4 met. Range target, so ineligible for Bulk Update. |
| G12 | ENP, at most 5%, High sites. Target and measurement pattern not set. | Draft | Card shows configuration so far and "Missing: measurement pattern, target". |
| G13 | Snack participation, **Recurring monthly**, at least 15% every month. Child Care sites, Combined. Aug 17, 2026 – May 28, 2027. | Cancelled | Cancelled Oct 15, 2026. Reason: "Snack program paused at child care sites." Results retained for Aug (14.2%) and Sep (15.6%). |
| G17 | MEQs, **Recurring weekly**, at least 2,000 MEQs per week, **every week**. 1 Elementary site (Garfield Elementary; single site, so no Individual/Combined). Nov 2, 2026 – Jan 29, 2027. Baseline 1,960 average weekly MEQs (same weeks SY 2025–26). Added in review (Dec 2026) to show **Excluded** weeks (§7.4). | Active | 13 weeks, 11 eligible, 11 needed. Weeks of Nov 2, 9, 16, 30 met; Thanksgiving week (Nov 23) target 800, Prorated (2 operating days), met with 845. 5 of 5 evaluated met. Dec 7 In Progress, Dec 14 Pending. Dec 21 and Dec 28: **Excluded — no operating days** (winter break). Jan 4, 11, 18, 25 Pending. 51 days remaining. |

### SY 2025–26 (past)

| # | Goal | State | Key display facts |
|---|---|---|---|
| G14 | Meals, **Final cumulative result**, at least 1,200,000 meals Aug 18, 2025 – May 29, 2026. All sites, Combined. | Achieved | Actual 1,236,410. |
| G15 | Lunch participation, **Recurring monthly**, at least 55% in at least 80% of months. 3 High sites, Individual. | Not Achieved | 2 of 3 sites met the requirement. |

### SY 2027–28 (future)

| # | Goal | State | Key display facts |
|---|---|---|---|
| G16 | Lunch participation, **Final result**, at least 31% during May 2028. All sites, Combined. Cloned from G1. | Draft | Baseline: "Unavailable" (SY 2026–27 May not yet recorded). History: "Cloned from [G1 statement]". |

## 4. History entry shape (§11)

Each entry: timestamp, actor (user name, or "System" for automated outcome changes), action (Created, Activated, Edited, Revised, Baseline changed, Cloned from, Bulk updated, Cancelled, Outcome updated), and old → new values where relevant.

## 5. Out of scope for the prototype

Real calculations, proration logic, trend thresholds, permission enforcement, API integration, persistence across reloads, Scorecards, forecasting, AI analysis (§2.2).
