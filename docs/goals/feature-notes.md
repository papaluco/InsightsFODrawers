# Goals (NXT-78508) — Feature Notes for Claude Code

These notes apply only while working on the Insights Goals prototype. They add to the project CLAUDE.md; they don't replace it. If anything here conflicts with the project CLAUDE.md, stop and ask.

Before working on anything related to Goals, read `docs/goals/goals-spec.md`, the source of truth (screens, rules, mock goal catalog). It condenses the Insights Goals BRD v1.0 and cites BRD sections as (§x.x).

## What this prototype is
A **UI-only** visual reference for the dev team: full fidelity, hardcoded mock data, no API calls, no real calculations. Every number, status, interval result, trend label, observation and history entry is **precomputed in mock data**. Production replaces the mock service with real APIs and a real calculation engine.

## Ground rules
- **This is a prototype for developers to re-implement in production.** Write clear, well-named, spec-traceable code. Comment components and non-obvious rules with their story key, e.g. `// NXT-78511 §9 progress by variant`. Story keys: NXT-78505 (page and entry), NXT-78511 (cards), NXT-78516 (add/edit), NXT-78517 (details drawer), NXT-78518 (clone), NXT-78519 (bulk update), NXT-78520 (cancel).
- **No engine.** There is no proration, achievement, trend or eligibility logic. Results come precomputed from `src/features/goals/data/`. Pure helpers in `src/features/goals/ui/` only *format* precomputed facts (statements, timing labels, units); they never decide outcomes.
- **The UI reads data only through `goalsMockService`** (`src/features/goals/goalsMockService.ts`). Components never import mock files directly, so the dev team can swap the service for real APIs.
- **Say "Sites", never "schools"**, in every label, statement and message (spec §1). The existing site registry's plural type names ("High Schools") are not used in Goals UI text.
- **Explanatory text goes behind an info icon** (`InfoTip`), not as permanent page text: what Awaiting Data means, why a goal is Unable to Evaluate, what recalculation means.
- **Use only the `insightsFavorable` / `insightsUnfavorable` / `insightsNeutral` tokens** for good/bad, never raw green or red. **Never use color alone**: every state also has a label or icon (§15.2).
- **No Data is `null`, never `0`.** An unavailable baseline shows "Unavailable" (§6.2).
- **Don't change existing dashboard behavior or mock data** beyond what the spec calls for (the Goals button in the dashboard header and the overlay it opens).
- Reuse existing components and patterns before building new ones (see Decisions).
- **Out of scope:** real calculations, proration logic, trend thresholds, permission enforcement, API integration, persistence across reloads, Scorecards, forecasting, AI analysis (spec §5).
- Run lint, typecheck and tests before reporting a phase complete.
- The repo has pre-existing lint and typecheck errors. Don't fix them unless asked, and don't add new ones: report counts for new and touched files only, and confirm they are zero.

## Working style for this feature
- Work one phase at a time. Don't start the next phase until asked.
- If the spec is ambiguous, or conflicts with the code, stop and ask rather than guessing.
- At the end of a phase, summarize what changed (files), what was tested, and any open questions or deviations from the spec.

## Decisions
- **Shared primitives are imported as-is from their feature folders.** The Onboarding primitives (`ConfirmDialog`, `Drawer`, `StatusChip`, `Pill`, `Tabs`, `EmptyState`, `Notice` from `src/features/onboarding/components/ui/primitives.tsx`, and the button/input class strings in `.../ui/styles.ts`) and `InfoTip` (`src/features/performanceComparison/components/InfoTip.tsx`) are imported directly. Production should promote them to shared components.
- **Exceptions (phase 3):** the lifecycle chip is a Goals component (`GoalStatusChip`), not the Onboarding `StatusChip`, because `StatusChip`'s tones are raw emerald/red and Goals outcomes must use the `insights*` tokens. `InfoTip` gained an optional `placement` prop (`'below'` default, unchanged for Performance Comparison; `'above'` for the bottom selection bar).
- **The school-year selector is a simple approximation** for switching between the three mock years (SY 2025–26, 2026–27, 2027–28). Production uses its existing school-year picker.
- **The baseline step and Bulk Update are designed for Goals.** They intentionally do not copy the Benchmark configuration UI (a large KPI-by-site grid). Only the data behind the baseline step comes from existing Benchmark historical-actual logic in production.
- **Layers above the drawer are portaled to the body (phase 9).** The Goals overlay is its own stacking context (`fixed z-50` with a transform), so the guided setup, the Clone and Bulk Update layers and the Cancel dialog render into `document.body`; otherwise they'd sit behind the details drawer (z-[55]).
- **Clone dates (phase 9, BRD §12.3).** Smart presets resolve again in the copy's year; custom goal dates are copied as they are in the same year and cleared ("Custom dates need review") in another year; measurement windows and endpoint dates move with the school year by 52 weeks and need review only if they fall outside the new dates. Clone destinations are the current year and later.
- **Bulk Update groups by unit (phase 9).** One group per measure unit (%, $, counts, MPLH, days) rather than one "other" group, so a change means the same thing for every goal updated together.
- **Demo "today" is Wednesday, December 9, 2026** (`DEMO_TODAY` in `src/features/goals/data/goalsCalendar.ts`), separate from the Performance Comparison `DEMO_AS_OF_DATE`.

## Known prototype gaps
- `DemoSchoolSelector` (the Sites filter) says "All Schools" / "N Schools Selected" and its menu rows aren't keyboard-accessible. Production uses its real site picker, so this is intentionally not fixed in the prototype.

- **Revisions don't recalculate results.** Saving a revision (Edit on a Scheduled or Active goal, or Bulk Update) updates the definition, the statement, the Revised badge, Original vs Current and History, but the goal's results stay as they were. Production recalculates results, including completed intervals, against the revised definition (BRD §8.3).
- **Saving is in memory only.** Goals created, activated, edited, cloned, bulk updated or cancelled live in `goalsMockService`'s session store and reset on reload. New goals show "No results yet".
- **Goals activated after their dates began or ended aren't evaluated.** A backdated goal (start in the past, first interval or window already finished, BRD §6.1) shows "Evaluating results since <start>…"; one whose end date has passed (§8.2) shows "Evaluating results…", a chip that reads "Evaluating" and stays Active in the data (so the status counts include it under Active). Production evaluates immediately from the available data and sets the results and, for ended goals, the outcome.
- **Cancelling trims results in the service.** `actions/goalCancel.ts` drops intervals that hadn't finished and clears "still needed" counts, the way the engine would leave them (G13 is the catalog example). Production does this in the calculation engine.
- **Baseline history is generated.** Step 6's monthly history comes from a deterministic generator (`data/goalHistory.ts`) scaled to the spec's stated baselines (G1 29.4%, G4 $940 per week, G2's site values…). Different site combinations aren't consistent with each other (All Sites Lunch is anchored at 29.4% while the elementary sites sit near 60%). Production reads the existing Benchmark historical actuals.

## Known issues outside Goals
- Performance Comparison's Site Drivers drawer (`src/features/performanceComparison/components/SiteDriversDrawer.tsx`) transitions `visibility` on open, so the element is still hidden in the first frame and its focus-on-open (`closeButtonRef.current?.focus()`) silently fails. Goals fixed the same pattern by transitioning visibility only on close. Intentionally left alone here; fix it in Performance Comparison.
