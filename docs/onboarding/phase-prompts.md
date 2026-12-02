# Onboarding (demo): Phases

Each phase ends with: files changed, what was tested, open questions/deviations. Gate for every phase: `npm run typecheck` and `npx eslint src/features/onboarding src/pages/OnboardingDemoPage.tsx` show **zero errors in new/touched files** (baseline elsewhere: 93 TS errors, 130 lint problems), and `npm test` passes. Track progress in `progress.md`.

| # | Phase | Delivers |
|---|---|---|
| 0 | Foundation | Types; questions + mapping loader; access/personas; audit model; versioned persisted store; seed data; page shell, route, Settings Hub card; persona switcher; toast tone extension |
| 1 | Configuration | Onboarding list (presets, filters, paging), Add/Edit drawer, View Details (+PDF), Cancel, shared Audit drawer |
| 2 | Checklist | Question engine, checklist generation/sync, district Checklist screen, save/submit |
| 3 | Review | Review page, Return for Correction, Approve, snapshot, mock notifications |
| 4 | Fulfillment | Planner, adapters, Apply/Retry, manual tasks, Complete Configuration |
| 5 | Data Exchange | Mock data, tracking grid, verification, phase completion |
| 6 | Completion and Reporting | Complete/Close on the list, Metrics & Reporting, CSV export, Needs Attention preset wiring |
| 7 | Question Settings + polish | Help-text overrides and previews; empty/error states; demo scenarios walk-through |
