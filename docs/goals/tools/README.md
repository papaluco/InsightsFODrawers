# Goals click-through and screenshot scripts

Node scripts that drive the running prototype in headless Chrome over the DevTools protocol (no dependencies; Node 22+, Chrome at the default Windows path). Same approach as `docs/onboarding/tools`. Not part of `npm test`; not linted.

1. `npx vite --port 5199 --strictPort` (leave it running)
2. `node docs/goals/tools/screenshots-phase4.mjs [outDir]`: card checks (actions menu keyboard, selection), then the SY 2026–27 grid at 1440 and 768 and the Card variants page at 1440. Default output `docs/goals/screenshots/phase4/`.
3. `node docs/goals/tools/screenshots-phase5.mjs [outDir]`: card fixes, then the details drawer (opens from card and menu, focus in and back, Esc closes only the drawer, scroll kept, G3 periods, G2 sort and site, G17 excluded weeks), drawer captures for G2, G3, G4, G8, G10, G17 and the Card variants page. Default output `docs/goals/screenshots/phase5/`.
4. `node docs/goals/tools/screenshots-phase6.mjs [outDir]`: drawer part 2 (section order and collapsed summaries, strip-to-row jump, Esc with a menu open, G2 site selector, G16 → G1 link with year switch and Back), drawer captures for G1, G2, G3, G4, G5, G8, G10, G11, G13, G16, and G8 with Original vs Current and History open. Default output `docs/goals/screenshots/phase6/`.

`cdp.mjs` holds the shared helpers (launch, `waitFor`, `step`, keyboard, full-height captures). Each script prints PASS/FAIL per step plus any console errors and exits non-zero on a failure.
