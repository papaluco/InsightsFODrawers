# Onboarding (demo): Discovery

**Date:** 2026-12-01 · **Branch:** `main` · **Scope:** read-only investigation of this repo plus the source documents. No source code was changed.
**Verdict legend:** Reuse as-is · Extend · Build new

Sources read: `source/epic-and-stories.md` (4 epics, 25 stories from Jira), `source/brd.md`, `source/ui-spec.md`, `source/questions.json` (45 definitions), `source/question-mapping.md`, SME notes and six screenshots in `source/sme-screenshots/`. Decisions already made with the product owner are in `feature-notes.md` ("Decisions"); this file does not repeat them except where they affect the repo.

---

## TL;DR: what most affects the plan

1. **Nothing in this repo is a generic data grid.** `ReportListTable` is welded to report types, and `ReportFilters` to reports. What *is* reusable as-is: `ReportPaging`, `MultiSelectDropdown`, `SortIcon`. We build one small generic table for the Onboarding list, plus Metrics.
2. **Toasts are not app-wide.** `ToastProvider` is mounted only inside the Performance Comparison overlay, and supports only `info` and `success`. Onboarding needs to mount its own provider and add an error/warning tone. (Extend.)
3. **Persona simulation has a head start.** `SettingPage.tsx` already has `MOCK_USER_ROLE = 'customer_support'` and `['customer_support', 'technical_support']` as role names. Those are the two roles we need. The gate is a hardcoded constant, though, so the persona switcher is new.
4. **Mock "System Settings" in the repo cannot be used for fulfillment.** `mockSystemSettingsData.ts` holds unrelated Insights settings (snake_case codes like `enable_app_usage_tracking`). None of the SchoolCafé codes (`ONLINEFRE`, `BCKDATELG`, `MAXAMTRC`, …) exist. Onboarding gets its own mock target systems and must not touch the existing store (rule: don't change existing behavior).
5. **Tests are now possible, but only for pure TypeScript.** Vitest runs `src/**/*.test.ts` in a `node` environment. There is no jsdom, so no component tests. That matches our rule of keeping logic out of React; every rule module below should come with a `.test.ts`.
6. **There is a pre-existing baseline of errors.** Typecheck: 93 `error TS` lines. ESLint: 130 problems (117 errors, 13 warnings). We must add zero in new and touched files.

---

## 1. Repo facts that matter

| Area | Finding | Where |
|---|---|---|
| Stack | Vite 5, React 18.3, TS 5.5, Tailwind 3.4, `react-router-dom` 7, `zustand` 5 (with `persist`), `lucide-react` 0.344, `react-datepicker`, `@react-pdf/renderer`, `recharts` | [package.json](../package.json) |
| Hosting pattern | Settings Hub cards (`navigate('/settings/json-payload-demo')`) plus a route in `RoutesProvider` | [SettingPage.tsx](../src/pages/SettingPage.tsx), [RoutesProvider.tsx](../src/components/Common/RoutesProvider.tsx) |
| Layout | Pages render inside `LayoutMen` (`max-w-[1600px]` container, `p-8`) | [LayoutMen.tsx](../src/components/Common/LayoutMen.tsx) |
| Service pattern | `src/services/*Service.ts`: async wrappers with an in-memory store and a `delay()`, "so they can be swapped for a real API" | [systemSettingsService.ts](../src/services/systemSettingsService.ts) |
| Persistence | `zustand/persist` already used for preferences. No Supabase needed (and out of scope). | [useInsightsPreferencesStore.ts](../src/store/useInsightsPreferencesStore.ts) |
| Feature folders | `src/features/performanceComparison/` is the precedent for a self-contained feature | [src/features/](../src/features) |
| Existing production "Customer Onboarding" | Seen in the SME screenshots under Support. **Not in this repo; untouched.** | `source/sme-screenshots/` |

## 2. Reuse map

| Need (spec screen) | Repo piece | Verdict |
|---|---|---|
| Onboarding list, Metrics tables (UI-01/14/15) | `ReportPaging`, `SortIcon`, `MultiSelectDropdown` | Reuse as-is. The table itself is **Build new** (generic, small). |
| Preset views (Jira-style quick filters) | Nothing | Build new (a small chip bar that sets the filter state) |
| Drawers: Details, Add/Edit, Audit (UI-02..04, 16) | Many (30+). Two shapes exist: full-screen (`SystemSettingsDrawer`) and right slide-over. The Audit package is a `max-w-md` right slide-over. | Reuse the slide-over shape for Details/Add/Edit/Audit. Match, don't invent. |
| Details card styling | `ViewConfigDrawer` has `ConfigCard`/`Field` helpers (labelled-value layout) | Extend (lift into a shared helper only if we need it more than once; otherwise copy the look) |
| Audit History (UI-16) | `C:\GitHub\audit-history-reference\portable` (Tailwind 3 + lucide, compatible). Gaps: single entity, no actor shown, raw JSON details. | Extend: add actor, scope (Configuration / Checklist / Data Exchange / overall), readable before/after. Keep the look. |
| Dialogs (Cancel, Return, Approve) | No generic confirm dialog found (`SystemSettingEditModal`, `EmailModal` exist for specific uses) | Build new `ConfirmDialog` |
| Toasts | `Toast.tsx` + `toastContext.ts` | **Decided at build time:** left untouched; the feature has its own small provider with an error tone (`components/ui/toast.tsx`) so no shared file changes |
| Date inputs | `react-datepicker` | Reuse |
| PDF export (View Details) | `@react-pdf/renderer` in `components/Downloading/PDFGen` | Reuse the approach; document is new |
| Metrics charts (UI-15) | `recharts` plus `components/Common/charts` | Reuse |
| Tabs, stepper-style status chips, question renderer | Not checked in detail. Assume **Build new**; the question renderer is the biggest piece. | Build new |
| Persona / permissions | Role names in `SettingPage.tsx` | Build new (access module + persona switcher, persisted) |
| Telemetry | Insights screens call `trackInsightsEvent` on every action | Skip for onboarding (different product area). Proposed; confirm. |

## 3. Proposed structure (for `spec.md` to confirm)

```
src/features/onboarding/
  domain/        pure TS: types, lifecycle + checklist state machines, access rules,
                 question engine (showWhen, validation, progress), fulfillment planner,
                 due-date / "needs attention" rules, status rollups   (+ *.test.ts)
  data/          questions.json (copied from source), mock districts/users/modules/licenses/imports
  services/      async, in-memory + zustand persist: records, responses, audit events,
                 fulfillment adapters (System Settings, Site, FamilyHub, Program): real payload, mock response
  components/    list, Add/Edit, Details, Checklist renderer, Review, Fulfillment, Data Exchange, Verify, Metrics, Audit
src/pages/OnboardingDemoPage.tsx   route: /settings/onboarding-demo/*  (nested routes)
```
Only existing files touched: `SettingPage.tsx` (one card) and `RoutesProvider.tsx` (one route), per the notes.

## 4. Source documents: what is settled, what isn't

**Settled with the product owner:** see `feature-notes.md` (scope, roles, Data Exchange mock, statuses, one list with preset views, merged review and fulfillment screens, due date, defaults for gaps).

**Still to do before coding:**
- **Mapping pass.** Work through `questions.json` with the product owner and clear the over-cautious `reviewNeeded` flags using the screenshots. What the screenshots already show:
  - Charge-limit questions (POS-19..22) map to **Accountability → Configuration → Charge Limits**. This is district defaults for six patron types (Free, Reduced, Paid, Staff, Visitor, Prog Adult) × Meal / A La Carte, with site overrides that district changes do not touch. It is not a System Setting.
  - POS principal-account and visitor settings live on **Site Configuration → POS Configuration** (per-setting, site-scoped).
  - Grace period lives on **Program Configuration → Carryover Eligibility** (academic year, date range, "Set for all sites").
  - The .09 incentive lives on **Reimbursement Rates → Performance-Based Incentives** (Starting Month, Additional Rate).
  - ADA/AF are entered monthly per site on the **Attendance** page (so ADA stays manual).
  - SNAP/TANF/FDPIR case formats are System Settings regex values.
  - One FamilyHub setting is unresolved; mock it as a flagged stub.
- Read the `rules` block and the null-`required` handling in `questions.json` (UI spec says use clearly-labelled prototype conventions where unspecified).
- **Due date semantics.** Defaults assumed unless changed: required on Add; stops counting when the district submits; "no activity for 14 days" kept as a secondary needs-attention rule.

**Deviations from Jira to record for the later Jira regeneration:** Question Settings (UI-06) added; one list replaces NXT-78504 + NXT-78534; due date added; Draft→Active trigger defined; screens merged.

## 5. Risks

- **Size.** About 12 screens plus a question engine. Phasing must be vertical and demoable at each phase.
- **Question engine correctness.** Conditional branches, hidden-answer retention, repeatable site groups, and "false / zero / blank are distinct" are subtle. Isolate and unit-test them before any UI.
- **Persisted state shape.** Responses, snapshots at approval, retired/restored questions and audit events all persist. Version the persisted store so a schema change doesn't crash old localStorage.
- **Mock realism.** Names and statuses for Data Exchange come from product-owner screenshots (not yet supplied).

## 6. Baseline (pre-existing; do not fix, do not add to)

- `npm run typecheck`: 93 `error TS` lines
- `npx eslint .`: 130 problems (117 errors, 13 warnings)
- `npm test`: vitest, `node` environment, `src/**/*.test.ts` only
